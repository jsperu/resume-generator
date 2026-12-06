use std::fs::{self, OpenOptions};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Manager, RunEvent, State, WebviewWindow};
use url::Url;

const SIDECAR_PORT: u16 = 18787;
const SIDECAR_HOST: &str = "127.0.0.1";
const LOG_DIR_NAME: &str = "com.jsperu.resume-generator";

struct SidecarState(Mutex<Option<Child>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeInfo {
  shell: String,
  version: String,
  sidecar: bool,
  sidecar_url: Option<String>,
}

#[tauri::command]
fn runtime_info(state: State<'_, SidecarState>) -> RuntimeInfo {
  let sidecar = state
    .0
    .lock()
    .ok()
    .map(|guard| guard.is_some())
    .unwrap_or(false);
  RuntimeInfo {
    shell: "tauri".into(),
    version: env!("CARGO_PKG_VERSION").into(),
    sidecar,
    sidecar_url: if sidecar {
      Some(format!("http://{SIDECAR_HOST}:{SIDECAR_PORT}"))
    } else {
      None
    },
  }
}

fn log_path() -> PathBuf {
  let home = std::env::var_os("HOME")
    .map(PathBuf::from)
    .unwrap_or_else(|| PathBuf::from("."));
  home
    .join("Library/Logs")
    .join(LOG_DIR_NAME)
    .join("sidecar.log")
}

fn append_log(line: &str) {
  let path = log_path();
  if let Some(parent) = path.parent() {
    let _ = fs::create_dir_all(parent);
  }
  if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&path) {
    let _ = writeln!(file, "{}", line);
  }
  eprintln!("{line}");
}

fn support_dir() -> PathBuf {
  let home = std::env::var_os("HOME")
    .map(PathBuf::from)
    .unwrap_or_else(|| PathBuf::from("."));
  home
    .join("Library/Application Support")
    .join(LOG_DIR_NAME)
}

fn project_root_config_path() -> PathBuf {
  support_dir().join("project-root")
}

fn project_root_from_build() -> PathBuf {
  PathBuf::from(env!("RG_PROJECT_ROOT"))
}

fn looks_like_runtime(root: &Path) -> bool {
  root.join("scripts/desktop-sidecar.js").is_file()
    && root.join("server/index.js").is_file()
    && root.join("app/dist/index.html").is_file()
}

fn macos_resources_dir_from_exe() -> Option<PathBuf> {
  let exe = std::env::current_exe().ok()?;
  // …/Fil.app/Contents/MacOS/Fil → …/Contents/Resources
  let macos_dir = exe.parent()?;
  let contents_dir = macos_dir.parent()?;
  Some(contents_dir.join("Resources"))
}

/// Runtime embarqué dans Contents/Resources (DMG autonome).
fn bundled_runtime_root(app: &AppHandle) -> Option<PathBuf> {
  let mut roots = Vec::new();
  if let Ok(resource_dir) = app.path().resource_dir() {
    roots.push(resource_dir);
  }
  if let Some(from_exe) = macos_resources_dir_from_exe() {
    roots.push(from_exe);
  }
  for resource_dir in roots {
    for candidate in [
      resource_dir.join("runtime"),
      resource_dir.join("resources/runtime"),
    ] {
      if looks_like_runtime(&candidate) {
        return Some(candidate);
      }
    }
  }
  None
}

/// Ordre : `RESUME_GENERATOR_ROOT` (override) → runtime embarqué → project-root → chemin figé au build.
/// Dès que le bundle DMG est présent, env / project-root sont **optionnels**.
fn resolve_project_root(app: &AppHandle) -> Result<(PathBuf, &'static str), String> {
  if let Ok(from_env) = std::env::var("RESUME_GENERATOR_ROOT") {
    let trimmed = from_env.trim();
    if !trimmed.is_empty() {
      return Ok((PathBuf::from(trimmed), "env"));
    }
  }

  if let Some(bundled) = bundled_runtime_root(app) {
    return Ok((bundled, "bundled"));
  }

  let config = project_root_config_path();
  if let Ok(contents) = fs::read_to_string(&config) {
    let trimmed = contents.trim();
    if !trimmed.is_empty() {
      return Ok((PathBuf::from(trimmed), "project-root-file"));
    }
  }

  let build_root = project_root_from_build();
  if looks_like_runtime(&build_root) {
    return Ok((build_root, "build-time"));
  }

  Err(format!(
    "Aucun runtime Fil trouvé.\nAttendu : Contents/Resources/runtime (bundle DMG), ou RESUME_GENERATOR_ROOT, ou {}.\nJournal : {}",
    config.display(),
    log_path().display()
  ))
}

fn resolve_node_modules(root: &Path) -> PathBuf {
  root.join("node_modules")
}

fn bundled_node_bin(root: &Path) -> Option<PathBuf> {
  let candidates = [root.join("bin/node"), root.join("node/bin/node")];
  for candidate in candidates {
    if candidate.is_file() {
      return Some(candidate);
    }
  }
  None
}

/// Priorité : Node embarqué → Homebrew / système → login shell.
fn resolve_node_bin(root: &Path) -> Result<PathBuf, String> {
  if let Some(bundled) = bundled_node_bin(root) {
    return Ok(bundled);
  }

  let candidates = [
    "/opt/homebrew/bin/node",
    "/usr/local/bin/node",
    "/usr/bin/node",
  ];
  for candidate in candidates {
    let path = PathBuf::from(candidate);
    if path.is_file() {
      return Ok(path);
    }
  }

  if let Ok(output) = Command::new("/bin/zsh")
    .args(["-lc", "command -v node"])
    .output()
  {
    if output.status.success() {
      let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
      if !text.is_empty() {
        let path = PathBuf::from(&text);
        if path.is_file() {
          return Ok(path);
        }
      }
    }
  }

  Err(format!(
    "Node.js introuvable (ni binaire embarqué ni PATH Finder).\nJournal : {}",
    log_path().display()
  ))
}

fn validate_project_root(root: &Path, source: &str) -> Result<(), String> {
  let script = root.join("scripts/desktop-sidecar.js");
  let server = root.join("server/index.js");
  let dist = root.join("app/dist/index.html");
  let modules = root.join("node_modules");
  if !script.is_file() {
    return Err(format!(
      "Sidecar introuvable : {} (source={}).\nJournal : {}",
      script.display(),
      source,
      log_path().display()
    ));
  }
  if !server.is_file() {
    return Err(format!("server/index.js manquant sous {}", root.display()));
  }
  if !dist.is_file() {
    return Err(format!(
      "UI absente (app/dist) sous {}.\nPour un build local : npm run desktop:prepare",
      root.display()
    ));
  }
  if !modules.is_dir() {
    return Err(format!(
      "node_modules manquant sous {} (source={}).",
      root.display(),
      source
    ));
  }
  Ok(())
}

fn http_health_ok() -> bool {
  let Ok(mut stream) = TcpStream::connect((SIDECAR_HOST, SIDECAR_PORT)) else {
    return false;
  };
  let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
  let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
  let request = format!(
    "GET /api/health HTTP/1.1\r\nHost: {SIDECAR_HOST}:{SIDECAR_PORT}\r\nConnection: close\r\n\r\n"
  );
  if stream.write_all(request.as_bytes()).is_err() {
    return false;
  }
  let mut body = String::new();
  let _ = stream.read_to_string(&mut body);
  body.contains("200") && (body.contains("\"ok\":true") || body.contains("\"ok\": true"))
}

fn wait_for_health(url: &str, timeout: Duration) -> Result<(), String> {
  let start = Instant::now();
  while start.elapsed() < timeout {
    if http_health_ok() {
      return Ok(());
    }
    thread::sleep(Duration::from_millis(150));
  }
  Err(format!(
    "Le sidecar Node n’a pas répondu sur {url}/api/health en {:?}.\nVoir {}\nAstuce : curl -s http://{SIDECAR_HOST}:{SIDECAR_PORT}/api/health",
    timeout,
    log_path().display()
  ))
}

fn child_env_path(runtime_bin: Option<&Path>) -> String {
  let mut parts: Vec<String> = Vec::new();
  if let Some(bin) = runtime_bin {
    parts.push(bin.display().to_string());
  }
  for extra in ["/opt/homebrew/bin", "/usr/local/bin"] {
    parts.push((*extra).to_string());
  }
  let current = std::env::var("PATH").unwrap_or_default();
  for piece in current.split(':') {
    if !piece.is_empty() && !parts.iter().any(|p| p == piece) {
      parts.push(piece.to_string());
    }
  }
  parts.join(":")
}

fn spawn_sidecar(app: &AppHandle) -> Result<Child, String> {
  let (project_root, source) = resolve_project_root(app)?;
  let node_modules = resolve_node_modules(&project_root);
  append_log(&format!(
    "[tauri] démarrage sidecar root={} source={} node_modules={}",
    project_root.display(),
    source,
    node_modules.display()
  ));

  validate_project_root(&project_root, source)?;
  let node_bin = resolve_node_bin(&project_root)?;
  append_log(&format!("[tauri] node={}", node_bin.display()));

  let script = project_root.join("scripts/desktop-sidecar.js");
  let runtime_bin_dir = project_root.join("bin");
  let playwright_browsers = project_root.join("ms-playwright");

  let mut command = Command::new(&node_bin);
  command
    .arg(&script)
    .current_dir(&project_root)
    .env(
      "PATH",
      child_env_path(if runtime_bin_dir.is_dir() {
        Some(runtime_bin_dir.as_path())
      } else {
        None
      }),
    )
    .env("PORT", SIDECAR_PORT.to_string())
    .env("HOST", SIDECAR_HOST)
    .env("RESUME_GENERATOR_ROOT", &project_root)
    .env("NODE_PATH", &node_modules)
    .env("NODE_ENV", "production")
    .env(
      "AI_MODE",
      std::env::var("AI_MODE").unwrap_or_else(|_| "local".into()),
    )
    .stdin(Stdio::null())
    .stdout(Stdio::piped())
    .stderr(Stdio::piped());

  if playwright_browsers.is_dir() {
    command.env("PLAYWRIGHT_BROWSERS_PATH", &playwright_browsers);
  }

  let mut child = command.spawn().map_err(|error| {
    format!(
      "Impossible de démarrer Node ({error}). Binaire : {}\nJournal : {}",
      node_bin.display(),
      log_path().display()
    )
  })?;

  if let Some(stdout) = child.stdout.take() {
    thread::spawn(move || {
      let reader = BufReader::new(stdout);
      for line in reader.lines().flatten() {
        append_log(&format!("[sidecar] {line}"));
      }
    });
  }
  if let Some(stderr) = child.stderr.take() {
    thread::spawn(move || {
      let reader = BufReader::new(stderr);
      for line in reader.lines().flatten() {
        append_log(&format!("[sidecar:err] {line}"));
      }
    });
  }

  let url = format!("http://{SIDECAR_HOST}:{SIDECAR_PORT}");
  if let Err(error) = wait_for_health(&url, Duration::from_secs(40)) {
    let _ = child.kill();
    let _ = child.wait();
    return Err(error);
  }
  match child.try_wait() {
    Ok(Some(status)) => {
      return Err(format!(
        "Le sidecar s’est arrêté juste après le démarrage (status {status}).\nVoir {}",
        log_path().display()
      ));
    }
    Ok(None) => {}
    Err(error) => {
      return Err(format!("Impossible de vérifier le process sidecar : {error}"));
    }
  }
  append_log(&format!("[tauri] sidecar OK {url} (source={source})"));
  Ok(child)
}

fn navigate_main(window: &WebviewWindow, url: &str) -> Result<(), String> {
  let parsed = Url::parse(url).map_err(|error| format!("URL sidecar invalide: {error}"))?;
  window
    .navigate(parsed)
    .map_err(|error| format!("Navigation vers le sidecar: {error}"))?;
  let _ = window.show();
  Ok(())
}

fn show_sidecar_error(window: &WebviewWindow, error: &str) {
  append_log(&format!("[tauri] sidecar: {error}"));
  let escaped = error
    .replace('&', "&amp;")
    .replace('<', "&lt;")
    .replace('>', "&gt;")
    .replace('\n', "<br>");
  let log = log_path().display().to_string();
  let html = format!(
    r#"data:text/html;charset=utf-8,
<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Fil — sidecar</title>
<style>
body{{font-family:system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1.25rem;line-height:1.45;color:#1c1b22;background:#f5f0e6}}
code,pre{{background:#ebe4d6;padding:.15rem .35rem;border-radius:4px;font-size:.9rem}}
pre{{padding:.75rem;overflow:auto;white-space:pre-wrap}}
h1{{font-size:1.35rem}}
</style></head><body>
<h1>Fil ne peut pas joindre le serveur local</h1>
<p>L’app desktop démarre un sidecar Node sur <code>http://127.0.0.1:{SIDECAR_PORT}</code>. Échec&nbsp;:</p>
<pre>{escaped}</pre>
<p><strong>Récupération rapide</strong></p>
<ol>
<li>Moniteur d’activité → quitter <em>Fil</em> (et tout <em>node</em> lié).</li>
<li>Relancer Fil (double-clic, ou clic droit → Ouvrir).</li>
<li>Si besoin : réinstaller depuis le DMG (Node + serveur sont dans <code>Fil.app/Contents/Resources/runtime</code>).</li>
<li>Journal&nbsp;: <code>{log}</code></li>
</ol>
<p>Signature Developer ID : voir le chantier Gatekeeper (#61). Override optionnel (dev)&nbsp;: <code>RESUME_GENERATOR_ROOT</code>.</p>
</body></html>"#
  );
  if let Ok(parsed) = Url::parse(&html) {
    let _ = window.navigate(parsed);
    let _ = window.show();
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(SidecarState(Mutex::new(None)))
    .invoke_handler(tauri::generate_handler![runtime_info])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      if !cfg!(debug_assertions) {
        let handle = app.handle().clone();
        match spawn_sidecar(&handle) {
          Ok(child) => {
            if let Ok(mut guard) = app.state::<SidecarState>().0.lock() {
              *guard = Some(child);
            }
            let url = format!("http://{SIDECAR_HOST}:{SIDECAR_PORT}");
            if let Some(window) = app.get_webview_window("main") {
              if http_health_ok() {
                if let Err(error) = navigate_main(&window, &url) {
                  show_sidecar_error(&window, &error);
                }
              } else {
                show_sidecar_error(
                  &window,
                  "Health OK puis perdu avant navigation — sidecar mort trop tôt.",
                );
              }
            }
          }
          Err(error) => {
            if let Some(window) = app.get_webview_window("main") {
              show_sidecar_error(&window, &error);
            } else {
              append_log(&format!("[tauri] sidecar: {error}"));
            }
          }
        }
      }

      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building resume-generator (Tauri)")
    .run(|app_handle: &AppHandle, event| {
      if let RunEvent::Exit = event {
        if let Ok(mut guard) = app_handle.state::<SidecarState>().0.lock() {
          if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
          }
        }
      }
    });
}
