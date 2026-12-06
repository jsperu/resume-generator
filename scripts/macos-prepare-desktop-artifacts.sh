#!/usr/bin/env bash
# Post-traitement des artefacts Tauri macOS (DMG + .app).
# - Secrets Apple absents : codesign ad-hoc (--sign -) puis DMG + zip.
# - Secrets Apple présents : ne pas reconstruire le DMG (préserve notarisation /
#   stapling Tauri) — copie seulement les bundles existants + helper guide.
# - Toujours inclure « Comment ouvrir Fil.app » (guide graphique logo Fil).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BUNDLE_MACOS="src-tauri/target/release/bundle/macos"
BUNDLE_DMG="src-tauri/target/release/bundle/dmg"
OUT="dist-desktop"

mkdir -p "$OUT"
shopt -s nullglob

apps=("$BUNDLE_MACOS"/*.app)
if [[ ${#apps[@]} -eq 0 ]]; then
  echo "Aucun .app sous $BUNDLE_MACOS" >&2
  find src-tauri/target/release/bundle -maxdepth 3 -print >&2 || true
  exit 1
fi

APP="${apps[0]}"
APP_NAME="$(basename "$APP" .app)"
echo "App: $APP"

SIGNED_WITH_APPLE=0
if [[ -n "${APPLE_CERTIFICATE:-}" && -n "${APPLE_SIGNING_IDENTITY:-}" ]]; then
  SIGNED_WITH_APPLE=1
  echo "Signature Apple détectée (identité: $APPLE_SIGNING_IDENTITY) — skip ad-hoc / skip rebuild DMG."
else
  echo "Pas de secrets Apple → codesign ad-hoc (deep)."
  codesign --force --deep --sign - "$APP"
  codesign --verify --verbose=2 "$APP" || true
fi

ZIP_OUT="$OUT/${APP_NAME}.app.zip"
rm -f "$ZIP_OUT"
ditto -c -k --keepParent "$APP" "$ZIP_OUT"

chmod +x scripts/macos-build-gatekeeper-helper.sh
HELPER_APP="$(scripts/macos-build-gatekeeper-helper.sh "$OUT")"
echo "Helper: $HELPER_APP"

stage_dmg_contents() {
  local stage="$1"
  ditto "$APP" "$stage/$APP_NAME.app"
  ditto "$HELPER_APP" "$stage/$(basename "$HELPER_APP")"
  # Raccourci Applications (UX DMG classique).
  ln -sf /Applications "$stage/Applications" 2>/dev/null || true
}

if [[ "$SIGNED_WITH_APPLE" -eq 1 ]]; then
  copied=0
  for dmg in "$BUNDLE_DMG"/*.dmg; do
    cp -v "$dmg" "$OUT/$(basename "$dmg")"
    copied=1
  done
  # Toujours exposer le helper à côté (zip + copie standalone).
  if [[ "$copied" -eq 0 ]]; then
    echo "Aucun DMG Tauri trouvé — fallback hdiutil avec helper." >&2
    STAGE="$(mktemp -d)"
    trap 'rm -rf "$STAGE"' EXIT
    stage_dmg_contents "$STAGE"
    hdiutil create -volname "$APP_NAME" -srcfolder "$STAGE" -ov -format UDZO \
      "$OUT/${APP_NAME}.dmg"
  else
    echo "DMG Apple conservé ; helper aussi dans $OUT (à ouvrir à part si besoin)."
  fi
else
  STAGE="$(mktemp -d)"
  trap 'rm -rf "$STAGE"' EXIT
  stage_dmg_contents "$STAGE"
  DMG_OUT="$OUT/${APP_NAME}.dmg"
  rm -f "$DMG_OUT"
  hdiutil create \
    -volname "$APP_NAME" \
    -srcfolder "$STAGE" \
    -ov \
    -format UDZO \
    "$DMG_OUT"

  for dmg in "$BUNDLE_DMG"/*.dmg; do
    base="$(basename "$dmg")"
    if [[ "$base" != "$(basename "$DMG_OUT")" ]]; then
      cp -v "$dmg" "$OUT/$base" || true
    fi
  done
fi

{
  echo "signed_with_apple=$SIGNED_WITH_APPLE"
  echo "helper=Comment ouvrir Fil.app (guide graphique logo Fil)"
  if [[ "$SIGNED_WITH_APPLE" -eq 1 ]]; then
    echo "gatekeeper=notarized_or_developer_id (si APPLE_* complets au build Tauri)"
  else
    echo "gatekeeper=ad-hoc — ouvrir « Comment ouvrir Fil » sur le DMG, ou clic droit → Ouvrir"
  fi
} | tee "$OUT/BUILD_NOTES.txt"

ls -lah "$OUT"
