# Changelog

Toutes les modifications notables de ce projet seront documentées dans ce fichier.

## [1.1.0] - 2025-01-27

### Ajouté
- Script `generate-preview.js` pour générer des prévisualisations HTML
- Script `apply-color.js` pour appliquer rapidement une couleur
- Page `test-colors.html` pour comparer visuellement les couleurs
- Commandes npm : `preview`, `apply-color`, `color-picker`
- 4 variantes de couleurs pré-générées (Bleu, Indigo, Émeraude, Slate)

### Modifié
- Couleur principale : Bleu (#2563eb) → **Émeraude (#059669)**
- Règles CSS de page-break pour permettre la coupure naturelle des expériences
- Suppression de `page-break-inside: avoid` sur `.experience-item`
- Ajout de `page-break-after: avoid` sur `.job-meta` et `.job-period`

### Supprimé
- Lien GitHub (jspMusic) du header et des données JSON
- Dépendance `handlebars` (non utilisée)

### Corrigé
- Espaces blancs entre la première expérience et la page 2
- Génération correcte de la prévisualisation HTML (même logique que PDF)

### Documentation
- Ajout de `COLOR_PICKER.md` - Guide complet du testeur de couleurs
- Ajout de `QUICK_COLOR_PICKER.md` - Guide rapide
- Mise à jour du `TODO.md` avec l'état actuel
- Mise à jour du `PROJECT_SUMMARY.md` avec les dernières modifications

### Note technique
- Workflow d'itération design à améliorer (trop statique, nécessite hot-reload)

---

## [1.0.0] - 2025-01-23

### Ajouté
- Structure initiale du projet
- Synchronisation bidirectionnelle JSON ↔ Markdown
- Génération PDF avec Weasyprint
- Template HTML responsive
- Styles CSS modernes
- Scripts de conversion (json-to-md, md-to-json, generate-pdf)
- Documentation complète (README, QUICK_START, EXAMPLES, PROJECT_SUMMARY)
- Support des compétences par catégories
- Design professionnel avec couleur bleue (#2563eb)

### Fonctionnalités
- Compatible JSON Resume standard
- Compatible Nuxt Content (frontmatter YAML)
- Compatible ATS (Applicant Tracking Systems)
- Layout optimisé : header + summary + compétences sur page 1
- Google Fonts : Inter (titres) + Source Sans 3 (corps)
