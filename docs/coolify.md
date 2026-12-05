# Déploiement sur le Coolify du VPS

Objectif : déployer **cette** app sur le Coolify déjà en place (comme les autres sites du VPS) — build du `Dockerfile` sur la machine, pas une distribution d’images pour le monde.

## Chemin recommandé : app Git + Dockerfile

1. Dans Coolify : nouvelle ressource **Application** → source **Git** (ce dépôt) → build **Dockerfile** (contexte = racine).
2. Branche / auto-deploy : `main` (ou tags de release, selon votre habitude pour les autres apps).
3. Port exposé : `8787` (ou `PORT`).
4. Healthcheck HTTP : **`/api/health`**.
5. Env : `HOST=0.0.0.0`, `NODE_ENV=production` (déjà les défauts du `Dockerfile`).
6. RAM ≥ 1–2 Go (Chromium pour l’export PDF).
7. Domaine + TLS comme pour vos autres sites (SPA + API same-origin).

Coolify clone le dépôt, build l’image **sur le VPS**, puis redéploie. Pas besoin de registry externe pour ce flux.

### Redeploy (webhook ou auto-deploy)

- **Auto-deploy** Coolify sur push `main` / tag : activez-le comme pour vos autres apps.
- **Webhook** (optionnel) : Application → Webhooks → URL de déploiement forcé. Un workflow GitHub peut l’appeler après un tag `v*` (voir plus bas / PR CD) si le secret `COOLIFY_WEBHOOK_URL` est défini.

## Variables d’environnement

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `8787` | Port HTTP interne (Coolify mappe vers 443/80) |
| `HOST` | `0.0.0.0` (Dockerfile) | Bind toutes les interfaces (requis derrière le proxy). Sans `HOST`, le serveur reste en `127.0.0.1` (desktop/local). |
| `NODE_ENV` | `production` | Mode prod (cache CSS, etc.) — **ne change pas** le bind ; c’est `HOST` qui le fait |
| `PDF_MAX_CONCURRENT` | `2` | Slots PDF simultanés (503 si saturé) |

Les clés IA (`AI_*`, `*_API_KEY`) restent optionnelles ; voir `.env.example`. Sur une instance publique multi-visiteurs, ne pas partager une clé opérateur sans quotas (chantier IA séparé).

## Healthcheck

- Chemin : **`GET /api/health`**
- Réponse JSON : `ok`, `version`, `uptime`, `node`, `pdf.active` / `pdf.limit`

## Smoke local (optionnel)

```bash
docker build -t resume-generator:local .
docker run --rm -p 8787:8787 resume-generator:local
curl -s http://127.0.0.1:8787/api/health
```

## GHCR (optionnel, interne)

Un push d’image vers GHCR n’est **pas** requis pour déployer sur votre Coolify. Il peut servir de cache / artefact interne ; le déploiement cible reste le build Git sur le VPS. Détails du workflow optionnel dans la PR CD (webhook + GHCR derrière un flag).
