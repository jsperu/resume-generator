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

## CLI (PDF)

```bash
resume-generator --data examples/cv.example.json --lang fr --out output/cv-fr.pdf
```

`npm run build --` lance la même commande sans installation globale.

## IA (`AI_MODE`)

L’IA est **activée par défaut** (jamais `off` en implicite).

| `AI_MODE` | Usage | Clés |
|---|---|---|
| unset → `local` | Desktop / machine perso (baseline) | Fichier `~/.resume-generator/ai.json` ou `.env` |
| `operator` | Défaut image Docker / Coolify | Env serveur uniquement ; rate-limit sur `/api/improve` |
| `byok` | Option explicite multi-tenant | Navigateur seulement ; jamais écrites sur le disque serveur |
| `off` | Option explicite sans IA | Routes improve/test/PUT → 404 ; UI masquée |

Coolify / Docker : voir [docs/docker.md](./docs/docker.md) et `.env.example`.
