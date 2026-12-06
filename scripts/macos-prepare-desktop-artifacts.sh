#!/usr/bin/env bash
# Post-traitement des artefacts Tauri macOS (DMG + .app).
# - Secrets Apple absents : codesign ad-hoc (--sign -) puis DMG + zip.
# - Secrets Apple présents : ne pas reconstruire le DMG (préserve notarisation /
#   stapling Tauri) — copie seulement les bundles existants.
set -euo pipefail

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

if [[ "$SIGNED_WITH_APPLE" -eq 1 ]]; then
  # Conserver les DMG produits/notarisé par Tauri.
  copied=0
  for dmg in "$BUNDLE_DMG"/*.dmg; do
    cp -v "$dmg" "$OUT/$(basename "$dmg")"
    copied=1
  done
  if [[ "$copied" -eq 0 ]]; then
    echo "Aucun DMG Tauri trouvé sous $BUNDLE_DMG — fallback hdiutil (non notarié)." >&2
    STAGE="$(mktemp -d)"
    trap 'rm -rf "$STAGE"' EXIT
    ditto "$APP" "$STAGE/$APP_NAME.app"
    hdiutil create -volname "$APP_NAME" -srcfolder "$STAGE" -ov -format UDZO \
      "$OUT/${APP_NAME}.dmg"
  fi
else
  # Recréer un DMG depuis le .app ad-hoc (évite un bundle trop vieux / non signé).
  STAGE="$(mktemp -d)"
  trap 'rm -rf "$STAGE"' EXIT
  ditto "$APP" "$STAGE/$APP_NAME.app"
  DMG_OUT="$OUT/${APP_NAME}.dmg"
  rm -f "$DMG_OUT"
  hdiutil create \
    -volname "$APP_NAME" \
    -srcfolder "$STAGE" \
    -ov \
    -format UDZO \
    "$DMG_OUT"

  # Copier aussi les DMG Tauri d’origine sous un autre nom si présent.
  for dmg in "$BUNDLE_DMG"/*.dmg; do
    base="$(basename "$dmg")"
    if [[ "$base" != "$(basename "$DMG_OUT")" ]]; then
      cp -v "$dmg" "$OUT/$base" || true
    fi
  done
fi

{
  echo "signed_with_apple=$SIGNED_WITH_APPLE"
  if [[ "$SIGNED_WITH_APPLE" -eq 1 ]]; then
    echo "gatekeeper=notarized_or_developer_id (si APPLE_* complets au build Tauri)"
  else
    echo "gatekeeper=ad-hoc — utilisateurs : Finder, clic droit sur Fil → Ouvrir (pas de Terminal)"
  fi
} | tee "$OUT/BUILD_NOTES.txt"

ls -lah "$OUT"
