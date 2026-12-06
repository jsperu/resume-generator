# Fil desktop (macOS) — sidecar Node

## Verdict

Le DMG / `.app` **embarque** Node, le serveur Fil et Chromium Playwright sous :

`Fil.app/Contents/Resources/runtime/`

En release, Rust lance `runtime/bin/node` → `scripts/desktop-sidecar.js` → écoute **`127.0.0.1:18787`**, puis navigue la webview vers cette URL.

`RESUME_GENERATOR_ROOT` et le fichier `project-root` (Application Support) restent des **overrides optionnels** (dev / debug). Ils ne sont **pas** requis pour un DMG installé.

## Ports

| Contexte | Port | Host |
|---|---|---|
| Fil release (sidecar) | **18787** | 127.0.0.1 |
| `npm run app` / Vite proxy | 8787 | 127.0.0.1 |
| `npm run tauri:dev` | Vite 5173 + API 8787 | 127.0.0.1 |

## Journal

`~/Library/Logs/com.jsperu.resume-generator/sidecar.log`

Aussi : **Console.app** → filtrer `Fil` / `sidecar`.

## Résolution du runtime (ordre)

1. `RESUME_GENERATOR_ROOT` (override optionnel)
2. **Bundle** `Contents/Resources/runtime` (chemin normal DMG)
3. `~/Library/Application Support/com.jsperu.resume-generator/project-root` (optionnel)
4. Chemin absolu figé au `tauri build` (`RG_PROJECT_ROOT`) — fallback checkout local

Node : binaire embarqué `runtime/bin/node`, sinon Homebrew / PATH.

## Build

```bash
npm ci
npm ci --prefix app
npm run tauri:build
# beforeBuildCommand = npm run desktop:prepare
# → app:build + scripts/prepare-desktop-runtime.sh
```

Le script télécharge Node officiel (darwin arm64/x64), copie serveur/`app/dist`, installe Playwright Chromium dans `runtime/ms-playwright`.

## Récupération

1. Quitter Fil (et tout process Node lié) via le Moniteur d’activité.
2. Relancer Fil (double-clic, ou clic droit → Ouvrir).
3. Journal : `~/Library/Logs/com.jsperu.resume-generator/sidecar.log`

Téléchargement DMG : [`fil-macos-dmg.md`](fil-macos-dmg.md).  
Signature Developer ID : [#61](https://github.com/jsperu/resume-generator/pull/61).

Usage quotidien sans sidecar release : `npm run tauri:dev`.

## Limites restantes

- DMG volumineux (Node + Playwright Chromium).
- Build CI souvent **non notarié** jusqu’aux secrets Apple (#61) — ouvrir via double-clic / clic droit → Ouvrir.
- Architecture : le Node embarqué suit l’arch du runner (`arm64` sur `macos-latest` GitHub) — pas de binaire universel pour l’instant.
- `AI_MODE` défaut desktop = `local` (clés dans `~/.resume-generator/ai.json`).
