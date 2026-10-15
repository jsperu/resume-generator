# 💡 Exemples d'utilisation pratiques

## Scénario 1 : Ajouter une nouvelle expérience professionnelle

### Méthode 1 : Via Markdown (recommandé pour modifications rapides)

Édite `output/cv.md` et ajoute :

```markdown
### Développeur Full-Stack
**Nouvelle Entreprise** • Paris

*Jan 2026 - Présent*

Description du poste

- Premier point marquant
- Deuxième point marquant
- Troisième point marquant
```

Puis synchronise :
```bash
npm run md:to-json
npm run pdf
```

### Méthode 2 : Via JSON (recommandé pour modifications structurées)

Édite `data/cv.json` dans la section `work` :

```json
{
  "name": "Nouvelle Entreprise",
  "location": "Paris",
  "position": "Développeur Full-Stack",
  "startDate": "2026-01",
  "endDate": "",
  "summary": "Description du poste",
  "highlights": [
    "Premier point marquant",
    "Deuxième point marquant",
    "Troisième point marquant"
  ]
}
```

Puis génère :
```bash
npm run build
```

## Scénario 2 : Modifier les compétences

### Via Markdown

Édite la section Compétences dans `output/cv.md` :

```markdown
### Front-End
**Niveau** : Expert

JavaScript • TypeScript • Vue.js • Nuxt • React • Next.js • Svelte • HTML5 • CSS3 • SASS • Tailwind
```

### Via JSON

Édite `data/cv.json` :

```json
{
  "name": "Front-End",
  "level": "Expert",
  "keywords": [
    "JavaScript", "TypeScript", "Vue.js", "Nuxt", "React", 
    "Next.js", "Svelte", "HTML5", "CSS3", "SASS", "Tailwind"
  ]
}
```

## Scénario 3 : Changer les coordonnées

### Via JSON (plus simple pour les infos de base)

Édite `data/cv.json` section `basics` :

```json
{
  "basics": {
    "name": "Jean-Sébastien PERU",
    "label": "Senior Frontend Developer",
    "email": "nouveau.email@exemple.fr",
    "phone": "06 12 34 56 78",
    "url": "https://mon-nouveau-site.dev"
  }
}
```

Puis :
```bash
npm run build
```

## Scénario 4 : Créer plusieurs versions de CV

### Pour différents types de postes

```bash
# Créer un CV "Frontend Focus"
cp data/cv.json data/cv-frontend.json
# Éditer cv-frontend.json pour mettre l'accent sur le frontend

# Créer un CV "Full-Stack"
cp data/cv.json data/cv-fullstack.json
# Éditer cv-fullstack.json pour équilibrer front et back

# Générer les PDFs
node scripts/generate-pdf.js # Utilise cv.json par défaut
# Modifier le script pour utiliser cv-frontend.json ou cv-fullstack.json
```

## Scénario 5 : Tester différents designs rapidement

### Méthode rapide : Modifier les couleurs

Édite `styles/cv.css` :

```css
/* Version 1 : Vert (actuel) */
border-bottom: 3px solid #10b981;
color: #10b981;

/* Version 2 : Bleu professionnel */
border-bottom: 3px solid #2563eb;
color: #2563eb;

/* Version 3 : Violet créatif */
border-bottom: 3px solid #7c3aed;
color: #7c3aed;
```

Génère le PDF pour voir le résultat :
```bash
npm run pdf
```

## Scénario 6 : Workflow avec Git

### Setup initial
```bash
cd /Users/jsperu/DEV/cv-generator
git init
git add .
git commit -m "Initial commit: CV generator setup"
```

### Workflow quotidien
```bash
# Éditer le CV
vim output/cv.md

# Synchroniser
npm run md:to-json
npm run pdf

# Versionner
git add data/cv.json output/cv.md output/cv.pdf
git commit -m "Update: Added new experience at X"
```

## Scénario 7 : Intégration avec Nuxt Content

### Dans ton projet Nuxt

```bash
# Créer un lien symbolique (recommandé pour auto-sync)
ln -s /Users/jsperu/DEV/cv-generator/output/cv.md ~/ton-projet-nuxt/content/cv.md

# Ou copier manuellement quand tu veux publier
cp /Users/jsperu/DEV/cv-generator/output/cv.md ~/ton-projet-nuxt/content/cv.md
```

### Utiliser dans Nuxt
```vue
<script setup>
const { data: cv } = await useAsyncData('cv', () => queryContent('cv').findOne())
</script>

<template>
  <ContentDoc :path="'/cv'" />
</template>
```

## Scénario 8 : Automatiser avec un script shell

Crée un fichier `update-cv.sh` :

```bash
#!/bin/bash

cd /Users/jsperu/DEV/cv-generator

# Éditer le Markdown
vim output/cv.md

# Synchroniser et générer
npm run md:to-json
npm run pdf

# Copier vers ton site
cp output/cv.md ~/ton-site-nuxt/content/
cp output/cv.pdf ~/ton-site-nuxt/public/downloads/

echo "✅ CV mis à jour !"
```

Rends-le exécutable :
```bash
chmod +x update-cv.sh
```

## Scénario 9 : Partager uniquement le PDF

```bash
# Copier le PDF dans un dossier public (Dropbox, Drive, etc.)
cp output/cv.pdf ~/Dropbox/Public/CV_JeanSebastien_PERU.pdf

# Ou l'envoyer par email directement
open output/cv.pdf
```

## Scénario 10 : Backup automatique

Ajoute à ton `.bashrc` ou `.zshrc` :

```bash
# Fonction pour backup le CV
backup-cv() {
  BACKUP_DIR="$HOME/Backups/CV"
  mkdir -p "$BACKUP_DIR"
  DATE=$(date +%Y%m%d)
  cp /Users/jsperu/DEV/cv-generator/output/cv.pdf "$BACKUP_DIR/CV_$DATE.pdf"
  echo "✅ Backup créé : CV_$DATE.pdf"
}
```

Utilisation :
```bash
backup-cv
```

---

**Astuce** : Crée des alias dans ton shell pour gagner du temps !

```bash
# Dans .bashrc ou .zshrc
alias cv-edit="cd /Users/jsperu/DEV/cv-generator && vim output/cv.md"
alias cv-build="cd /Users/jsperu/DEV/cv-generator && npm run md:to-json && npm run pdf"
alias cv-open="open /Users/jsperu/DEV/cv-generator/output/cv.pdf"
```
