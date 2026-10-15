# 🎨 Guide du Color Picker

Le color picker vous permet de tester visuellement différentes couleurs pour votre CV avant de les appliquer.

## 🚀 Démarrage rapide

### 1. Installer les dépendances

```bash
npm install
```

### 2. Générer la prévisualisation initiale

```bash
npm run preview
```

Cela crée le fichier `output/cv-preview.html` avec la couleur actuelle.

### 3. Ouvrir le color picker

```bash
npm run color-picker
```

Ou ouvrez manuellement le fichier `color-picker.html` dans votre navigateur.

## 📖 Comment utiliser

### Tester des couleurs

1. **Utilisez le colorpicker** (carré de couleur) pour choisir n'importe quelle couleur
2. **Ou cliquez sur une palette suggérée** (Bleu, Indigo, Émeraude, etc.)
3. **Ou saisissez un code hex** directement (#2563eb)
4. La prévisualisation du CV se met à jour **en temps réel**

### Appliquer une couleur

Quand vous avez trouvé la couleur parfaite :

1. Cliquez sur **"📋 Copier le code couleur"** pour copier le code hex
2. Ou cliquez sur **"💾 Appliquer au CV"** et suivez les instructions

#### Option 1 : En une commande

```bash
npm run apply-color #2563eb
npm run pdf
```

#### Option 2 : Manuel

Ouvrez `styles/cv.css` et modifiez la ligne 8 :

```css
:root {
    --accent: #2563eb; /* Remplacez par votre couleur */
}
```

Puis générez le PDF :

```bash
npm run pdf
```

## 🎨 Palettes suggérées

Le color picker propose 8 palettes de couleurs professionnelles :

| Couleur | Code | Usage recommandé |
|---------|------|------------------|
| 🔵 Bleu | `#2563eb` | Confiance, professionnalisme (défaut) |
| 🟣 Indigo | `#4f46e5` | Créativité, modernité |
| 🟢 Émeraude | `#059669` | Croissance, énergie |
| ⚫ Slate | `#475569` | Élégance, sobriété |
| 🔴 Rouge | `#dc2626` | Passion, dynamisme |
| 🟣 Violet | `#7c3aed` | Innovation, originalité |
| 🟠 Orange | `#ea580c` | Enthousiasme, créativité |
| 🔵 Cyan | `#0891b2` | Tech, modernité |

## 🔄 Workflow recommandé

### Processus de sélection de couleur

1. **Exploration** : Testez les 8 palettes suggérées
2. **Ajustement** : Utilisez le colorpicker pour affiner
3. **Comparaison** : Testez 2-3 couleurs favorites
4. **Validation** : Générez le PDF pour voir le rendu final
5. **Application** : Appliquez votre choix définitif

### Exemple de session

```bash
# 1. Générer la prévisualisation
npm run preview

# 2. Ouvrir le color picker
npm run color-picker

# 3. Tester des couleurs dans le navigateur
#    (Cliquez, testez, explorez...)

# 4. Appliquer la couleur choisie
npm run apply-color #4f46e5

# 5. Générer le PDF final
npm run pdf

# 6. Vérifier le résultat
open output/cv.pdf
```

## 💡 Astuces

### Régénérer la prévisualisation

Si vous modifiez le contenu du CV (`data/cv.json`), régénérez la prévisualisation :

```bash
npm run preview
```

Puis rafraîchissez le color picker dans votre navigateur (F5).

### Tester une couleur spécifique

Vous pouvez générer directement une prévisualisation avec une couleur :

```bash
npm run preview #7c3aed
```

### Comparer plusieurs couleurs

Ouvrez plusieurs onglets du color picker avec différentes couleurs pour comparer.

### Accessibilité

Veillez à choisir une couleur avec un bon contraste pour la lisibilité :
- Évitez les couleurs trop claires (jaune, jaune-vert)
- Privilégiez les couleurs moyennes à sombres
- Testez l'impression en noir et blanc

## 🐛 Dépannage

### La prévisualisation ne se charge pas

```bash
# Vérifiez que la prévisualisation existe
ls -la output/cv-preview.html

# Si elle n'existe pas, générez-la
npm run preview
```

### Les changements de couleur ne s'appliquent pas

1. Vérifiez que l'iframe est bien chargée (attendez 2-3 secondes)
2. Rafraîchissez le color picker (F5)
3. Régénérez la prévisualisation : `npm run preview`

### Erreur lors de l'application de la couleur

```bash
# Vérifiez que le script est exécutable
chmod +x scripts/apply-color.js

# Vérifiez le format de la couleur
npm run apply-color #2563eb  # ✅ Correct
npm run apply-color 2563eb   # ❌ Oubli du #
npm run apply-color #blue    # ❌ Pas un code hex
```

## 📝 Commandes disponibles

| Commande | Description |
|----------|-------------|
| `npm run preview` | Génère la prévisualisation HTML |
| `npm run preview #2563eb` | Génère avec une couleur spécifique |
| `npm run apply-color #2563eb` | Applique la couleur au CSS |
| `npm run color-picker` | Ouvre le color picker |
| `npm run pdf` | Génère le PDF avec la couleur actuelle |

## 🎯 Prochaines étapes

Après avoir choisi votre couleur :

1. ✅ Appliquez-la au CSS
2. ✅ Générez le PDF
3. ✅ Vérifiez le rendu
4. ✅ Testez l'impression
5. ✅ Validez le résultat final

---

**Astuce finale** : Gardez le color picker ouvert pendant que vous travaillez sur votre CV. C'est un outil pratique pour expérimenter rapidement avec le design visuel !
