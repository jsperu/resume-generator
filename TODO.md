# TODO List - CV Generator

## ✅ Terminé

### Pagination et layout
- [x] Corriger les sauts de page intempestifs
- [x] Optimiser le layout pour avoir header + summary + compétences sur page 1
- [x] Nettoyer les règles CSS de page-break
- [x] Permettre la coupure naturelle des expériences sur plusieurs pages (sans espaces blancs)

### Contenu
- [x] Supprimer le lien GitHub (jspMusic) du header

### Design
- [x] Choisir et appliquer la couleur finale → **Émeraude (#059669)** ✓

---

## 🎨 Phase 1 : Style visuel (En cours)

### Couleurs
- [x] Créer le color picker interactif
- [x] Tester palettes (Bleu, Indigo, Émeraude, Slate)
- [x] Choisir la palette finale → **Émeraude (#059669)** ✓

### Typographies
- [ ] Vérifier rendu des Google Fonts (Inter, Source Sans 3)
- [ ] Ajuster tailles si nécessaire
- [ ] Améliorer hiérarchie visuelle (font-weight, espacements)

### 🔧 Améliorations workflow à prévoir
- [ ] **PRIORITÉ** : Créer un système de hot-reload pour itérations rapides
  - Actuellement : génération statique → trop lent pour tester le design
  - Idéal : modification CSS/données → aperçu instantané dans le navigateur
  - Technologies possibles : serveur Node.js + websockets, ou script watch amélioré

---

## 📝 Phase 2 : Contenu enrichi

### Compétences
- [ ] Ajouter compétences Design (Figma, Design Systems, Prototypage, etc.)
- [ ] Ajouter compétences CSS avancées (Animations, Grid, Flexbox, etc.)
- [ ] Mettre à jour la liste des experts si pertinent

### Expériences
- [ ] Ajouter mots-clés/compétences par poste
- [ ] Adapter le template pour afficher ces keywords
- [ ] Styliser l'affichage des keywords

### Textes
- [ ] Améliorer le pitch/summary (accroche plus percutante)
- [ ] Vérifier cohérence des dates

---

## ✨ Phase 3 : Finalisation

- [ ] Contrôle qualité complet (orthographe, alignements, liens)
- [ ] Test d'impression réelle
- [ ] Validation finale

---

## 📌 Notes rapides

**Commandes**
```bash
npm run pdf          # Générer le PDF
open output/cv.pdf   # Voir le résultat
```

**Fichiers clés**
- `data/cv.json` - Contenu
- `styles/cv.css` - Style
- `scripts/generate-pdf.js` - Logique de génération

**Changement de couleur**
Modifier ligne 8 de `styles/cv.css` :
```css
--accent: #2563eb; /* Changer cette valeur */
```
