# Fil (resume-generator)

[![Release](https://img.shields.io/github/v/release/jsperu/resume-generator)](https://github.com/jsperu/resume-generator/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-ink.svg)](./LICENSE)

**Fil** — *Tire le fil de ta carrière, construit un CV parfait.*  
*ATS ready · IA optimisée · Données locales*

Générateur de CV : un JSON par positionnement, un PDF en une colonne lisible par les ATS. Éditeur web (Vue), CLI, et app desktop macOS (Tauri). Licence [MIT](./LICENSE).

| | |
|---|---|
| **Produit** | Éditeur dans le navigateur, données en local (`localStorage`), export PDF / HTML / Markdown / JSON |
| **CLI** | `resume-generator` → PDF via Chromium (Playwright) |
| **Desktop** | Fil pour macOS (Tauri + sidecar Node) |
| **Releases** | [GitHub Releases](https://github.com/jsperu/resume-generator/releases) · [CHANGELOG](./CHANGELOG.md) |

```bash
# Éditeur local
npm install
npm install --prefix app
npm run app
# → http://127.0.0.1:5173  (API http://127.0.0.1:8787)
```

---

## Déploiement rapide (Coolify / VPS)

But : servir l’éditeur construit (`app/dist`) et l’API Node sur le même host (same-origin).

### Prérequis

- Node.js 18+ (22.14+ pour les outils de release)
- Chromium Playwright pour l’export PDF (`npx playwright install --with-deps chromium`)
- Une fois le serveur écoutant sur `0.0.0.0` (ou `HOST` configurable — voir workstream runtime), Coolify peut proxifier HTTPS vers le conteneur

### Build & démarrage

```bash
npm install
npm install --prefix app
npm run app:build
PORT=8787 node server/index.js
```

Vérifier : `GET /api/health` → `{ "ok": true }`.

### Coolify (checklist)

1. **Build** : installer deps racine + `app/`, puis `npm run app:build`.
2. **Start** : `node server/index.js` (ou image Docker fournie par le dépôt quand elle sera disponible).
3. **Port** : exposer `PORT` (défaut `8787`) ; healthcheck `GET /api/health`.
4. **Ressources** : prévoir assez de RAM pour Chromium à l’export PDF (souvent ≥ 1–2 Go).
5. **IA** : en instance publique multi-visiteurs, ne pas partager une clé opérateur sans quotas / flag ; préférer désactiver l’IA ou un mode BYOK navigateur (voir `.env.example`).

> Packaging Docker / bind `HOST` / CD vers Coolify : chantier séparé. Ce quickstart documente le flux attendu une fois le runtime public prêt.

---

## Installation (dev)

Node.js 18 ou plus. Chromium est installé via Playwright :

```bash
npm install
# postinstall lance : npx playwright install chromium
```

Sur un serveur CI ou une machine minimale :

```bash
npx playwright install --with-deps chromium
```

Repli optionnel : `PDF_ENGINE=weasyprint` si WeasyPrint est installé.

Les données personnelles restent hors du dépôt : placez votre CV dans `data/cv.json` (ignoré par git).

## Usage CLI

```bash
resume-generator --data examples/cv.example.json --lang fr --out output/cv-fr.pdf
resume-generator --data examples/cv.example.json --lang en --out output/cv-en.pdf
resume-generator --data data/cv.json --lang fr --out output/cv.pdf --accent '#059669'
```

`npm run build --` lance la même commande. `resume-generator --version` affiche la version.

`--lang` vaut `fr` ou `en`. `--accent` est optionnel (`#RRGGBB`). Sans lui, l’émeraude du CSS (`#059669`) est utilisée.

### Variantes

Une variante = un fichier JSON. Le template et le CSS ne changent pas.

```bash
resume-generator --data data/cv-frontend.json --lang fr --out output/cv-frontend.pdf
resume-generator --data data/cv-fullstack.json --lang en --out output/cv-fullstack-en.pdf
```

`examples/cv.example.json` est un profil fictif (exemples + CI).

## Éditeur web

Au démarrage, l’écran d’accueil liste les CV enregistrés, propose l’import, un CV vierge ou l’exemple. Accessible via « Fichiers → Accueil ».

L’import accepte JSON Resume / JSON quelconque, Markdown (`.md`) ; l’import PDF est à l’étude.

L’application (`app/`) : Vite, Vue 3, TypeScript, shadcn-vue, Tailwind. Trois volets (sections, édition, aperçu). L’aperçu réutilise `render(data, lang)` — même HTML/CSS que le PDF. Variantes et langue d’interface dans le `localStorage`. Pas de compte.

```bash
npm install --prefix app
npm run app
```

Ouvrir http://127.0.0.1:5173. Le serveur local écoute sur http://127.0.0.1:8787.

```bash
npm run app:test
npm run app:build
npm run app:e2e
```

`npm run app:build` puis `node server/index.js` sert l’UI et l’API sur le port 8787.

### App desktop macOS (Tauri)

```bash
npm run tauri:dev    # Vite + API + fenêtre Tauri
npm run tauri:build  # .app / DMG
```

Prérequis : [Rust](https://rustup.rs/), Xcode Command Line Tools, Node.js. Icônes : `design/fil/logo/app-icon.png`.

### Thèmes CV

| Thème | Ce qui change |
|---|---|
| **Classique** | Arial, titres en capitales, filet d’accent |
| **Moderne** | titres sans capitales avec filet vertical |
| **Serif** | Georgia/Times, titres éditoriaux |
| **Compact** | corps et espacements réduits |
| **Fil** | Instrument Sans + Fraunces, fil de marge et point vermillon |

Mise en page une colonne (ATS). CLI : `--theme classique|moderne|serif|compact|fil`.

### Relecture IA

« Améliorer avec l’IA » relit la section affichée (langue / clarté ATS). Aucun fait inventé. Réglages via l’étoile dans l’en-tête ; clé dans `~/.resume-generator/ai.json` (mode `0600`). Compatible OpenAI, Claude, Groq, Gemini, OpenRouter, Mistral, OpenCode, Ollama. Voir `.env.example`.

| `AI_PROVIDER` | Clé | Où la créer |
|---|---|---|
| `openai` | `OPENAI_API_KEY` ou `AI_API_KEY` | https://platform.openai.com/api-keys |
| `claude` | `ANTHROPIC_API_KEY` ou `AI_API_KEY` | https://platform.claude.com/settings/keys |
| `groq` | `GROQ_API_KEY` ou `AI_API_KEY` | https://console.groq.com/keys |
| `openrouter` | `OPENROUTER_API_KEY` ou `AI_API_KEY` | https://openrouter.ai/keys |
| `gemini` | `GEMINI_API_KEY` ou `AI_API_KEY` | https://aistudio.google.com/apikey |
| `mistral` | `MISTRAL_API_KEY` ou `AI_API_KEY` | https://console.mistral.ai/api-keys |
| `opencode` | `OPENCODE_API_KEY` ou `AI_API_KEY` | https://opencode.ai/zen |
| `ollama` | aucune | https://ollama.com |

`AI_MODEL` et `AI_BASE_URL` remplacent le preset quand aucun réglage n’est enregistré.

## Données

Format JSON Resume pour `basics`, `work`, `education`, `certificates`, `languages`, `interests`, plus :

- `basics.tagline` : ligne sous le titre
- `skills.categories` : `catégorie → [compétences]` ; `skills.expert` optionnel

Dates : `YYYY`, `YYYY-MM` ou `YYYY-MM-DD`. Fin vide → « Présent » / « Present ».

L’import JSON Resume et Markdown appliquent des adaptations listées avant confirmation (skills, dates, tagline, etc.).

## Versionnage et publication

[Semantic Versioning](https://semver.org/lang/fr/) via [semantic-release](https://semantic-release.gitbook.io/semantic-release/) après CI verte sur `main`. Conventional Commits :

| Commit | Version |
|---|---|
| `fix:`, `perf:` | patch |
| `feat:` | mineure |
| `BREAKING CHANGE:` / `feat!:` | majeure |
| `docs:`, `test:`, `ci:`, `chore:`, `refactor:` | pas de release |

Workflows : [`.github/workflows/release.yml`](.github/workflows/release.yml), [`.github/workflows/pr-title.yml`](.github/workflows/pr-title.yml). Préférez le merge en squash.

```bash
GITHUB_TOKEN=... npm run release:dry
```

## Fichiers

| Chemin | Rôle |
|---|---|
| `src/render.js` | `render(data, lang)` → HTML |
| `src/chromium-pdf.js` | HTML → PDF via Chromium |
| `src/pdf.js` | choix du moteur PDF |
| `src/markdown.js` | `toMarkdown(data, lang)` |
| `src/normalize.js` | JSON Resume → format local |
| `src/parse-markdown.js` | Markdown → structure |
| `src/validate.js` | contrôle du JSON |
| `src/themes.js` | thèmes CV |
| `scripts/build.js` | CLI |
| `templates/cv.html` / `styles/cv.css` | gabarit ATS |
| `i18n/fr.json`, `i18n/en.json` | titres et mois |
| `app/` | éditeur Vue |
| `server/index.js` | API locale + static `app/dist` |
| `server/ai/` | client OpenAI-compatible |
| `design/fil/` | identité Fil (logos, tokens, mockups) |
| `LICENSE` | MIT |
| `CHANGELOG.md` | journal des versions |
| `.env.example` | fournisseur de modèle, sans secret |
