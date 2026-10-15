# resume-generator

CV JSON (`data/cv.json`) rendu en une colonne, puis exporté en PDF par WeasyPrint. L'ordre du texte suit l'ordre de lecture, pour les logiciels de recrutement (ATS).

```bash
npm run build:simple
```

Le PDF est écrit dans `output/cv.pdf` (non versionné). WeasyPrint doit être disponible (`weasyprint` ou `python3 -m weasyprint`).
