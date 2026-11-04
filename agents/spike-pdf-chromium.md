# Spike PDF — WeasyPrint vs Chromium

Généré le 2026-11-04T16:23:28.149Z (UTC).

Proxy Electron : Playwright `page.pdf` (Chromium headless).
Référence : WeasyPrint sur le même HTML (sans `inlineCss` pour WeasyPrint, avec `inlineCss` pour Chromium).

**Verdict automatique :** `go-chromium-with-layout-diff`

En pratique : sur classique / moderne / serif / compact, le texte `pdftotext` (sans `-layout`) est **byte-identique** à WeasyPrint. Seul **Fil** diffère : coupure de ligne sur l’URL LinkedIn. Les écarts « layout » (lignes vides avec `pdftotext -layout`) ne changent pas l’ordre ATS. **Chromium `printToPDF` est acceptable pour Electron v1** si le pixel-perfect WeasyPrint n’est pas exigé.

- `go-chromium` : ATS OK, mêmes pages, même texte extrait
- `go-chromium-with-layout-diff` : ATS OK, mais pagination ou wrapping différent → OK si le pixel-perfect WeasyPrint n’est pas exigé
- `keep-weasyprint` : échec ATS Chromium → garder WeasyPrint (sidecar ou serveur)

| Thème | Weasy pages | Chromium pages | ATS Weasy | ATS Chromium | Texte `pdftotext` |
|---|---:|---:|---|---|---|
| classique | 1 | 1 | OK | OK | identique |
| moderne | 1 | 1 | OK | OK | identique |
| serif | 1 | 1 | OK | OK | identique |
| compact | 1 | 1 | OK | OK | identique |
| fil | 1 | 1 | OK | OK | différence mineure |

## Détails ATS Chromium

### classique

Ordre de lecture OK.

### moderne

Ordre de lecture OK.

### serif

Ordre de lecture OK.

### compact

Ordre de lecture OK.

### fil

Ordre de lecture OK.

## Lecture

- WeasyPrint ATS global : OK
- Chromium ATS global : OK
- Thèmes avec pages différentes : aucun
- Thèmes avec texte extrait différent : fil

Les PDF générés restent hors git (`output/` ou artefacts CI). Relancer :

```bash
node scripts/spike-pdf-chromium.js --out output/spike-pdf-chromium
```

## Multipage (complément)

CV allongé (8 postes, résumé long) → **3 pages** WeasyPrint et Chromium, sur les 5 thèmes.

| Contrôle | Résultat |
|---|---|
| Nombre de pages | Identique (3 / 3) |
| Ordre ATS (postes, résumés, puces, chronologie) | OK des deux côtés |
| Texte `pdftotext` | Identique classique/moderne ; wrapping seulement sur serif/compact/fil |
| Coupures de page | Sur classique/serif, la page 2 peut commencer au milieu d’un job (puce) — **même comportement WeasyPrint et Chromium** |

**Verdict multipage :** OK pour valider Chromium. Pas de régression vs WeasyPrint. Les `page-break-inside: avoid` du CSS ne sont pas parfaits aujourd’hui, mais ce n’est pas spécifique à Electron.

## Décision produit

**Rendu Chromium validé** (4 nov. 2026) pour la v1 Electron / macOS. Prochaine étape produit : coquille desktop et distribution DMG — pas un nouveau spike PDF.

