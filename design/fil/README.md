# Fil — fiche d'intégration

Nouvelle identité de resume-generator (nom de travail : **Fil**). Accroche : « Remonte le fil de ta carrière, construit un CV parfait. »
Voir `mockups/brand-sheet.png` (charte), `mockups/mock-editor.png` (éditeur/CV pour le hero), `mockups/mock-cv-presentation.png`.

## Contenu
- `logo/` : `symbol.svg` (symbole), `symbol-16.svg` (version calée au pixel, favicon 16 px), `symbol-mono.svg`, `wordmark.svg`, `lockup.svg` (fond clair), `lockup-dark.svg` (fond sombre), `app-icon.svg/.png`. Texte vectorisé, aucune police requise.
- `tokens.css` : palette, typos, variables du fil.
- `motion/` : loader (SVG animé, GIF, MP4, boucle 3,4 s).
- `mockups/` : références visuelles.

## Règles de marque
- Symbole : un fil continu replié 5 fois, angles adoucis, aligné à gauche et en drapeau à droite ; le point vermillon clôt la dernière ligne.
- Logotype « fil » en Fraunces 600 (opsz 144, SOFT 100, WONK 0), le point du « i » est le point vermillon.
- Zone de protection : 1/3 de la hauteur du symbole autour du lockup. Tailles mini : lockup 80 px, symbole 16 px (utiliser `symbol-16.svg`).
- Proportions : papier ~60 %, encre ~26 %, vermillon < 1 %. **Un seul point vermillon par écran/page.**
- Typos : Fraunces (titres), Instrument Sans (texte/UI), Geist Mono (étiquettes, dates). Toutes sur Google Fonts.
- Motif signature « le fil » : ligne continue qui se replie sans jamais se couper et finit toujours sur le point. Usages : séparateur à un repli, fil de marge du CV (un repli par section), loader, puces en petits tirets vermillon.

## Pistes d'intégration dans le repo
1. **App (Vue + Tailwind v4 + shadcn-vue)** — `app/src/styles/tailwind.css` : mapper les variables shadcn sur les tokens Fil (`--background` papier, `--foreground` encre, `--primary` encre, `--accent`/sélection corail pâle, `--border`/`--input` lin, `--muted-foreground` graphite, `--ring` vermillon avec parcimonie ; mode `.dark` : fond encre, surfaces nuit, texte papier). Charger les 3 polices, remplacer la police de `body` dans `app.css`.
2. **Favicon / PWA** — remplacer `app/public/icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` à partir de `logo/app-icon.svg` (et `symbol-16.svg` pour le favicon), mettre à jour `manifest.webmanifest` (nom, `theme_color` #1C1B22, `background_color` #F5F0E6).
3. **En-tête de l'app** — lockup clair/sombre selon le thème.
4. **États de chargement** — `motion/loader.svg` (ou réimplémentation CSS/SVG avec `stroke-dashoffset`).
5. **Gabarit CV PDF** (`templates/cv.html`, `styles/cv.css`, WeasyPrint) — en option, un thème « Fil » : nom en Fraunces, sections avec fil de marge et point vermillon final, dates en Geist Mono. Attention : WeasyPrint et l'ATS demandent des polices embarquées et un texte réellement sélectionnable ; garder le fil en SVG/bordures CSS, pas en image.
