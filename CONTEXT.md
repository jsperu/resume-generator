# Contexte du projet CV Generator

## État actuel (23 janvier 2026)

### ✅ Problèmes résolus aujourd'hui

1. **Sauts de page intempestifs corrigés**
   - Problème : Le PDF générait des sauts de page après le header et après les compétences, isolant chaque section
   - Solution :
     - Retiré `page-break-after: avoid` de `.skills-section`
     - Retiré la règle globale `.section { page-break-inside: avoid; }` dans `@media print`
   - Résultat : Page 1 contient maintenant header + summary + compétences + début de l'expérience

### 📋 Architecture actuelle

**Pipeline de génération** : JSON → HTML → PDF
- `data/cv.json` : Données structurées au format JSON Resume
- `scripts/generate-pdf.js` : Script de génération (remplace placeholders dans template)
- `templates/cv.html` : Template HTML avec placeholders
- `styles/cv.css` : Styles CSS pour le rendu
- `weasyprint` : Moteur de rendu HTML → PDF

**Structure des compétences**
```json
{
  "skills": {
    "expert": ["JavaScript", "TypeScript", "Vue.js", ...],
    "categories": {
      "Frameworks & Langages": [...],
      "Tests & Qualité": [...],
      "DevOps & Outils": [...],
      "Back-End": [...],
      "Méthodologie": [...]
    }
  }
}
```

### 🎨 Palette de couleurs actuelle

```css
--accent: #2563eb;  /* Bleu */
--color-text: #1a1a1a;
--color-text-secondary: #374151;
--color-text-muted: #6b7280;
--color-bg-subtle: #f9fafb;
```

**Typographies**
- Titres : `Inter`, `DM Sans` (Google Fonts)
- Corps : `Source Sans 3`, `Source Sans Pro` (Google Fonts)

### 📂 Fichiers clés

- `/data/cv.json` - Données du CV
- `/styles/cv.css` - Styles CSS
- `/templates/cv.html` - Template HTML
- `/scripts/generate-pdf.js` - Générateur PDF
- `/scripts/json-to-md.js` - Générateur Markdown (non utilisé pour PDF)
- `/.claude/plans/wise-mapping-peacock.md` - Plan initial du projet

### 🔧 Commandes utiles

```bash
npm run pdf          # Générer le PDF (output/cv.pdf)
npm run build        # Génération complète
open output/cv.pdf   # Ouvrir le PDF généré
```

---

## 🎯 Prochaines étapes

### Phase 1 : Refonte du style visuel
- [ ] Tester différentes palettes de couleurs (Bleu / Indigo / Émeraude / Slate)
- [ ] Ajuster les typographies si nécessaire
- [ ] Affiner les espacements et hiérarchies visuelles

### Phase 2 : Enrichissement du contenu
- [ ] Ajouter des compétences par expérience professionnelle
- [ ] Ajouter des mots-clés techniques par poste
- [ ] Compléter les compétences avec Design (Figma, UI/UX)
- [ ] Ajouter compétences CSS avancées (animations, transitions)

### Phase 3 : Optimisations finales
- [ ] Peaufiner le pitch/summary
- [ ] Vérifier la cohérence des dates
- [ ] Contrôle qualité final du rendu PDF

---

## 💡 Notes techniques

### Gestion des sauts de page
- Utiliser `page-break-inside: avoid` sur les **items** individuels (jobs, formations)
- Ne PAS utiliser `page-break-after: avoid` sur les sections globales (crée des sauts forcés)
- Ne PAS utiliser `page-break-inside: avoid` sur les sections `.section` (empêche le flow naturel)

### Weasyprint
- Ignore `print-color-adjust: exact` (warning attendu)
- Supporte bien les Google Fonts
- Respecte les propriétés `page-break-*` standard

### Structure JSON Resume
Le projet utilise une extension du format JSON Resume avec une structure personnalisée pour les compétences (catégories + liste d'experts).

---

## 🐛 Bugs connus
Aucun bug connu actuellement.

---

## 📚 Documentation de référence
- `/Users/jsperu/DEV/cv-generator/cv-generator/README.md`
- `/Users/jsperu/DEV/cv-generator/cv-generator/QUICK_START.md`
- `/Users/jsperu/DEV/cv-generator/cv-generator/PROJECT_SUMMARY.md`
