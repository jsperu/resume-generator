# CV Generator

Générateur de CV avec synchronisation bidirectionnelle entre JSON Resume, Markdown et PDF.

## 🎯 Fonctionnalités

- ✅ **JSON Resume** comme format de données standardisé
- ✅ **Markdown** pour édition facile (compatible Nuxt Content)
- ✅ **PDF professionnel** avec design moderne
- ✅ **Synchronisation bidirectionnelle** JSON ↔ Markdown
- ✅ **Compatible ATS** (Applicant Tracking Systems)
- ✅ **Design responsive** adapté aux développeurs frontend/UI

## 📁 Structure du projet

```
cv-generator/
├── data/
│   └── cv.json              # Source de vérité (JSON Resume)
├── output/
│   ├── cv.md               # Markdown éditable
│   └── cv.pdf              # PDF final
├── templates/
│   └── cv.html             # Template HTML pour PDF
├── styles/
│   └── cv.css              # Styles du CV
└── scripts/
    ├── json-to-md.js       # Convertisseur JSON → Markdown
    ├── md-to-json.js       # Convertisseur Markdown → JSON
    └── generate-pdf.js     # Générateur PDF
```

## 🚀 Installation

### 1. Installer les dépendances Node.js

```bash
cd /Users/jsperu/DEV/cv-generator
npm install
```

### 2. Installer Weasyprint

**macOS (avec Homebrew) :**
```bash
brew install weasyprint
```

**Ubuntu/Debian :**
```bash
sudo apt install weasyprint
```

**Avec pip :**
```bash
pip install weasyprint
```

## 📝 Utilisation

### Workflow 1 : Éditer le JSON → Générer MD et PDF

```bash
# Générer le Markdown depuis le JSON
npm run json:to-md

# Éditer le Markdown si nécessaire
# vim output/cv.md

# Générer le PDF
npm run pdf

# Ou tout en une commande
npm run build
```

### Workflow 2 : Éditer le Markdown → Synchroniser JSON et générer PDF

```bash
# Éditer directement le Markdown
vim output/cv.md

# Mettre à jour le JSON depuis le Markdown
npm run md:to-json

# Générer le PDF
npm run pdf
```

### Commandes disponibles

| Commande | Description |
|----------|-------------|
| `npm run json:to-md` | Génère `output/cv.md` depuis `data/cv.json` |
| `npm run md:to-json` | Met à jour `data/cv.json` depuis `output/cv.md` |
| `npm run pdf` | Génère `output/cv.pdf` depuis `data/cv.json` |
| `npm run build` | Génère MD + PDF en une commande |
| `npm run watch` | Génère automatiquement le PDF à chaque modification du MD |

## 🎨 Personnalisation

### Modifier le design

Éditer le fichier `styles/cv.css` :

```css
/* Changer la couleur principale */
.header {
  border-bottom: 3px solid #10b981; /* Vert actuel */
}

/* Modifier la police */
body {
  font-family: 'Inter', sans-serif;
}
```

### Modifier le template

Éditer `templates/cv.html` pour changer la structure du CV.

## 🔄 Synchronisation avec Nuxt Content

Le Markdown généré est compatible Nuxt Content avec frontmatter YAML :

```markdown
---
title: "CV - Jean-Sébastien PERU"
description: "Fort d'une expérience de 15 ans..."
lastModified: "2025-12-26"
---

# Jean-Sébastien PERU
...
```

Pour l'utiliser dans Nuxt :

1. Copier `output/cv.md` dans votre dossier `content/`
2. Le fichier sera automatiquement parsé par Nuxt Content
3. Accéder via `useAsyncData()` ou `queryContent()`

## 🎯 Compatibilité ATS

Le CV généré est optimisé pour les systèmes de tracking :

- ✅ Structure HTML sémantique
- ✅ Texte extractible (pas d'images de texte)
- ✅ Compétences en texte ("Expert", "Avancé") au lieu de barres
- ✅ Dates et périodes clairement formatées
- ✅ Hiérarchie logique des sections

## 🐛 Dépannage

### Weasyprint ne génère pas le PDF

Vérifier l'installation :
```bash
weasyprint --version
```

### Les caractères spéciaux ne s'affichent pas

Vérifier l'encodage UTF-8 dans tous les fichiers.

### Le Markdown n'est pas compatible Nuxt Content

Vérifier que le frontmatter YAML est bien formaté (pas de guillemets manquants).

## 📄 Format JSON Resume

Le projet utilise le standard [JSON Resume](https://jsonresume.org/) qui est :

- ✅ Open source et standardisé
- ✅ Compatible avec de nombreux outils
- ✅ Facilement partageable
- ✅ Structuré et lisible

## 🤝 Contribution

Ce projet est personnel mais vous pouvez l'adapter à vos besoins.

## 📝 Licence

MIT

## 🔗 Liens utiles

- [JSON Resume](https://jsonresume.org/)
- [Weasyprint Documentation](https://weasyprint.org/)
- [Nuxt Content](https://content.nuxtjs.org/)

---

**Dernière mise à jour** : 2025-01-23
