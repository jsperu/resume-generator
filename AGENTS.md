# AGENTS.md — règles de travail pour les agents

## Workflow de branche

À chaque nouvelle feature ou nouveau chantier dans ce dépôt :

1. `git checkout main`
2. `git pull`
3. `git checkout -b feat/<sujet-en-kebab-case>`

Jamais de commit direct sur `main`. Un correctif urgent passe par une branche `fix/<sujet>` créée depuis `main` à jour, comme une feature.

## Conventions

- Commits : Conventional Commits, sujet en français, en minuscule (`feat:`, `fix:`, `docs:`…). Préférer le merge en squash : **le titre de la PR** devient le commit analysé par semantic-release (voir ci-dessous et README).
- Avant tout push : `npm test` (racine) et `npm test --prefix app` au vert ; `npm run build --prefix app` pour valider le typage Vue.

## Bumps semantic-release (titre squash)

| Bump | Titre / marqueur | Usage |
|------|------------------|--------|
| **major** | `feat!` / footer `BREAKING CHANGE` | rupture API, variables d’env, schéma ou desktop |
| **minor** | `feat` | nouvelle capacité **visible** uniquement |
| **patch** | `fix` | bugs, build/docker, copy, durcissement non-feature |
| **aucune** | `chore`, `docs`, `ci`, `test` | pas de release (deps inclus en général) ; `fix(deps)` seulement s’il corrige vraiment un bug |

Pendant le chantier, préférer `fix` / `chore`. Regrouper les merges quand c’est possible plutôt qu’un tag par PR.
