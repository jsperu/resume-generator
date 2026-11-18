# AGENTS.md — règles de travail pour les agents

## Workflow de branche

À chaque nouvelle feature ou nouveau chantier dans ce dépôt :

1. `git checkout main`
2. `git pull`
3. `git checkout -b feat/<sujet-en-kebab-case>`

Jamais de commit direct sur `main`. Un correctif urgent passe par une branche `fix/<sujet>` créée depuis `main` à jour, comme une feature.

## Conventions

- Commits : Conventional Commits, sujet en français, en minuscule (`feat:`, `fix:`, `docs:`…). Préférer le merge en squash (voir README).
- Avant tout push : `npm test` (racine) et `npm test --prefix app` au vert ; `npm run build --prefix app` pour valider le typage Vue.
