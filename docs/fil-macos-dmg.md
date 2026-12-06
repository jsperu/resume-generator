# Fil macOS — télécharger un DMG testable

## Objectif

Obtenir un **`.dmg`** Fil pour tests PO **sans attendre** le prochain semantic-release sur `main`.

## ASAP (recommandé aujourd’hui)

### 1. Prérequis : workflow sur `main`

Le bouton **Run workflow** n’apparaît dans Actions qu’une fois `.github/workflows/desktop-macos.yml` mergé sur `main` (PR [#58](https://github.com/jsperu/resume-generator/pull/58)).

### 2. Lancer le workflow GitHub Actions

1. Ouvrir [Actions → desktop-macos](https://github.com/jsperu/resume-generator/actions/workflows/desktop-macos.yml).
2. **Run workflow** :
   - branche : `cursor/desktop-dmg-release-assets-2a7d` ([#55](https://github.com/jsperu/resume-generator/pull/55), empilée sur FIL-18 / [#54](https://github.com/jsperu/resume-generator/pull/54)) pour le build testable recommandé ; ou `main` pour un smoke ;
   - laisser `draft_release: true` pour aussi publier une **draft release** `fil-desktop-test`.
3. Attendre le job macOS (plusieurs minutes).

### 3. Télécharger le DMG

**Option A — artifact (immédiat)**  
Run → **Artifacts** → `fil-macos-dmg` → télécharger le zip → extraire le `.dmg`.

**Option B — draft release**  
[Releases](https://github.com/jsperu/resume-generator/releases) → draft **Fil macOS — build de test (DMG)** (`fil-desktop-test`) → asset `.dmg` (et `Fil.app.zip` si présent).

### 4. Installer (unsigned)

Le build CI n’est **pas** signé / notarié :

1. Ouvrir le `.dmg`, glisser **Fil** vers Applications (ou un dossier de test).
2. Première ouverture : clic droit → **Ouvrir** (Gatekeeper).

### 5. Brancher le checkout local (sidecar)

Le `.app` **n’embarque pas** Node ni le dépôt (limite connue). Sur un build de la branche [#55](https://github.com/jsperu/resume-generator/pull/55), pointer le checkout via `project-root` (voir aussi [`fil-desktop-sidecar.md`](fil-desktop-sidecar.md) une fois FIL-18 mergé) :

```bash
# Sur le Mac de test
git clone https://github.com/jsperu/resume-generator.git
cd resume-generator
# Préférer la branche qui contient FIL-18 + override project-root
git checkout cursor/desktop-dmg-release-assets-2a7d   # ou main après merge #54+#55
npm ci
npm run app:build

mkdir -p "$HOME/Library/Application Support/com.jsperu.resume-generator"
pwd > "$HOME/Library/Application Support/com.jsperu.resume-generator/project-root"

open -a Fil
sleep 2
curl -s http://127.0.0.1:18787/api/health
```

Prérequis : **Node 18+** visible hors Terminal (`/opt/homebrew/bin/node` ou `/usr/local/bin/node`).

## Après merge sur `main` (releases sémantiques)

Quand `desktop-macos.yml` est sur `main` :

1. Un push Conventional Commit → CI verte → semantic-release crée `vX.Y.Z` (notes).
2. L’événement `release: published` lance **desktop-macos**, qui **attache** le `.dmg` (+ `Fil.app.zip`) à cette release.
3. Landing / CTA « Télécharger » : page [Releases](https://github.com/jsperu/resume-generator/releases/latest) avec le DMG en asset.

Sans attendre une feat : relancer **workflow_dispatch** (draft `fil-desktop-test`) autant que besoin.

## Dépendances

| Élément | Rôle |
|---|---|
| [#54](https://github.com/jsperu/resume-generator/pull/54) / FIL-18 | Sidecar plus fiable (PATH Node, health HTTP, logs, page d’erreur) — **à inclure** dans le build testé |
| Ce workflow / FIL-19 | Produit et publie le DMG |
| Coolify | **Hors scope** — ne bloque pas le test DMG |

## Build local (alternative)

```bash
npm ci
npm run app:build
npm run tauri:build
# → src-tauri/target/release/bundle/dmg/*.dmg
```

Le chemin du checkout est alors figé au build ; inutile d’écrire `project-root` si vous ne déplacez pas le dépôt.
