# resume-generator

Un JSON par positionnement, un PDF en une colonne, lisible par les ATS. Le rendu passe par HTML et WeasyPrint. Les titres de section et les mois viennent de `i18n/fr.json` ou `i18n/en.json`.

Les données personnelles restent hors du dépôt : placez votre CV dans `data/cv.json` (dossier ignoré par git).

## Installation

Node.js 18 ou plus, et WeasyPrint.

```bash
# Debian / Ubuntu
sudo apt install weasyprint

# macOS
brew install weasyprint

# ou, avec pip
pip install weasyprint
```

`weasyprint` doit être dans le `PATH`. À défaut, le script essaie `python3 -m weasyprint`.

## Usage

```bash
resume-generator --data examples/cv.example.json --lang fr --out output/cv-fr.pdf
resume-generator --data examples/cv.example.json --lang en --out output/cv-en.pdf
resume-generator --data data/cv.json --lang fr --out output/cv.pdf --accent '#059669'
```

`npm run build --` lance la même commande sans installation globale.

`--lang` vaut `fr` ou `en`. `--accent` est optionnel (`#RRGGBB`). Sans lui, la couleur émeraude du CSS (`#059669`) est utilisée.

## Variantes

Une variante = un fichier JSON. Le template et le CSS ne changent pas.

```bash
resume-generator --data data/cv-frontend.json --lang fr --out output/cv-frontend.pdf
resume-generator --data data/cv-fullstack.json --lang en --out output/cv-fullstack-en.pdf
```

`examples/cv.example.json` est un profil fictif, uniquement pour l'exemple et la CI.

## Données

Le format reprend JSON Resume pour `basics`, `work` (`name` = société), `education`, `certificates`, `languages` et `interests`.

Deux extensions locales sont exigées :

- `basics.tagline` : ligne sous le titre.
- `skills.categories` : objet `nom de catégorie → [compétences]`, rendu `Catégorie : a, b, c`. `skills.expert` est optionnel et met en gras les libellés strictement identiques.

Le tableau `skills` du schéma JSON Resume n'est pas accepté. Les autres blocs du schéma (`projects`, `volunteer`, `awards`…) sont ignorés s'ils sont présents.

Les dates de postes et de formation sont `YYYY`, `YYYY-MM` ou `YYYY-MM-DD`. Une date de fin vide devient « Présent » ou « Present ».

## Fichiers

| Chemin | Rôle |
|---|---|
| `src/render.js` | `render(data, lang)` → HTML |
| `src/validate.js` | contrôle du JSON |
| `scripts/build.js` | CLI `resume-generator` |
| `templates/cv.html` | squelette une colonne |
| `styles/cv.css` | mise en page ATS, accent émeraude |
| `i18n/fr.json`, `i18n/en.json` | titres et mois |
