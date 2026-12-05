# Self-host with Docker

Multi-stage image: Vue SPA build, then Node + Playwright Chromium for PDF export.

## Build and run

```bash
docker build -t resume-generator .
docker run --rm -p 8787:8787 resume-generator
curl -s http://127.0.0.1:8787/api/health
```

Works with any Docker host (Compose, Coolify, etc.).

## Environment

| Variable | Default (image) | Role |
|---|---|---|
| `PORT` | `8787` | HTTP port |
| `HOST` | `0.0.0.0` | Listen address (required behind a reverse proxy) |
| `NODE_ENV` | `production` | Production mode (does not change bind by itself) |
| `PDF_MAX_CONCURRENT` | `2` | Max parallel PDF jobs |

Without `HOST`, the server defaults to `127.0.0.1` (local / desktop). Optional AI keys: see `.env.example`.

## Health

`GET /api/health` — JSON with `ok`, `version`, `uptime`, `node`, and PDF slot info.

## Optional CD

`.github/workflows/cd-coolify.yml` on tag `v*` / `workflow_dispatch`:

1. Calls `COOLIFY_WEBHOOK_URL` (repo secret) with GET to force a rebuild on your Docker host. Missing secret → skip.
2. Optionally builds/pushes GHCR if repository variable `PUBLISH_GHCR=true` (off by default).

Point your host’s deploy webhook at that secret; native auto-deploy on `main` is enough without the workflow.
