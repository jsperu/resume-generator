# 🚀 Guide de démarrage rapide - CV Generator

## ✅ Installation terminée !

Le projet est prêt dans `/Users/jsperu/DEV/cv-generator/`

## 📋 Prochaines étapes

### 1. Installer les dépendances Node.js

```bash
cd /Users/jsperu/DEV/cv-generator
npm install
```

### 2. Tester les commandes

```bash
# Générer le Markdown depuis le JSON
npm run json:to-md

# Générer le PDF
npm run pdf

# Tout générer en une commande
npm run build
```

## 🎨 Workflow recommandé

### Option A : Éditer le Markdown (plus simple)

1. Ouvre et édite `output/cv.md`
2. Synchronise vers JSON : `npm run md:to-json`
3. Génère le PDF : `npm run pdf`

### Option B : Éditer le JSON (plus structuré)

1. Ouvre et édite `data/cv.json`
2. Génère MD + PDF : `npm run build`

## 🔄 Pour intégrer à Nuxt Content

Le fichier `output/cv.md` est déjà compatible Nuxt Content avec frontmatter YAML :

```bash
# Copier le Markdown dans ton projet Nuxt
cp output/cv.md ~/ton-projet-nuxt/content/cv.md
```

## 🎨 Personnalisation du design

### Modifier les couleurs

Édite `styles/cv.css` et change :

```css
/* Ligne 30 : Couleur principale (actuellement vert) */
border-bottom: 3px solid #10b981;

/* Tu peux essayer :
   - Bleu : #3b82f6
   - Violet : #8b5cf6
   - Orange : #f59e0b
*/
```

### Modifier la police

Édite `styles/cv.css` ligne 13 :

```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
```

## 🐛 Si quelque chose ne marche pas

### Le PDF ne se génère pas

```bash
# Vérifie que Weasyprint est installé
weasyprint --version

# Si pas installé :
pip install weasyprint --break-system-packages
```

### Les accents ne s'affichent pas

Assure-toi que tous les fichiers sont en UTF-8.

## 📝 Structure des fichiers

```
cv-generator/
├── data/cv.json          # ⭐ Ta source de données
├── output/
│   ├── cv.md            # ✏️ Pour édition rapide
│   └── cv.pdf           # 📄 Ton CV final
├── scripts/             # 🔧 Scripts de conversion
├── styles/cv.css        # 🎨 Personnalisation visuelle
└── templates/cv.html    # 📋 Structure du CV
```

## ✨ Fonctionnalités bonus

### Watch mode (génération automatique)

```bash
npm run watch
```

Chaque fois que tu sauvegardes `cv.md`, le PDF se régénère automatiquement !

## 🎯 Prochaines améliorations possibles

- [ ] Ajouter plusieurs thèmes de couleur
- [ ] Créer des templates alternatifs (1 colonne, minimaliste, etc.)
- [ ] Intégrer avec GitHub Actions pour auto-génération
- [ ] Ajouter un script d'export vers LinkedIn

## 📞 Besoin d'aide ?

Consulte le `README.md` pour plus de détails !

---

**Créé le** : 2025-01-23
**Dernière mise à jour** : 2025-01-23
