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
| `AI_MODE` | `off` (image / unset) | AI **disabled** by default. Enable explicitly: `local`, `operator`, or `byok` |
| `AI_RATE_LIMIT_PER_MINUTE` / `AI_RATE_LIMIT_PER_DAY` | mode defaults | Caps on `POST /api/improve` per IP (`X-Forwarded-For`) |

Without `HOST`, the server defaults to `127.0.0.1` (local / desktop). Full AI presets: see `.env.example`.

### AI for public deploy

AI is off by default (`AI_MODE=off` in the image). Opt in explicitly:

```bash
# Default — AI hidden / routes blocked
AI_MODE=off

# Operator key + rate limits
AI_MODE=operator
AI_PROVIDER=groq
AI_API_KEY=…
# AI_RATE_LIMIT_PER_MINUTE=5
# AI_RATE_LIMIT_PER_DAY=40

# Client keys only (never written on shared server disk)
# AI_MODE=byok

# Desktop-style file settings (not for multi-tenant)
# AI_MODE=local
```

In `byok`, never set a shared `AI_API_KEY` on the server: keys stay in the visitor’s browser and are sent per request.

## Health

`GET /api/health` — JSON with `ok`, `version`, `uptime`, `node`, and PDF slot info.

## Optional CD

`.github/workflows/cd-coolify.yml` on tag `v*` / `workflow_dispatch`:

1. Calls `COOLIFY_WEBHOOK_URL` (repo secret) with GET to force a rebuild on your Docker host. Missing secret → skip.
2. Optionally builds/pushes GHCR if repository variable `PUBLISH_GHCR=true` (off by default).

Point your host’s deploy webhook at that secret; native auto-deploy on `main` is enough without the workflow.
