# Déploiement Coolify (Docker)

Image multi-stage (`Dockerfile`) : SPA Vue construite + API Node avec Chromium Playwright pour le PDF.

## Variables d’environnement

| Variable | Défaut image | Rôle |
|---|---|---|
| `PORT` | `8787` | Port HTTP interne (Coolify mappe vers 443/80) |
| `HOST` | `0.0.0.0` | Bind toutes les interfaces (requis derrière le proxy) |
| `NODE_ENV` | `production` | Active le bind `0.0.0.0` si `HOST` est omis |
| `PDF_MAX_CONCURRENT` | `2` | Slots PDF simultanés (503 si saturé) |

Les clés IA (`AI_*`, `*_API_KEY`) restent optionnelles ; voir `.env.example`. Sur une instance publique multi-visiteurs, ne pas partager une clé opérateur sans quotas (chantier IA séparé).

## Healthcheck

- Chemin : **`GET /api/health`**
- Réponse JSON : `ok`, `version`, `uptime`, `node`, `pdf.active` / `pdf.limit`
- Coolify : health path `/api/health`, port = `PORT` (8787)

## Build local

```bash
docker build -t resume-generator:local .
docker run --rm -p 8787:8787 resume-generator:local
curl -s http://127.0.0.1:8787/api/health
```

## Coolify (checklist)

1. Nouvelle ressource **Dockerfile** (contexte = racine du dépôt).
2. Port exposé : `8787` (ou la valeur de `PORT`).
3. Healthcheck HTTP : `/api/health`.
4. Définir `HOST=0.0.0.0` et `NODE_ENV=production` (déjà dans l’image).
5. RAM recommandée ≥ 1–2 Go (Chromium au export PDF).
6. Domaine + TLS gérés par Coolify (SPA + API same-origin).

Le push d’image GHCR et le webhook de redeploy sont documentés avec le workflow CD (release / tag).
