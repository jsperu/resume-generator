#!/usr/bin/env bash
# Construit « Comment ouvrir Fil.app » : lanceur graphique (logo Fil + guide HTML).
# À appeler depuis la racine du dépôt. Sortie : chemin du .app (stdout dernière ligne).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/packaging/macos/comment-ouvrir-fil"
OUT_DIR="${1:-$ROOT/dist-desktop}"
APP_NAME="Comment ouvrir Fil"
APP="$OUT_DIR/${APP_NAME}.app"

mkdir -p "$OUT_DIR"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

# Icône Fil (même jeu que le .app principal).
if [[ -f "$ROOT/src-tauri/icons/icon.icns" ]]; then
  cp "$ROOT/src-tauri/icons/icon.icns" "$APP/Contents/Resources/AppIcon.icns"
fi

# Guide graphique + assets marque.
cp "$SRC/guide.html" "$APP/Contents/Resources/guide.html"
cp "$SRC/lockup.svg" "$APP/Contents/Resources/lockup.svg"
cp "$SRC/symbol.svg" "$APP/Contents/Resources/symbol.svg"
cp "$SRC/fil-icon-128.png" "$APP/Contents/Resources/fil-icon-128.png"

cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>fr</string>
  <key>CFBundleDisplayName</key>
  <string>Comment ouvrir Fil</string>
  <key>CFBundleExecutable</key>
  <string>launcher</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>com.jsperu.resume-generator.ouvrir-fil</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>Comment ouvrir Fil</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

cat > "$APP/Contents/MacOS/launcher" <<'LAUNCH'
#!/bin/bash
set -euo pipefail
RES="$(cd "$(dirname "$0")/../Resources" && pwd)"
GUIDE="$RES/guide.html"
# Ouvre le guide graphique dans le navigateur / Preview HTML par défaut.
open "$GUIDE"
LAUNCH
chmod +x "$APP/Contents/MacOS/launcher"

# Signature ad-hoc si codesign est dispo (runners macOS).
if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "$APP" 2>/dev/null || true
fi

echo "$APP"
