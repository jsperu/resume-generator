# Multi-stage : build Vue SPA, puis runtime Node + Chromium Playwright (PDF).
# Aligné sur playwright@1.64.1 (package.json).

FROM node:22-bookworm AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY app/package.json app/package-lock.json ./app/
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm ci && npm ci --prefix app

COPY . .
RUN npm run app:build

FROM mcr.microsoft.com/playwright:v1.64.1-jammy AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    AI_MODE=operator \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /app/app/dist ./app/dist
COPY server ./server
COPY src ./src
COPY i18n ./i18n
COPY styles ./styles
COPY templates ./templates
COPY fonts ./fonts
COPY examples ./examples

RUN chown -R pwuser:pwuser /app
USER pwuser

EXPOSE 8787

# Health: GET /api/health
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
