# Fil desktop (macOS) — sidecar Node

## Verdict (FIL-18)

Le `.app` / DMG **n’est pas autonome**. En release, Rust lance `node scripts/desktop-sidecar.js` contre le **chemin absolu du dépôt figé au `tauri build`** (`RG_PROJECT_ROOT`), port **`127.0.0.1:18787`** (pas 8787).

Après des semaines sans ouvrir Fil, l’échec « **127.0.0.1 n’autorise pas la connexion** » est en général un **bug de packaging / env local**, pas Coolify ni le chantier HOST (#46) :

1. **Checkout déplacé / `node_modules` ou `app/dist` effacés** → le sidecar ne démarre plus.
2. **Lancement depuis le Finder / Dock** → PATH sans Homebrew → `node` introuvable (avant le correctif de résolution explicite).
3. **Process fantôme / sleep** → webview encore sur `http://127.0.0.1:18787` alors que Node est mort.

Ce n’est **pas** un incident réseau Chrome générique : la fenêtre charge volontairement l’URL du sidecar.

## Ports

| Contexte | Port | Host |
|---|---|---|
| Fil release (sidecar) | **18787** | 127.0.0.1 |
| `npm run app` / Vite proxy | 8787 | 127.0.0.1 |
| `npm run tauri:dev` | Vite 5173 + API 8787 | 127.0.0.1 |

## Journal

Fichier (après correctif FIL-18) :

`~/Library/Logs/com.jsperu.resume-generator/sidecar.log`

Aussi : **Console.app** → filtrer `Fil` / `sidecar` (stderr si lancé hors Terminal).

## Récupération immédiate (DMG / .app)

```bash
# 1. Tout couper
killall Fil 2>/dev/null || true
# Activity Monitor : quitter Fil + node suspects

# 2. Port sidecar
lsof -i :18787
# si un PID traîne : kill <PID>

# 3. Node visible hors Terminal (Homebrew Apple Silicon)
/opt/homebrew/bin/node -v
# Intel Homebrew :
/usr/local/bin/node -v

# 4. Relancer UNE fois depuis un shell (PATH correct)
open -a Fil
# ou chemin complet vers Fil.app
sleep 2
curl -s http://127.0.0.1:18787/api/health

# 5. Si health échoue : reconstruire depuis le dépôt actuel
cd /chemin/vers/resume-generator
npm ci
npm run app:build
npm run tauri:build
# réinstaller le .app / DMG généré sous src-tauri/target/release/bundle/
```

Usage quotidien sans piège PATH : `npm run tauri:dev` (ne dépend pas du sidecar release).

## Correctifs code (FIL-18)

- Résolution de `node` via chemins Homebrew + `zsh -lc`.
- Validation du checkout de build (`desktop-sidecar.js`, `app/dist`, `node_modules`).
- Healthcheck **HTTP** `/api/health` (plus seulement TCP).
- Journal fichier sous `Library/Logs/...`.
- Page d’erreur dans la fenêtre au lieu d’un « connexion refusée » silencieux.

Limite restante : le `.app` dépend encore du checkout de build + Node système jusqu’à un vrai embarquement des resources / runtime.
