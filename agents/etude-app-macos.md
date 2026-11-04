# Étude — Multi-surfaces : web, VPS, desktop macOS

**Statut** : décisions produit actées (nov. 2026) ; spike PDF Chromium exécuté  
**Périmètre** : une base de code, plusieurs façons de l’utiliser  
**Cible v1 desktop** : **Electron + TypeScript** (macOS, hors App Store)  
**Plus tard** : Tauri 2 / Rust éventuel ; Windows / Linux  
**SwiftUI/AppKit** : hors périmètre tant que le web reste une surface officielle

Spike PDF : voir [`agents/spike-pdf-chromium.md`](./spike-pdf-chromium.md)  
Script : `node scripts/spike-pdf-chromium.js`

---

## 0. Décisions (novembre 2026)

| Question | Décision |
|---|---|
| PDF | **Validé (nov. 2026)** : Chromium `printToPDF` pour Electron v1. Spike 1 page + multipage (3 pages) = ATS OK, même pagination que WeasyPrint. Pixel-perfect non exigé ; WeasyPrint reste pour la CLI / repli. |
| VPS | Déployer l’app derrière un nom de domaine. **Pas de base de données** ; `localStorage` comme aujourd’hui (instance privée / navigateur). |
| Desktop v1 | **macOS seulement** |
| Distribution | **Hors Mac App Store** (DMG signé et notarié) |
| Stack desktop | **Electron + TypeScript d’abord** ; Tauri / Rust éventuel plus tard (maintenu avec agents) |
| Monorepo | Pas obligatoire en v1. Couche `app/src/platform/` puis, si besoin, workspaces `packages/*`. |

### Surfaces

1. **npm local** — déjà en place (`npm run app`).
2. **VPS** — `npm run app:build` + `node server/index.js` derrière HTTPS / reverse proxy ; mêmes API, même `localStorage`.
3. **Desktop macOS (Electron)** — coquille autour de `app/dist` + serveur Node embarqué ; PDF via Chromium `printToPDF` (WeasyPrint optionnel en repli).
4. **Windows / Linux** — même coquille Electron, après macOS.
5. **Tauri** — piste ultérieure si la taille / l’empreinte deviennent prioritaires.

---

## 1. Résumé exécutif

L'application actuelle est une SPA Vue 3 servie par un petit serveur HTTP Node local. Elle peut donc être embarquée dans Electron sans réécrire l'interface.

Le travail réel se concentre sur quatre points :

1. **Découpler le front du transport HTTP** : `app/src/api/client.ts` centralise déjà les appels → adaptateur `platform/` (HTTP vs IPC).
2. **Garder le serveur Node en v1** : validation, PDF, IA restent dans `server/` ; Electron le lance en local.
3. **PDF Chromium** : le spike montre un ordre de lecture ATS équivalent à WeasyPrint ; on peut livrer sans Python embarqué. WeasyPrint reste pour la CLI et comme repli.
4. **Industrialiser la distribution macOS** : signature, notarisation, DMG, mises à jour, CI.

Estimation indicative pour une version 1 :

| Cible | Charge | Taille approximative | Risque principal |
|---|---:|---:|---|
| **Electron + TS** | **14–24 j** | **120–200 Mo** | Packaging / signature macOS |
| Tauri 2 (plus tard) | 25–40 j | 15–40 Mo (sans Python) | Courbe Rust + PDF WebKit |
| Tauri 2 + sidecar WeasyPrint | 35–50 j | 100–180 Mo | Empaquetage Python |
| SwiftUI/AppKit | 50–80 j | 20–40 Mo | Deux bases de code |

**Recommandation v1 : Electron + TypeScript.** Le spike PDF Chromium débloque l’absence de WeasyPrint dans le DMG. Tauri reste documenté, pas engagé.

---

## 2. Contexte et objectifs

### 2.1 Produit actuel

- Éditeur de CV Vue 3 + Pinia + Vite.
- Import JSON Resume, JSON générique et Markdown.
- Variantes de CV stockées dans `localStorage`.
- Aperçu HTML, export PDF, HTML, Markdown et JSON.
- Relecture IA via un fournisseur compatible OpenAI, avec Ollama par défaut.
- CLI Node qui génère des PDF avec WeasyPrint.
- PWA installable, avec service worker.
- CI GitHub Actions : tests Node, tests Vitest, build, Playwright.

### 2.2 Hypothèses de travail

- La cible principale est **macOS 13+**, Apple Silicon et Intel.
- L'application web, la PWA et la CLI doivent continuer à fonctionner.
- Les données personnelles restent locales par défaut.
- La distribution se fait d'abord **hors App Store** (DMG signé et notarisé).
- L'IA reste optionnelle et les clés ne sont jamais embarquées dans l'application.
- Le rendu PDF doit rester lisible par les ATS : texte sélectionnable, ordre de lecture conservé, une colonne.

### 2.3 Non-objectifs de la v1

- Réécrire toute la logique métier en Swift.
- Supporter Windows et Linux dès la v1.
- Publier sur le Mac App Store.
- Refondre l'identité visuelle ou l'UX de l'éditeur.
- Supprimer la CLI ou la version web.

### 2.4 Critères de décision

| Critère | Poids |
|---|---|
| Réutilisation de l'existant | Fort |
| Fidélité du PDF et lisibilité ATS | Fort |
| Facilité de distribution et de mise à jour | Fort |
| Taille et empreinte mémoire | Moyen |
| Sentiment natif macOS | Moyen |
| Coût de maintenance | Moyen |
| Compatibilité App Store | Faible en v1, fort à moyen terme |
| Compatibilité Windows/Linux | Faible |

---

## 3. État des lieux technique

### 3.1 Cartographie

| Élément | Rôle | Réutilisable en natif |
|---|---|---|
| `app/src/App.vue`, composants, stores | Interface et état | Oui, quasi tel quel |
| `app/src/api/client.ts` | Tous les appels HTTP | Oui, via une couche de transport |
| `app/src/stores/resume.ts` | Variantes, langue, thème | Oui, avec un adaptateur de stockage |
| `app/src/lib/download.ts` | Téléchargement via `Blob` | À remplacer par des dialogues natifs |
| `src/validate.js` | Validation | Oui, pur JS |
| `src/normalize.js` | JSON Resume → format local | Oui, pur JS |
| `src/parse-markdown.js` | Import Markdown | Oui, pur JS |
| `src/markdown.js` | Export Markdown | Oui, dépend de `render.js` |
| `src/render.js` | HTML du CV | Oui, après suppression de la dépendance à `fs` |
| `templates/`, `styles/`, `i18n/` | Gabarit, CSS, traductions | À inliner au build |
| `src/themes.js` | Thèmes | Oui, pur JS |
| `src/weasyprint.js` | Génération PDF | Non portable directement |
| `server/index.js` | API locale et fichiers statiques | Remplaçable par IPC + commandes natives |
| `server/ai/` | Proxy IA et garde-fous | À déplacer côté natif ou à conserver en sidecar |
| `scripts/check-reading-order.js` | Contrôle ATS | Oui, comme test de non-régression |

### 3.2 Points de couplage

**`render.js` lit le disque.** Il charge `templates/cv.html`, `styles/cv.css` et `i18n/*.json` via `fs`. Deux options :

- inliner ces fichiers au build (`?raw` avec Vite, ou génération d'un module JS) ;
- conserver un petit backend Node et garder `fs`.

La première option est préférable pour supprimer le serveur local en production.

**`client.ts` est le bon point de couture.** Toutes les opérations passent déjà par des fonctions nommées (`fetchExample`, `validateResume`, `previewResume`, `requestPdf`, etc.). Il suffit de remplacer l'implémentation `fetch` par une implémentation Tauri ou Electron.

**Le stockage est implicite.** `localStorage` fonctionne dans un WebView, mais il est fragile pour des documents importants : pas de sauvegarde, pas d'accès fichier, quota, migration difficile. Une application native doit écrire dans `~/Library/Application Support/<bundle-id>/`.

**Le PDF est la vraie dépendance lourde.** WeasyPrint nécessite Python, Pango, HarfBuzz, fontconfig et leurs bibliothèques natives. C'est faisable à empaqueter, mais cela domine le budget de taille, de signature et de maintenance.

### 3.3 Ce qui se transpose bien

- Le HTML et le CSS du CV, déjà pensés pour l'impression (`@page`, `page-break-*`, `print-color-adjust`).
- Les quatre thèmes et les accents.
- Les tests unitaires existants.
- Le contrôle d'ordre de lecture avec `pdftotext`.
- La logique d'import et de validation.

### 3.4 Ce qui ne se transpose pas directement

- Le serveur HTTP local et ses routes `/api/*`.
- `weasyprint` comme binaire externe.
- Les téléchargements par `Blob`.
- `localStorage` comme stockage principal.
- Les secrets lus dans `.env` par le serveur.

---

## 4. Options étudiées

### 4.1 PWA « Ajouter au Dock »

Depuis macOS Sonoma, Safari permet d'installer une PWA dans le Dock. L'application est déjà prête : manifest, icônes et service worker existent.

**Avantages**

- Effort quasi nul.
- Fenêtre dédiée, icône, démarrage rapide.
- Aucun impact sur le code.

**Limites**

- Pas de vrais menus macOS ni de documents récents.
- Accès fichier limité.
- Export PDF dépendant de la boîte d'impression du navigateur.
- Pas de mise à jour native ni de signature d'application.
- Pas de vraie intégration système.

**Verdict** : bon stopgap commercial, pas une cible native.

### 4.2 Electron

Electron embarque Chromium et Node. Le serveur actuel peut être conservé presque tel quel.

**Avantages**

- Migration la plus rapide.
- Réutilisation intégrale de `server/index.js` et de WeasyPrint.
- `webContents.printToPDF` disponible immédiatement.
- Écosystème mature : `electron-builder`, `electron-updater`, notarisation.
- Même code possible pour Windows et Linux.

**Inconvénients**

- 120–200 Mo installés, empreinte mémoire élevée.
- Le rendu PDF Chromium diffère de WeasyPrint : pagination, césures, polices.
- Le serveur local doit être sécurisé (port, CSP, accès réseau).
- Sentiment natif moyen.

**Verdict** : meilleur choix pour valider vite la demande et obtenir la parité fonctionnelle.

### 4.3 Tauri 2

Tauri utilise le WebView du système (WKWebView sur macOS) et un backend Rust. L'interface Vue est conservée.

**Avantages**

- Application légère (15–40 Mo sans Python).
- Meilleure intégration macOS : menus, fenêtres, dialogues, Keychain, mise à jour.
- Surface d'attaque plus faible qu'Electron.
- Possibilité de compiler aussi pour Windows et Linux.
- Architecture propre : IPC typé, permissions explicites.

**Inconvénients**

- Backend Rust à écrire pour le PDF, les fichiers, le stockage et l'IA.
- Pas d'export PDF intégré : il faut un plugin natif ou un sidecar.
- Rendu WKWebView à valider par rapport à WeasyPrint.
- Courbe d'apprentissage Rust pour l'équipe.
- Écosystème plus jeune qu'Electron.

**Verdict** : meilleur compromis pour une application macOS durable et légère.

### 4.4 SwiftUI / AppKit

Réécriture de l'interface et de la logique en Swift.

**Avantages**

- Finition native maximale.
- Meilleure intégration App Store, sandbox, documents, iCloud, accessibilité.
- PDF via PDFKit, sans dépendance Python.
- Taille et performances excellentes.

**Inconvénients**

- Réécriture de l'éditeur, des formulaires, des thèmes, de l'import et de la logique de rendu.
- Deux bases de code à maintenir si le web reste.
- Coût et délai les plus élevés.
- Perte de l'écosystème Vue/Pinia.

**Verdict** : à envisager seulement si macOS est le seul marché et si l'App Store est un objectif structurant.

### 4.5 Mac Catalyst / Capacitor

Mac Catalyst exécute une app iPad sur macOS. Capacitor cible d'abord iOS/Android.

**Limites** : intégration macOS limitée, accès fichier et impression peu naturels, pas de backend Node, App Store contraignant.

**Verdict** : écarté.

### 4.6 Comparaison synthétique

| Critère | PWA Dock | Electron | **Tauri 2** | SwiftUI |
|---|---|---|---|---|
| Effort v1 | 0 | Faible | Moyen | Très élevé |
| Taille | Web | 120–200 Mo | **15–40 Mo** | 20–40 Mo |
| Réutilisation du code | 100 % | ~95 % | ~85 % | Faible |
| Sentiment natif | Faible | Moyen | Bon | Excellent |
| PDF | Navigateur | Chromium | WKWebView/PDFKit | PDFKit |
| Fidélité vs WeasyPrint | Moyenne | Moyenne | À valider | À valider |
| App Store | Non | Possible, lourd | Possible | Naturel |
| Windows/Linux | Oui (web) | Oui | Oui | Non |
| Maintenance | Faible | Moyenne | Moyenne | Élevée |

---

## 5. Recommandation

### 5.1 Décision actée (nov. 2026)

**Cible v1 : Electron + TypeScript**, distribution macOS hors App Store.

**PDF v1 : Chromium `printToPDF`** (validé par le spike ATS). WeasyPrint reste pour la CLI et le VPS / npm si installé ; pas obligatoire dans le DMG.

**Piste ultérieure : Tauri 2** si la taille et l’empreinte deviennent prioritaires, une fois Electron stabilisé. Pas de SwiftUI tant que le web reste une surface officielle.

### 5.2 Pourquoi Electron maintenant

- Une seule stack TypeScript / Node : toi + agents, sans Rust immédiat.
- Réutilisation quasi totale de `server/index.js` et de l’éditeur Vue.
- Le spike Chromium montre un texte ATS équivalent à WeasyPrint (identique sur 4 thèmes, wrapping LinkedIn seulement sur Fil).
- Chemin naturel vers Windows / Linux plus tard.
- Chaîne de packaging connue (`electron-builder`, notarisation).

### 5.3 Quand reconsidérer Tauri

- Le DMG Electron est trop lourd pour le positionnement produit.
- La couche `platform/` est stable et le port IPC est borné.
- L’équipe (humain + agents) assume une petite surface Rust.

---

## 6. Architecture cible

### 6.1 Vue d'ensemble

```text
┌──────────────────────────────────────────────────────┐
│ Application macOS (Tauri 2)                          │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │ WKWebView                                      │  │
│  │  Vue 3 · Pinia · composants · i18n             │  │
│  │  platform/tauri.ts  ──► invoke()               │  │
│  └───────────────────────┬────────────────────────┘  │
│                          │ IPC typé                   │
│  ┌───────────────────────▼────────────────────────┐  │
│  │ Commandes Rust                                 │  │
│  │  PDF · fichiers · stockage · Keychain · IA     │  │
│  │  menus · fenêtres · updater                    │  │
│  └───────┬───────────────────────┬────────────────┘  │
│          │                       │                   │
│  WKWebView/PDFKit        ~/Library/Application       │
│  ou sidecar WeasyPrint   Support/<bundle-id>/        │
└──────────────────────────────────────────────────────┘
```

### 6.2 Couche plateforme

Créer une abstraction stable :

```text
app/src/platform/
  transport.ts   // interface commune
  http.ts        // implémentation web actuelle
  tauri.ts       // invoke() vers Rust
  storage.ts     // localStorage en web, fichiers en natif
  files.ts       // Blob en web, dialogues natifs en desktop
  ai.ts          // proxy HTTP en web, commande native en desktop
```

`app/src/api/client.ts` ne dépend plus que de `transport`. Le build web et le build natif partagent les mêmes composants et les mêmes stores.

Exemple d'interface :

```ts
export interface Transport {
  fetchExample(): Promise<Resume>
  validate(data: unknown): Promise<string[]>
  preview(data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<PreviewResult>
  pdf(data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<Uint8Array>
  html(data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<string>
  markdown(data: Resume, lang: CvLang): Promise<string>
}
```

### 6.3 Logique métier embarquée

À terme, le WebView exécute :

- `validate`
- `normalize`
- `parse-markdown`
- `markdown`
- `render`, avec template, CSS et i18n inlinés

Avantages :

- pas de serveur local en production ;
- démarrage plus rapide ;
- moins de surface réseau ;
- la CLI continue d'utiliser les mêmes modules via Node.

Il faudra convertir progressivement les modules CommonJS en modules compatibles navigateur, ou les empaqueter avec esbuild/Vite. Les tests existants servent de filet de sécurité.

### 6.4 Stockage

Cible :

```text
~/Library/Application Support/com.jsperu.resume-generator/
  variants/
    <uuid>.json
  index.json
  backups/
    <uuid>.<timestamp>.json
  settings.json
```

Bonnes pratiques :

- écriture atomique : fichier temporaire puis `rename` ;
- sauvegarde avant migration ;
- version de schéma ;
- export/import de toutes les variantes ;
- migration unique depuis `localStorage` ou depuis un export JSON ;
- pas de données personnelles dans les logs.

### 6.5 IA

- Clé API dans le **Keychain**, jamais dans le bundle ni dans `localStorage`.
- Requêtes sortantes depuis Rust (`reqwest`) ou depuis un sidecar Node.
- Ollama local continue de fonctionner via `http://127.0.0.1:11434`.
- Indicateur clair du fournisseur et du caractère optionnel de l'envoi.
- Garde-fous existants (`server/ai/guard.js`) conservés.

### 6.6 Sécurité Tauri

- CSP stricte, pas de contenu distant.
- Capacités minimales par fenêtre.
- Validation de toutes les entrées IPC.
- Pas de plugin `shell` ouvert sans nécessité.
- Navigation externe bloquée ou ouverte dans le navigateur.
- Mises à jour signées et vérifiées.

---

## 7. Stratégie PDF

### 7.1 Pipeline actuel

```text
JSON → render() → HTML + styles/cv.css → weasyprint → PDF
```

WeasyPrint apporte :

- un moteur CSS d'impression fiable ;
- `@page` A4 et marges ;
- une pagination stable ;
- un PDF avec texte sélectionnable ;
- un comportement reproductible en CI Linux.

### 7.2 Option A — PDF natif macOS

Deux API sont candidates.

**`NSPrintOperation` sur la WKWebView**

- applique le média `print` et la pagination ;
- permet de sauvegarder directement en PDF via `NSPrintInfo` (`jobDisposition = .save`) ;
- correspond le mieux au rendu attendu par `@media print`.

**`WKWebView.createPDF(configuration:completionHandler:)`**

- plus simple ;
- disponible depuis macOS 11 ;
- peut ne pas appliquer le média `print` de la même façon ;
- à tester sur les quatre thèmes et les CV longs.

**Avantages**

- zéro Python, zéro Pango.
- Application légère.
- PDF vectoriel, texte sélectionnable, polices système.
- Signature et notarisation simplifiées.
- Compatible sandbox et App Store.

**Risques**

- différences de pagination avec WeasyPrint ;
- gestion des veuves et orphelines ;
- rendu des couleurs et des filets ;
- ordre de lecture à revalider ;
- comportement variable selon la version de macOS.

**Validation obligatoire**

- comparer `pdftotext -layout` avec la sortie WeasyPrint ;
- exécuter `scripts/check-reading-order.js` sur les PDF générés ;
- tester : 1 page, 2 pages, CV très long, 4 thèmes, FR/EN, accents clair et sombre ;
- vérifier l'absence de contenu coupé ;
- vérifier la taille et les métadonnées.

### 7.3 Option B — sidecar WeasyPrint

Empaqueter Python, WeasyPrint et leurs dépendances natives.

**Avantages**

- parité de rendu avec la CLI et le web ;
- pas de régression CSS ;
- comportement déjà testé.

**Inconvénients**

- +80 à 150 Mo ;
- collecte et réécriture des chemins des dylibs Pango/HarfBuzz/fontconfig ;
- binaire universel arm64 + x86_64 ;
- signature de chaque binaire imbriqué ;
- entitlements et sandbox plus délicats ;
- mise à jour et audit de sécurité plus lourds ;
- App Store fortement compromise.

**Verdict** : à réserver au cas où l'option A échoue aux tests ATS, ou si la fidélité pixel-perfect est un argument commercial.

### 7.4 Point de décision

Le spike PDF doit répondre à une question simple :

> Le PDF produit par WKWebView est-il suffisamment proche de WeasyPrint pour être le PDF officiel de l'application macOS ?

Si oui : Tauri sans Python.  
Si non : sidecar WeasyPrint, ou Electron avec Chromium, ou conservation de WeasyPrint uniquement pour la CLI.

---

## 8. Plan de migration

### 8.1 Vue d'ensemble

| Phase | Contenu | Charge | Critère de sortie |
|---|---|---:|---|
| 0 | Cadrage et PWA Dock | 0,5 j | Décision produit documentée |
| 1 | Abstraction plateforme | 2–3 j | Build web inchangé, interface `Transport` en place |
| 2 | Coquille Tauri | 3–5 j | L'app s'ouvre et charge l'éditeur |
| 3 | Core JS embarqué | 3–5 j | Validation, import et aperçu sans serveur |
| 4 | PDF natif | 5–10 j | PDF A4 valide sur les cas de test |
| 5 | UX et données natives | 5–8 j | Fichiers, menus, stockage, Keychain |
| 6 | Distribution | 3–5 j | DMG signé, notarisé, mise à jour testée |
| 7 | Stabilisation et tests | 3–5 j | Parcours complets validés |
| **Total** | | **24–41 j** | **v1 publiable** |

Ajouter 8–15 j si le sidecar WeasyPrint est retenu.

### 8.2 Phase 0 — Cadrage

- Choisir la distribution : DMG hors App Store ou Mac App Store.
- Fixer la version minimale de macOS.
- Lister les fonctions indispensables de la v1.
- Tester la PWA « Ajouter au Dock » comme démonstrateur.
- Décider si Windows/Linux restent envisagés.

### 8.3 Phase 1 — Abstraction plateforme

- Créer `app/src/platform/transport.ts`.
- Déplacer les appels `fetch` de `client.ts` dans `http.ts`.
- Injecter le transport selon l'environnement.
- Extraire le stockage de `resume.ts` derrière `storage.ts`.
- Extraire les téléchargements de `download.ts` derrière `files.ts`.
- Conserver les tests Vitest et Playwright existants.

**Sortie** : la version web fonctionne exactement comme avant, mais le front ne connaît plus HTTP directement.

### 8.4 Phase 2 — Coquille Tauri

Prérequis : Rust, Xcode Command Line Tools.

```bash
npm install -D @tauri-apps/cli
npx tauri init
```

Ajouter aussi les scripts `tauri`, `tauri:dev` et `tauri:build` au `package.json` racine.

Configuration à adapter :

```json
{
  "build": {
    "beforeDevCommand": "npm run app",
    "devUrl": "http://127.0.0.1:5173",
    "beforeBuildCommand": "npm run app:build",
    "frontendDist": "../app/dist"
  },
  "app": {
    "windows": [
      { "title": "resume-generator", "width": 1280, "height": 860 }
    ]
  }
}
```

Pendant la phase de transition, `beforeDevCommand` lance le serveur Node et Vite (`npm run app`). Une fois la logique métier embarquée dans le WebView, il peut être réduit à `npm run dev --prefix app`.

Travaux :

- fenêtre principale, taille minimale, restauration de position ;
- menu macOS ;
- icône et nom d'application ;
- single-instance ;
- ouverture de fichiers `.json` ;
- mode développement avec Vite ;
- build de production.

**Sortie** : l'éditeur s'affiche dans une fenêtre native.

### 8.5 Phase 3 — Core JS embarqué

- Inliner `templates/cv.html`, `styles/cv.css` et `i18n/*.json`.
- Supprimer `fs` et `path` du chemin navigateur.
- Rendre `render`, `validate`, `normalize`, `parse-markdown` et `markdown` importables par Vite.
- Conserver les versions Node pour la CLI.
- Ajouter des tests de parité web/natif.

**Sortie** : aperçu, validation et import fonctionnent sans serveur HTTP.

### 8.6 Phase 4 — PDF natif

- Spike `NSPrintOperation` sur la WKWebView.
- Spike `createPDF`.
- Choisir l'API selon les résultats ATS.
- Ajouter une commande Rust `export_pdf`.
- Ajouter un dialogue d'enregistrement natif.
- Ajouter un bouton « Exporter en PDF » qui écrit directement le fichier.
- Conserver l'impression comme option secondaire.
- Ajouter les tests de non-régression PDF.

**Sortie** : export PDF natif validé, ou décision documentée de passer au sidecar.

### 8.7 Phase 5 — UX et données natives

- Stockage dans `Application Support`.
- Migration depuis `localStorage` ou import d'un export.
- Sauvegardes atomiques et historique.
- Dialogues ouvrir/enregistrer.
- Glisser-déposer d'un JSON ou Markdown.
- Fichiers récents.
- Menus et raccourcis : `⌘N`, `⌘O`, `⌘S`, `⌘P`, `⌘Z`.
- Keychain pour les clés IA.
- Mode sombre et accessibilité.
- Partage macOS.
- Option iCloud Drive plus tard.

**Sortie** : l'application se comporte comme une app de bureau, pas comme un site encapsulé.

### 8.8 Phase 6 — Distribution

- Identifiant de bundle stable, par exemple `com.jsperu.resume-generator`.
- Synchronisation de version avec `package.json` (voir § 9.3).
- Certificat Developer ID Application.
- Hardened runtime et entitlements minimaux.
- Signature des binaires imbriqués.
- Notarisation et agrafage.
- DMG et archive ZIP pour les mises à jour.
- Tauri updater avec clé de signature.
- CI macOS.
- Test sur une machine vierge avec Gatekeeper.

**Sortie** : un utilisateur peut télécharger, ouvrir et mettre à jour l'app sans avertissement de sécurité.

---

## 9. Distribution, signature et mises à jour

### 9.1 Distribution hors App Store

C'est la voie recommandée pour la v1.

- Compte Apple Developer : 99 $/an.
- Certificat **Developer ID Application**.
- Signature avec `--options runtime --timestamp`.
- Notarisation avec `notarytool`.
- Agrafage avec `stapler`.
- Vérification avec `spctl -a -vv` et `codesign --verify --deep --strict`.
- DMG signé et notarisé.
- Site web ou GitHub Releases pour la distribution.

### 9.2 Mac App Store

Envisageable plus tard, mais :

- sandbox obligatoire ;
- sidecar Python fortement déconseillé ;
- accès aux fichiers via security-scoped bookmarks ;
- revue Apple et délais ;
- commission de 30 % (15 % pour les petites structures) ;
- nécessité d'une version native du PDF.

La stratégie recommandée est donc : **DMG d'abord**, App Store ensuite si le produit le justifie.

### 9.3 Intégration avec le versionnage existant

Le dépôt utilise déjà semantic-release (`.releaserc.json`) pour mettre à jour `package.json`, `CHANGELOG.md`, créer le tag et la release GitHub. Il faudra étendre ce flux :

- synchroniser `src-tauri/tauri.conf.json` ;
- synchroniser `src-tauri/Cargo.toml` ;
- ajouter ces fichiers aux `assets` de `@semantic-release/git` ;
- éventuellement ajouter un script `scripts/sync-version.js` invoqué par `@semantic-release/exec`.

Exemple de préparateur :

```json
[
  "@semantic-release/exec",
  { "prepareCmd": "node scripts/sync-version.js ${nextRelease.version}" }
]
```

Les builds macOS pourront ensuite être déclenchés sur le tag `vX.Y.Z`.

### 9.4 CI/CD

- Runner `macos-14` ou plus récent.
- Import du certificat dans le trousseau temporaire.
- Secrets : certificat, mot de passe, Apple ID, mot de passe d'application ou clé API App Store Connect, identifiant d'équipe.
- Build universel :

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npx tauri build --target universal-apple-darwin
```

- Notarisation, agrafage et publication de l'artefact.
- Mise à jour du flux Tauri avec signature.

---

## 10. Sécurité, données et confidentialité

- Les CV sont des données personnelles : stockage local par défaut.
- Aucun envoi automatique vers un service d'IA.
- Les clés API vont dans le Keychain, pas dans un fichier `.env` livré.
- Les logs ne doivent jamais contenir le contenu d'un CV.
- Les exports sont explicites et l'utilisateur choisit le dossier.
- Les mises à jour doivent être signées ; une mise à jour non vérifiée est refusée.
- La CSP et les capacités Tauri limitent l'accès au système.
- Si télémétrie : opt-in, anonyme, documentée.

---

## 11. Risques

| Risque | Probabilité | Impact | Mitigation |
|---|---|---|---|
| PDF WebKit trop différent de WeasyPrint | Moyenne | Élevé | Spike tôt, tests ATS, repli sidecar |
| Empaquetage WeasyPrint/Pango complexe | Élevée | Élevé | Éviter si possible, sinon budget dédié |
| Signature/notarisation des binaires imbriqués | Moyenne | Élevé | Tester tôt sur une build réelle |
| Perte de données lors de la migration | Faible | Élevé | Export préalable, écritures atomiques, backups |
| Refus App Store | Moyenne | Moyen | Distribution DMG en v1 |
| Courbe Rust | Moyenne | Moyen | Limiter Rust à l'IPC et aux intégrations |
| Régression UI dans WKWebView | Moyenne | Moyen | Tests Playwright WebKit + smoke tests natifs |
| Divergence macOS 13/14/15 | Faible | Moyen | Matrice de tests minimale |
| Mises à jour non signées | Faible | Élevé | Clés dédiées, vérification automatique |
| Dérive de maintenance entre web et natif | Moyenne | Moyen | Couche plateforme et tests partagés |

---

## 12. Coûts et délais

### 12.1 Charge

| Poste | Tauri | Electron | SwiftUI |
|---|---:|---:|---:|
| Socle et packaging | 6–10 j | 3–5 j | 10–15 j |
| PDF | 5–10 j | 3–5 j | 8–12 j |
| Données et UX natives | 5–8 j | 3–5 j | 15–25 j |
| Signature et distribution | 3–5 j | 2–4 j | 5–8 j |
| Tests et stabilisation | 5–8 j | 3–5 j | 10–20 j |
| **Total** | **24–41 j** | **14–24 j** | **48–80 j** |

Les fourchettes supposent un développeur expérimenté, hors design et hors refonte produit.

### 12.2 Coûts récurrents

- Apple Developer Program : 99 $/an.
- Minutes CI macOS.
- Éventuellement Sentry ou équivalent.
- Maintenance des dépendances et des versions macOS.

---

## 13. Critères de succès de la v1

### Fonctionnel

- Importer JSON Resume, JSON et Markdown.
- Créer, renommer, dupliquer et supprimer des variantes.
- Changer langue, accent et thème.
- Aperçu fidèle.
- Exporter PDF, HTML, Markdown et JSON.
- Relecture IA optionnelle.
- Fonctionner hors ligne pour l'édition et l'export.

### PDF

- A4, une colonne.
- Texte sélectionnable.
- Ordre de lecture conforme.
- Pas de contenu coupé.
- Rendu correct sur les quatre thèmes.
- Taille raisonnable.
- Validation par `scripts/check-reading-order.js`.

### Native

- Ouverture et enregistrement de fichiers.
- Glisser-déposer.
- Menus et raccourcis.
- Fichiers récents.
- Mode sombre.
- Démarrage inférieur à 2 secondes.
- Mémoire contenue.

### Distribution

- Signature Developer ID.
- Notarisation réussie.
- Binaire universel.
- DMG.
- Mise à jour testée entre deux versions.
- Ouverture sans avertissement sur une machine vierge.

### Données

- Migration sans perte.
- Sauvegardes.
- Export complet.
- Aucune donnée personnelle dans les logs.

---

## 14. Questions ouvertes

1. Distribution : DMG hors App Store ou Mac App Store ?
2. macOS uniquement, ou Windows/Linux à moyen terme ?
3. La fidélité PDF avec WeasyPrint est-elle un impératif commercial ?
4. Quelle version minimale de macOS supporter ?
5. Combien de fournisseurs d'IA supporter en v1 ?
6. Faut-il synchroniser les CV via iCloud ?
7. Garde-t-on la PWA et la CLI comme produits séparés ?
8. Quel budget et quelle échéance pour la v1 ?
9. Qui maintient Rust si l'équipe est uniquement JS ?
10. Faut-il une télémétrie, et sous quelle forme ?

---

## 15. Premier spike recommandé

Objectif : valider en 2–3 jours les deux risques majeurs.

### Jour 1 — Coquille

- [ ] Installer Rust et Xcode Command Line Tools.
- [ ] Ajouter `@tauri-apps/cli` et `src-tauri`.
- [ ] Charger `app/dist` dans une fenêtre Tauri.
- [ ] Vérifier que l'éditeur, Pinia et les thèmes fonctionnent.

### Jour 2 — PDF

- [ ] Charger un CV d'exemple dans une WKWebView.
- [ ] Générer un PDF avec `NSPrintOperation`.
- [ ] Générer un PDF avec `createPDF`.
- [ ] Comparer avec WeasyPrint : pagination, marges, polices, ordre de lecture.
- [ ] Exécuter les tests ATS.

### Jour 3 — Décision

- [ ] Si le PDF natif est acceptable : poursuivre Tauri sans Python.
- [ ] Sinon : chiffrer le sidecar WeasyPrint ou basculer sur Electron.
- [ ] Signer et notariser une build minimale pour valider la chaîne.
- [ ] Documenter la décision dans ce dossier.

### Critère d'arrêt

Si le PDF natif ne passe pas les tests ATS, ne pas continuer la migration Tauri « PDF natif » sans décision explicite sur le sidecar.

---

## 16. Annexes

### 16.1 Correspondance des fichiers

| Aujourd'hui | Cible |
|---|---|
| `app/src/api/client.ts` | `app/src/platform/transport.ts` + implémentations |
| `app/src/stores/resume.ts` | `storage.ts` + store inchangé |
| `app/src/lib/download.ts` | `files.ts` |
| `server/index.js` | commandes Tauri ou sidecar transitoire |
| `server/ai/` | commandes Rust + Keychain, ou sidecar |
| `src/render.js` | module partagé, assets inlinés |
| `src/weasyprint.js` | CLI uniquement |
| `styles/cv.css` | partagé web/natif |
| `.github/workflows/release.yml` | ajout build macOS, signature, notarisation |
| `.releaserc.json` | synchronisation des versions Tauri |

### 16.2 Arborescence cible indicative

```text
resume-generator/
  app/                    # SPA Vue partagée
    src/platform/         # transport, stockage, fichiers
  src/                    # cœur JS partagé avec la CLI
  server/                 # API web et CLI
  src-tauri/              # coquille et commandes natives
    src/
    tauri.conf.json
    Cargo.toml
  scripts/
  .github/workflows/
```

Une extraction vers `packages/core` est possible plus tard, mais ne doit pas bloquer la v1.

### 16.3 Prérequis de développement

```bash
xcode-select --install
rustup toolchain install stable
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm install
npm install --prefix app
npm run app:build
```

### 16.4 Commandes utiles

```bash
# Développement Tauri (ou npm run tauri dev si le script existe)
npx tauri dev

# Build universel
npx tauri build --target universal-apple-darwin

# Vérification de signature
codesign --verify --deep --strict --verbose=2 "resume-generator.app"
spctl -a -vv "resume-generator.app"

# Notarisation
xcrun notarytool submit "resume-generator.dmg" \
  --apple-id "$APPLE_ID" \
  --team-id "$APPLE_TEAM_ID" \
  --password "$APPLE_APP_PASSWORD" \
  --wait
xcrun stapler staple "resume-generator.dmg"
```

### 16.5 Références

- Tauri 2 — documentation : <https://v2.tauri.app/>
- Tauri 2 — signature et notarisation macOS : <https://v2.tauri.app/distribute/sign/macos/>
- Tauri 2 — updater : <https://v2.tauri.app/plugin/updater/>
- Apple — notarisation : <https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution>
- Apple — `WKWebView.createPDF` : <https://developer.apple.com/documentation/webkit/wkwebview/createpdf(configuration:completionhandler:)>
- Apple — `NSPrintOperation` : <https://developer.apple.com/documentation/appkit/nsprintoperation>
- Electron — `webContents.printToPDF` : <https://www.electronjs.org/docs/latest/api/web-contents#contentsprinttopdfoptions>
- WeasyPrint — documentation : <https://doc.courtbouillon.org/weasyprint/stable/>
- semantic-release — documentation : <https://semantic-release.gitbook.io/semantic-release/>

---

## 17. Décisions et prochaines étapes

Décisions actées : voir §0. Spike PDF : [`spike-pdf-chromium.md`](./spike-pdf-chromium.md).

### Prochaines étapes proposées (dans l’ordre)

1. **VPS** : documenter / automatiser `app:build` + `server/index.js` derrière un domaine (HTTPS), sans changer le stockage.
2. **Couche `app/src/platform/`** : transport HTTP vs futur IPC Electron, sans casser le web.
3. **Coquille Electron macOS** : fenêtre + serveur local + `printToPDF` + DMG non signé.
4. **Signature / notarisation** + updater.
5. **Optionnel** : piste Tauri une fois Electron en production.

Ne pas démarrer 3–5 sans valider 1–2 et les attentes UX desktop (menus, fichiers, quitter le serveur proprement).
