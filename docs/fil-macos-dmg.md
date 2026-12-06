# Fil macOS — télécharger et ouvrir le DMG

## Pour tout le monde (sans Terminal)

1. Téléchargez le fichier **`.dmg`** (lien de téléchargement ou release GitHub).
2. Ouvrez le `.dmg` (double-clic), puis glissez **Fil** dans le dossier **Applications**.
3. Dans le Finder, allez dans **Applications**.
4. **Clic droit** (ou Ctrl-clic) sur **Fil** → **Ouvrir**.
5. Dans la fenêtre qui s’affiche, cliquez **Ouvrir** pour confirmer.

C’est tout. Au prochain lancement, un double-clic suffit en général.

Si macOS affiche un message du type « endommagé » ou propose d’éjecter le disque : recommencez l’étape 4 (**clic droit → Ouvrir**), sans passer par le double-clic la première fois.

Fil est **autonome** : Node, le serveur et Chromium Playwright sont déjà dans l’app. Aucun checkout git ni fichier `project-root` n’est requis.

---

## Pour l’équipe (PO / CI)

### Obtenir un DMG rapidement

1. Ouvrir [Actions → desktop-macos](https://github.com/jsperu/resume-generator/actions/workflows/desktop-macos.yml).
2. **Run workflow** sur `main` (ou une branche à jour), `draft_release: true`.
3. Télécharger l’artifact **`fil-macos-dmg`** ou la draft release **`fil-desktop-test`**.

Le workflow applique un **codesign ad-hoc** si aucun secret Apple n’est configuré (améliore le comportement macOS ; le premier lancement reste **clic droit → Ouvrir**).

Le runtime vit dans `Fil.app/Contents/Resources/runtime/` (Node, serveur, `app/dist`, Chromium Playwright). Voir [`fil-desktop-sidecar.md`](fil-desktop-sidecar.md).

### Overrides optionnels (dev uniquement)

```bash
export RESUME_GENERATOR_ROOT=/chemin/vers/checkout
# ou :
mkdir -p "$HOME/Library/Application Support/com.jsperu.resume-generator"
pwd > "$HOME/Library/Application Support/com.jsperu.resume-generator/project-root"
```

Utile pour pointer un checkout de développement ; **pas** le chemin PO pour un DMG de release.

### Releases sémantiques

Sur `release: published`, le même workflow attache `.dmg` / `.app.zip` à la release GitHub.

### Build local

```bash
npm ci
npm ci --prefix app
npm run tauri:build
# → desktop:prepare embarque le runtime, puis bundle sous src-tauri/target/release/bundle/
# optionnel : scripts/macos-prepare-desktop-artifacts.sh
```

### Limites

| Sujet | Note |
|---|---|
| Gatekeeper | Première ouverture : **clic droit → Ouvrir** (pas de Terminal pour les utilisateurs) |
| Taille DMG | Node + Chromium Playwright inclus |
| Arch | Node darwin aligné sur le runner CI (souvent arm64) |
| Coolify | Hors scope desktop |

### Annexe — signature Apple (optionnel, plus tard)

Pas de compte Apple Developer pour l’instant. Les secrets ci-dessous restent **optionnels** dans le workflow : s’ils sont absents, le build CI continue (ad-hoc + clic droit → Ouvrir pour les testeurs).

| Secret | Contenu |
|---|---|
| `APPLE_CERTIFICATE` | Certificat Developer ID (`.p12` en base64) |
| `APPLE_CERTIFICATE_PASSWORD` | Mot de passe du `.p12` |
| `APPLE_SIGNING_IDENTITY` | Identité `codesign` |
| `APPLE_ID` | Apple ID |
| `APPLE_TEAM_ID` | Team ID |
| `APPLE_APP_SPECIFIC_PASSWORD` | Mot de passe d’app → env Tauri `APPLE_PASSWORD` |
| `KEYCHAIN_PASSWORD` | *(optionnel)* keychain CI |

Réglages : **Settings → Secrets and variables → Actions**.

### Annexe — dépannage technique (`xattr`)

Réservé au diagnostic PO / dev si le clic droit → Ouvrir ne suffit pas :

```bash
xattr -cr /Applications/Fil.app
codesign -dv --verbose=4 /Applications/Fil.app 2>&1 | head -20
```

Ne pas afficher ces commandes aux utilisateurs finaux.
