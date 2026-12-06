# Fil macOS — télécharger un DMG testable

## Objectif

Obtenir un **`.dmg`** Fil autonome (Node + serveur embarqués) pour tests PO.

## ASAP

1. Ouvrir [Actions → desktop-macos](https://github.com/jsperu/resume-generator/actions/workflows/desktop-macos.yml).
2. **Run workflow** sur `main` (ou cette branche), `draft_release: true`.
3. Télécharger l’artifact **`fil-macos-dmg`** ou la draft release **`fil-desktop-test`**.

## Installer

1. Ouvrir le `.dmg`, glisser **Fil** vers Applications (ou un dossier de test).
2. Première ouverture : **double-clic**, ou **clic droit → Ouvrir** si macOS demande une confirmation.
3. Lancer Fil — **aucun checkout git ni fichier `project-root` n’est requis**.

Le runtime vit dans `Fil.app/Contents/Resources/runtime/` (Node, serveur, `app/dist`, Chromium Playwright). Voir [`fil-desktop-sidecar.md`](fil-desktop-sidecar.md).

Signature / notarisation Developer ID : chantier [#61](https://github.com/jsperu/resume-generator/pull/61) (ne bloque pas ce DMG de test).

## Overrides optionnels (dev uniquement)

```bash
export RESUME_GENERATOR_ROOT=/chemin/vers/checkout
# ou :
mkdir -p "$HOME/Library/Application Support/com.jsperu.resume-generator"
pwd > "$HOME/Library/Application Support/com.jsperu.resume-generator/project-root"
```

Utile pour pointer un checkout de développement ; **pas** le chemin PO pour un DMG de release.

## Releases sémantiques

Sur `release: published`, le même workflow attache `.dmg` / `.app.zip` à la release GitHub.

## Build local

```bash
npm ci
npm ci --prefix app
npm run tauri:build
# → desktop:prepare embarque le runtime, puis bundle sous src-tauri/target/release/bundle/
```

## Limites

| Sujet | Note |
|---|---|
| Gatekeeper | Première ouverture : double-clic ou clic droit → Ouvrir ; signature via [#61](https://github.com/jsperu/resume-generator/pull/61) |
| Taille DMG | Node + Chromium Playwright inclus |
| Arch | Node darwin aligné sur le runner CI (souvent arm64) |
| Coolify | Hors scope desktop |
