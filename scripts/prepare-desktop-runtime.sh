#!/usr/bin/env bash
# Prépare src-tauri/resources/runtime/ : Node officiel + serveur Fil + Chromium Playwright.
# Appelé par `npm run desktop:prepare` (beforeBuildCommand Tauri) et le workflow desktop-macos.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUNTIME="$ROOT/src-tauri/resources/runtime"
NODE_VERSION="${FIL_BUNDLE_NODE_VERSION:-22.12.0}"
PLAYWRIGHT_VERSION="${FIL_BUNDLE_PLAYWRIGHT_VERSION:-1.64.1}"

uname_s="$(uname -s)"
uname_m="$(uname -m)"

if [[ "$uname_s" != "Darwin" ]]; then
  echo "prepare-desktop-runtime: ce script cible macOS (Darwin). Host=$uname_s — skip téléchargement Node, structure minimale pour CI non-macOS." >&2
  # Sur Linux (agents cloud) on peut encore assembler le payload serveur pour valider le script.
  SKIP_NODE=1
else
  SKIP_NODE=0
fi

case "$uname_m" in
  arm64|aarch64) NODE_ARCH="arm64" ;;
  x86_64|amd64) NODE_ARCH="x64" ;;
  *)
    echo "Architecture non supportée pour le bundle Node: $uname_m" >&2
    exit 1
    ;;
esac

NODE_DIST="node-v${NODE_VERSION}-darwin-${NODE_ARCH}"
NODE_URL="https://nodejs.org/dist/v${NODE_VERSION}/${NODE_DIST}.tar.gz"

echo "==> Nettoyage $RUNTIME"
rm -rf "$RUNTIME"
mkdir -p "$RUNTIME/bin" "$RUNTIME/scripts"

echo "==> Copie du runtime serveur"
cp -R "$ROOT/server" "$RUNTIME/server"
cp -R "$ROOT/src" "$RUNTIME/src"
cp -R "$ROOT/templates" "$RUNTIME/templates"
cp -R "$ROOT/fonts" "$RUNTIME/fonts"
cp -R "$ROOT/styles" "$RUNTIME/styles"
cp -R "$ROOT/i18n" "$RUNTIME/i18n"
cp -R "$ROOT/examples" "$RUNTIME/examples"
cp "$ROOT/scripts/desktop-sidecar.js" "$RUNTIME/scripts/desktop-sidecar.js"
# package.json minimal : Playwright seulement (pas Tauri / semantic-release).
# version alignée sur le monorepo pour /api/health.
ROOT_VERSION="$(node -p "require('$ROOT/package.json').version")"
cat >"$RUNTIME/package.json" <<JSON
{
  "name": "fil-desktop-runtime",
  "version": "${ROOT_VERSION}",
  "private": true,
  "dependencies": {
    "playwright": "${PLAYWRIGHT_VERSION}"
  }
}
JSON
# LICENSE utile pour conformité dans le bundle
if [[ -f "$ROOT/LICENSE" ]]; then
  cp "$ROOT/LICENSE" "$RUNTIME/LICENSE"
fi

if [[ ! -f "$ROOT/app/dist/index.html" ]]; then
  echo "app/dist manquant — lancez npm run app:build avant prepare-desktop-runtime." >&2
  exit 1
fi
mkdir -p "$RUNTIME/app"
cp -R "$ROOT/app/dist" "$RUNTIME/app/dist"

# Retirer les tests du payload (poids + surface)
find "$RUNTIME/server" "$RUNTIME/src" -type f \( -name '*.test.js' -o -name '*.test.ts' \) -delete

if [[ "$SKIP_NODE" -eq 0 ]]; then
  echo "==> Téléchargement Node $NODE_VERSION ($NODE_ARCH)"
  STAGE="$(mktemp -d)"
  trap 'rm -rf "$STAGE"' EXIT
  curl -fsSL "$NODE_URL" -o "$STAGE/node.tar.gz"
  tar -xzf "$STAGE/node.tar.gz" -C "$STAGE"
  cp "$STAGE/$NODE_DIST/bin/node" "$RUNTIME/bin/node"
  chmod +x "$RUNTIME/bin/node"
  # librairies optionnelles (npm non requis à l’exécution)
  if [[ -d "$STAGE/$NODE_DIST/lib" ]]; then
    mkdir -p "$RUNTIME/lib"
    # rien d’obligatoire pour lancer node seul
  fi
  "$RUNTIME/bin/node" -v
else
  echo "==> SKIP Node darwin (host non-macOS)"
  # Stub pour que la validation de structure locale reste possible
  printf '%s\n' '#!/bin/sh' 'echo "stub-node: build on macOS CI"' 'exit 1' >"$RUNTIME/bin/node"
  chmod +x "$RUNTIME/bin/node"
fi

echo "==> npm install playwright@${PLAYWRIGHT_VERSION} dans le runtime"
(
  cd "$RUNTIME"
  export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
  export PLAYWRIGHT_BROWSERS_PATH="$RUNTIME/ms-playwright"
  npm install --omit=dev --no-audit --no-fund
  mkdir -p "$RUNTIME/ms-playwright"
  if [[ "$SKIP_NODE" -eq 0 ]]; then
    # Utiliser le Node/npm du runner ; le binaire embarqué sert au runtime Fil.
    unset PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD
    npx --no-install playwright install chromium
  else
    echo "SKIP playwright browser download (non-Darwin)"
  fi
)

# Marqueur lu par Rust
cat >"$RUNTIME/fil-runtime.json" <<EOF
{
  "bundled": true,
  "nodeVersion": "${NODE_VERSION}",
  "nodeArch": "${NODE_ARCH}",
  "playwright": "${PLAYWRIGHT_VERSION}",
  "preparedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
EOF

echo "==> Runtime prêt :"
du -sh "$RUNTIME" "$RUNTIME/bin/node" "$RUNTIME/node_modules" "$RUNTIME/ms-playwright" 2>/dev/null || true
test -f "$RUNTIME/scripts/desktop-sidecar.js"
test -f "$RUNTIME/server/index.js"
test -f "$RUNTIME/app/dist/index.html"
test -d "$RUNTIME/node_modules"
echo "OK"
