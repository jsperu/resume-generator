use std::io::{BufRead, BufReader};
use std::net::TcpStream;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Manager, RunEvent, State, WebviewWindow};
use url::Url;

const SIDECAR_PORT: u16 = 18787;
const SIDECAR_HOST: &str = "127.0.0.1";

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

fn wait_for_health(url: &str, timeout: Duration) -> Result<(), String> {
  let start = Instant::now();
  let health = format!("{url}/api/health");
  while start.elapsed() < timeout {
    if let Ok(stream) = TcpStream::connect((SIDECAR_HOST, SIDECAR_PORT)) {
      drop(stream);
      // Connexion TCP OK — une requête HTTP minimale via std n’est pas dispo ;
      // on tente une seconde fois après un court délai pour laisser listen() finir.
      thread::sleep(Duration::from_millis(80));
      if TcpStream::connect((SIDECAR_HOST, SIDECAR_PORT)).is_ok() {
        let _ = health;
        return Ok(());
      }
    }
    thread::sleep(Duration::from_millis(100));
  }
  Err(format!(
    "Le sidecar Node n’a pas répondu sur {url} (Node.js est-il installé ?)."
  ))
}

fn spawn_sidecar() -> Result<Child, String> {
  let project_root = env!("RG_PROJECT_ROOT");
  let node_modules = env!("RG_NODE_MODULES");
  let script = format!("{project_root}/scripts/desktop-sidecar.js");

  let mut child = Command::new("node")
    .arg(&script)
    .current_dir(project_root)
    .env("PORT", SIDECAR_PORT.to_string())
    .env("HOST", SIDECAR_HOST)
    .env("RESUME_GENERATOR_ROOT", project_root)
    .env("NODE_PATH", node_modules)
    .stdin(Stdio::null())
    .stdout(Stdio::piped())
    .stderr(Stdio::piped())
    .spawn()
    .map_err(|error| {
      format!("Impossible de démarrer Node ({error}). Installez Node.js 18+ et réessayez.")
    })?;

  if let Some(stdout) = child.stdout.take() {
    thread::spawn(move || {
      let reader = BufReader::new(stdout);
      for line in reader.lines().flatten() {
        eprintln!("[sidecar] {line}");
      }
    });
  }
  if let Some(stderr) = child.stderr.take() {
    thread::spawn(move || {
      let reader = BufReader::new(stderr);
      for line in reader.lines().flatten() {
        eprintln!("[sidecar:err] {line}");
      }
    });
  }

  let url = format!("http://{SIDECAR_HOST}:{SIDECAR_PORT}");
  wait_for_health(&url, Duration::from_secs(20))?;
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

      // En release : Rust démarre le sidecar Node puis charge la même origine API+UI.
      if !cfg!(debug_assertions) {
        match spawn_sidecar() {
          Ok(child) => {
            if let Ok(mut guard) = app.state::<SidecarState>().0.lock() {
              *guard = Some(child);
            }
            let url = format!("http://{SIDECAR_HOST}:{SIDECAR_PORT}");
            if let Some(window) = app.get_webview_window("main") {
              if let Err(error) = navigate_main(&window, &url) {
                eprintln!("[tauri] {error}");
              }
            }
          }
          Err(error) => {
            eprintln!("[tauri] sidecar: {error}");
            // L’UI asset:// reste disponible ; l’aperçu API échouera sans sidecar.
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
