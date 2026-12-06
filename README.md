# Fil

[![Release](https://img.shields.io/github/v/release/jsperu/resume-generator)](https://github.com/jsperu/resume-generator/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-ink.svg)](./LICENSE)

**Tire le fil de ta carrière, construit un CV parfait.**  
*ATS ready · IA optimisée · Données locales*

Fil transforme un parcours en vrac en CV une colonne, lisible par les ATS. Éditeur web, CLI, et app desktop macOS. Tes données restent sur ton appareil — pas de compte.

Licence [MIT](./LICENSE) · [Releases](https://github.com/jsperu/resume-generator/releases) · [Changelog](./CHANGELOG.md)

---

## Prérequis

- Node.js 18 ou plus
- Chromium via Playwright (installé avec `npm install`)

Pour l’app desktop macOS : [Rust](https://rustup.rs/) et Xcode Command Line Tools.

## Installer

```bash
npm install
npm install --prefix app
```

## Lancer (web local)

```bash
npm run app
```

Ouvre http://127.0.0.1:5173 — l’API locale tourne sur le port 8787.

## Builder

### Web

```bash
npm run app:build
node server/index.js
```

Sert l’interface construite et l’API sur http://127.0.0.1:8787.

### Desktop (macOS)

```bash
npm run tauri:dev    # développement
npm run tauri:build  # .app / DMG
```

En release, le sidecar écoute sur **`http://127.0.0.1:18787`** et dépend encore d’un **checkout local** + Node système (le `.app` n’embarque pas Node). Chemin : `RESUME_GENERATOR_ROOT`, ou le fichier `~/Library/Application Support/com.jsperu.resume-generator/project-root`, sinon le chemin figé au `tauri build`.

- Récupération sidecar : [`docs/fil-desktop-sidecar.md`](docs/fil-desktop-sidecar.md)
- **Télécharger un DMG de test** (Actions `desktop-macos` / draft release) : [`docs/fil-macos-dmg.md`](docs/fil-macos-dmg.md)

En release, un badge « Tauri x.y · sidecar » apparaît près du logo si l’app desktop (Rust) parle correctement à l’UI. Icônes Dock/DMG : `design/fil/logo/app-icon.png` (régénérer avec `npx tauri icon design/fil/logo/app-icon.png`).

## CLI (PDF)

```bash
resume-generator --data examples/cv.example.json --lang fr --out output/cv-fr.pdf
```

`npm run build --` lance la même commande sans installation globale.

## IA (`AI_MODE`)

L’IA est **désactivée par défaut** (`unset` → `off`, y compris l’image Docker).

| `AI_MODE` | Usage | Clés |
|---|---|---|
| unset → `off` | Défaut | Routes improve/test/PUT → 404 ; UI masquée |
| `local` | Desktop / Tauri (explicite) | Fichier `~/.resume-generator/ai.json` ou `.env` |
| `operator` | Clé opérateur (explicite) | Env serveur uniquement ; rate-limit sur `/api/improve` |
| `byok` | Multi-tenant (explicite) | Navigateur seulement ; jamais écrites sur le disque serveur |

Coolify / Docker : voir [docs/docker.md](./docs/docker.md) et `.env.example`.

## Contribuer

Merge en squash. Titre de PR en Conventional Commits (sujet FR, minuscule) — les bumps semantic-release sont détaillés dans [AGENTS.md](./AGENTS.md).
