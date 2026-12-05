# resume-generator

[![Release](https://img.shields.io/github/v/release/jsperu/resume-generator)](https://github.com/jsperu/resume-generator/releases)

Un JSON par positionnement, un PDF en une colonne, lisible par les ATS. Le rendu passe par HTML et Chromium (Playwright `page.pdf`). Les titres de section et les mois viennent de `i18n/fr.json` ou `i18n/en.json`.

Les données personnelles restent hors du dépôt : placez votre CV dans `data/cv.json` (dossier ignoré par git).

## Installation

Node.js 18 ou plus. Chromium est installé via Playwright :

```bash
npm install
# postinstall lance : npx playwright install chromium
```

Sur un serveur CI ou une machine minimale, ajouter les dépendances système Chromium :

```bash
npx playwright install --with-deps chromium
```

Repli optionnel : `PDF_ENGINE=weasyprint` si WeasyPrint est installé sur la machine.

## Usage

```bash
resume-generator --data examples/cv.example.json --lang fr --out output/cv-fr.pdf
resume-generator --data examples/cv.example.json --lang en --out output/cv-en.pdf
resume-generator --data data/cv.json --lang fr --out output/cv.pdf --accent '#059669'
```

`npm run build --` lance la même commande sans installation globale. `resume-generator --version` affiche le numéro de version.

`--lang` vaut `fr` ou `en`. `--accent` est optionnel (`#RRGGBB`). Sans lui, la couleur émeraude du CSS (`#059669`) est utilisée.

## Variantes

Une variante = un fichier JSON. Le template et le CSS ne changent pas.

```bash
resume-generator --data data/cv-frontend.json --lang fr --out output/cv-frontend.pdf
resume-generator --data data/cv-fullstack.json --lang en --out output/cv-fullstack-en.pdf
```

`examples/cv.example.json` est un profil fictif, uniquement pour l'exemple et la CI.

## Accueil

Au démarrage, l'application affiche un écran d'accueil : il liste les CV déjà enregistrés (un clic pour reprendre), propose l'import d'un fichier, la création d'un CV vierge ou l'ouverture de l'exemple. L'écran reste accessible par « Fichiers → Accueil ».

Le bloc « Qu'est-ce que JSON Resume ? » explique le standard et renvoie vers [jsonresume.org](https://jsonresume.org), le [schéma](https://jsonresume.org/schema/) et le [dépôt GitHub](https://github.com/jsonresume/resume-schema).

L'import accepte :

- un fichier **JSON Resume** ou un **JSON quelconque** : l'éditeur adapte ce qu'il peut et liste les ajustements avant d'appliquer ;
- un fichier **Markdown** (`.md`) : titres, listes et dates sont analysés (voir ci-dessous) ;
- l'**import PDF** est à l'étude : le texte doit d'abord être extrait (`pdftotext`, déjà utilisé par `scripts/check-reading-order.js`, est le candidat naturel).

## Éditeur

L'application (`app/`) reste sur Vite, Vue 3 et TypeScript. L'interface utilise shadcn-vue et Tailwind : trois volets (sections, édition, aperçu), ou trois onglets sur un écran étroit. L'accent émeraude ne sert que dans le CV, pas dans le chrome. L'aperçu réutilise `render(data, lang)` : c'est le même HTML et le même CSS que le PDF. Les variantes, la langue d'interface et le contenu restent dans le `localStorage` du navigateur. Il n'y a pas de compte.

```bash
npm install --prefix app
npm run app
```

Ouvrir http://127.0.0.1:5173. Le serveur local (aperçu, validation, PDF) écoute sur http://127.0.0.1:8787. « Exporter PDF » utilise Chromium. « Exporter HTML » télécharge la même page, avec le CSS intégré. « Exporter Markdown » télécharge le même texte, sans mise en page. « Imprimer » ouvre le dialogue du navigateur sur le même HTML.

```bash
npm run app:test
npm run app:build
npm run app:e2e
```

`npm run app:build` puis `node server/index.js` sert l'interface construite et l'API sur le port 8787.

### App desktop macOS (essai Tauri)

Même interface que le web (`app/`), dans une fenêtre native **Fil**. Prérequis : [Rust](https://rustup.rs/), Xcode Command Line Tools, et **Node.js** (sidecar API en release).

```bash
npm run tauri:dev    # Vite + API + fenêtre Tauri (commande Rust runtime_info)
npm run tauri:build  # .app / DMG — Rust démarre le sidecar Node au lancement
```

En release, le sidecar écoute sur **`http://127.0.0.1:18787`** et dépend encore du **checkout utilisé au build** + Node système (le `.app` n’embarque pas Node). Si la fenêtre affiche « 127.0.0.1 n’autorise pas la connexion », voir [`docs/fil-desktop-sidecar.md`](docs/fil-desktop-sidecar.md) (récupération, logs, rebuild).

En release, un badge « Tauri x.y · sidecar » apparaît près du logo si l’app desktop (Rust) parle correctement à l’UI. Icônes Dock/DMG : `design/fil/logo/app-icon.png` (régénérer avec `npx tauri icon design/fil/logo/app-icon.png`).


### Thèmes

Chaque variante a un thème, choisi dans l'en-tête et enregistré avec elle :

| Thème | Ce qui change |
|---|---|
| **Classique** | Arial, titres en capitales, filet d'accent — le rendu d'origine |
| **Moderne** | titres sans capitales avec filet vertical, un peu plus d'air |
| **Serif** | Georgia/Times, titres éditoriaux, filet fin |
| **Compact** | corps et espacements réduits pour tenir sur une page |
| **Fil** | Instrument Sans + Fraunces, fil de marge et point vermillon — identité produit |

Les thèmes ne changent que la typographie, les titres et la densité : la mise en page reste une colonne (ordre de lecture ATS). La couleur d'accent reste indépendante. En CLI : `--theme classique|moderne|serif|compact|fil`.

### Relecture

« Améliorer avec l’IA » relit la section affichée, ou un poste dans Expériences. La relecture corrige la langue et clarifie le texte pour un ATS. Elle ne change pas le positionnement, n’ajoute pas de fait, de chiffre, d’employeur ou de date, et ne réordonne pas les entrées. Les chiffres manquants sont signalés dans l’analyse. Accepter applique la proposition (annulable), Refuser la jette.

Une consigne optionnelle affine la relecture : le bouton « Avec une consigne… » ouvre un champ (avec des suggestions prêtes à l’emploi), « Lancer la relecture » l’envoie, et « Relancer avec cette consigne » permet d’itérer. La consigne part comme `instruction` sur `POST /api/improve` ; elle n’est appliquée que si elle ne contredit pas les règles ci-dessus (aucun fait, chiffre ou employeur inventé).

Le client est compatible OpenAI. Le bouton étoile dans l’en-tête ouvre les réglages : on y colle une clé, on choisit le modèle, et « Tester la connexion » envoie la phrase fixe « Réponds uniquement par OK. » sans rien enregistrer. La clé est écrite dans `~/.resume-generator/ai.json` (mode `0600`). L’interface n’en reçoit que les quatre derniers caractères.

OpenAI et Claude sont les clés les plus courantes. Une clé du tableau de bord Cursor ne peut pas servir : Cursor n’a pas d’API de chat. Groq, Gemini et OpenRouter ont un palier gratuit : la limite est celle du fournisseur, affichée quand il l’envoie. Mistral parle le même format, mais son API demande une facturation activée. OpenCode (Zen ou Go, `https://opencode.ai/zen/v1`) ne fonctionne que pour les modèles en chat completions. Un modèle OpenCode gratuit (`-free`, ou `big-pickle`) refuse les données personnelles : avant l’envoi, le nom, les contacts, les employeurs, les écoles et les liens sont remplacés par des jetons, puis rétablis dans la proposition. Le texte des puces part quand même. Ollama reste l’option locale, sans clé. Claude passe par la couche compatible OpenAI d’Anthropic : la requête n’envoie ni `response_format` ni `temperature`, que cette couche refuse.

Le fichier `.env` reste un repli s’il n’y a pas de réglage enregistré. Il est lu au démarrage du serveur et ne remplace pas une variable déjà présente :

| `AI_PROVIDER` | Clé | Où la créer |
|---|---|---|
| `openai` | `OPENAI_API_KEY` ou `AI_API_KEY` | https://platform.openai.com/api-keys |
| `claude` | `ANTHROPIC_API_KEY` ou `AI_API_KEY` | https://platform.claude.com/settings/keys |
| `groq` | `GROQ_API_KEY` ou `AI_API_KEY` | https://console.groq.com/keys |
| `openrouter` | `OPENROUTER_API_KEY` ou `AI_API_KEY` | https://openrouter.ai/keys (modèle `:free` par défaut) |
| `gemini` | `GEMINI_API_KEY` ou `AI_API_KEY` | https://aistudio.google.com/apikey |
| `mistral` | `MISTRAL_API_KEY` ou `AI_API_KEY` | https://console.mistral.ai/api-keys |
| `opencode` | `OPENCODE_API_KEY` ou `AI_API_KEY` | https://opencode.ai/zen |
| `ollama` | aucune | https://ollama.com |

`AI_MODEL` et `AI_BASE_URL` remplacent le modèle et l’URL du preset quand aucun réglage n’est enregistré.

## Données

Le format reprend JSON Resume pour `basics`, `work` (`name` = société), `education`, `certificates`, `languages` et `interests`.

Deux extensions locales sont exigées :

- `basics.tagline` : ligne sous le titre.
- `skills.categories` : objet `nom de catégorie → [compétences]`, rendu `Catégorie : a, b, c`. `skills.expert` est optionnel et met en gras les libellés strictement identiques.

Le tableau `skills` du schéma JSON Resume est converti automatiquement à l'import (voir ci-dessous). Les autres blocs du schéma (`projects`, `volunteer`, `awards`…) ne sont pas rendus ; l'import les signale puis les écarte.

Les dates de postes et de formation sont `YYYY`, `YYYY-MM` ou `YYYY-MM-DD`. Une date de fin vide devient « Présent » ou « Present ».

### Importer un JSON Resume

« Importer JSON » accepte un fichier au schéma JSON Resume standard. Quand une adaptation est nécessaire, une fenêtre la liste avant d'appliquer :

- tableau `skills` converti en catégories : `name` devient la catégorie, `keywords` les compétences ; les entrées sans `keywords` sont regroupées par niveau ;
- `basics.tagline` absente : déduite de la localisation ;
- dates `01/2020`, `janvier 2020` ou `2020-1` ramenées à `AAAA` ou `AAAA-MM` ;
- niveaux `Expert` repris dans `skills.expert` (mise en gras) ;
- `work.company` repris comme société (société), `degree` comme diplôme ;
- blocs non rendus (`projects`, `awards`…) signalés puis ignorés.

Seul un fichier sans section de CV reconnue est refusé. La CLI applique la même conversion : `resume-generator --data cv-jsonresume.json --lang fr --out output/cv.pdf`.

### Importer un Markdown

Un fichier `.md` est analysé sans dépendance :

- le premier titre `#` devient le nom ;
- les lignes de contact (e-mail, téléphone, liens) sont détectées avant la première section ;
- les titres `##` sont rapprochés des sections connues (profil, expériences, formation, compétences, langues, certifications, centres d'intérêt, en français ou en anglais) ; un titre inconnu est signalé puis ignoré ;
- les `###` ouvrent une expérience ou une formation, avec « Poste — Société » reconnu ;
- les dates `Mars 2020 - Présent`, `2019-2021`, `01/2020`… sont converties en `AAAA` ou `AAAA-MM` ;
- les listes deviennent des puces, ou des compétences classées par `Catégorie : a, b`.

Le résultat est un brouillon : le dialogue « Adaptations proposées » signale les sections reconnues et ce qui reste à compléter, et rien n'est inventé.

## Versionnage et publication

La version suit [Semantic Versioning](https://semver.org/lang/fr/) et est calculée automatiquement à
chaque fusion sur `main`, une fois la CI verte. Aucun numéro de version n'est à modifier à la main.

Le type du commit (ou du titre de PR, avec un merge en squash) décide du bump :

| Commit | Version |
|---|---|
| `fix:`, `perf:` | patch (`2.1.0` → `2.1.1`) |
| `feat:` | mineure (`2.1.0` → `2.2.0`) |
| `BREAKING CHANGE:` ou `feat!:` | majeure (`2.1.0` → `3.0.0`) |
| `docs:`, `test:`, `ci:`, `chore:`, `refactor:` | pas de release |

Le workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) attend la fin de la CI
puis exécute [semantic-release](https://semantic-release.gitbook.io/semantic-release/) avec la
configuration de `.releaserc.json` :

1. lit les commits depuis le dernier tag `vX.Y.Z` ;
2. met à jour `version` dans `package.json` (le paquet reste privé, rien n'est publié sur npm) ;
3. ajoute la section correspondante dans `CHANGELOG.md` ;
4. pousse le commit `chore(release): X.Y.Z [skip ci]` sur `main` ;
5. crée le tag `vX.Y.Z` et la release GitHub avec les notes de version.

Les titres de PR sont validés par
[`.github/workflows/pr-title.yml`](.github/workflows/pr-title.yml) : Conventional Commits, sujet en
minuscule. Préférez le merge en squash pour que le titre de la PR devienne le message final.

Les outils de publication (`devDependencies`) demandent Node.js 22.14 ou plus ; la CLI et l'éditeur
restent compatibles Node.js 18.

Pour prévisualiser localement la prochaine version (aucune écriture, mais un token GitHub est requis
pour vérifier les accès) :

```bash
npm install
GITHUB_TOKEN=... npm run release:dry
```

Si `main` est protégée contre les pushes directs, créez un secret `RELEASE_TOKEN` (PAT avec
`contents: write`) : le workflow l'utilise à la place de `GITHUB_TOKEN`. Sans protection,
`GITHUB_TOKEN` suffit.

## Fichiers

| Chemin | Rôle |
|---|---|
| `src/render.js` | `render(data, lang)` → HTML |
| `src/chromium-pdf.js` | HTML → PDF via Chromium |
| `src/pdf.js` | choix du moteur PDF (`chromium` par défaut) |
| `src/markdown.js` | `toMarkdown(data, lang)` → Markdown |
| `src/normalize.js` | adaptation JSON Resume → format local |
| `src/parse-markdown.js` | analyse Markdown → structure JSON Resume |
| `src/validate.js` | contrôle du JSON |
| `src/themes.js` | thèmes du CV (liste et validation) |
| `scripts/build.js` | CLI `resume-generator` |
| `templates/cv.html` | squelette une colonne |
| `styles/cv.css` | mise en page ATS, accent émeraude |
| `i18n/fr.json`, `i18n/en.json` | titres et mois |
| `app/` | éditeur Vue |
| `app/src/components/WelcomeScreen.vue` | écran d'accueil et import |
| `server/index.js` | aperçu, import, validation, PDF, HTML, Markdown et relecture en local |
| `server/ai/` | client OpenAI-compatible, prompt et garde-fous |
| `.env.example` | fournisseur de modèle, sans secret |
| `.releaserc.json` | règles de version et de publication (semantic-release) |
| `CHANGELOG.md` | journal des versions, généré à chaque release |
| `.github/workflows/release.yml` | tag, version et release après une CI verte sur `main` |
| `.github/workflows/pr-title.yml` | validation des titres de PR (Conventional Commits) |
