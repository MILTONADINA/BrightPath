#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# BrightPath — Android Release Keystore Generator
# ─────────────────────────────────────────────────────────────
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ANDROID_DIR="apps/flutter/android"
# The :app Gradle module resolves storeFile relative to android/app; generating
# it in android/ creates valid-looking key.properties that release builds cannot use.
KEYSTORE_DIR="$ANDROID_DIR/app"
KEYSTORE_FILE="$KEYSTORE_DIR/brightpath-release.jks"
KEY_PROPS_FILE="$ANDROID_DIR/key.properties"
KEY_ALIAS="brightpath"

echo ""
echo "═══════════════════════════════════════════════════"
echo "  BrightPath Android Keystore Generator"
echo "═══════════════════════════════════════════════════"
echo ""

# Check prerequisites
if ! command -v keytool &>/dev/null; then
  echo -e "${RED}ERROR: keytool not found. Install JDK 17+.${NC}"
  exit 1
fi

# Check if keystore already exists
if [ -f "$KEYSTORE_FILE" ]; then
  echo -e "${YELLOW}WARNING: Keystore already exists at $KEYSTORE_FILE${NC}"
  echo "Delete it manually if you want to regenerate."
  exit 1
fi

# Prompt for passwords
echo -n "Enter keystore password (min 6 chars): "
read -s STORE_PASSWORD
echo ""
echo -n "Confirm keystore password: "
read -s STORE_PASSWORD_CONFIRM
echo ""

if [ "$STORE_PASSWORD" != "$STORE_PASSWORD_CONFIRM" ]; then
  echo -e "${RED}ERROR: Passwords do not match.${NC}"
  exit 1
fi

if [ ${#STORE_PASSWORD} -lt 6 ]; then
  echo -e "${RED}ERROR: Password must be at least 6 characters.${NC}"
  exit 1
fi

echo ""
echo "Generating 4096-bit RSA keystore (validity: 10000 days)..."
echo ""

keytool -genkey -v \
  -keystore "$KEYSTORE_FILE" \
  -alias "$KEY_ALIAS" \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000 \
  -storepass "$STORE_PASSWORD" \
  -keypass "$STORE_PASSWORD" \
  -dname "CN=BrightPath, OU=Mobile, O=BrightPath School, L=Nairobi, S=Nairobi, C=KE"

echo ""
echo -e "${GREEN}Keystore generated: $KEYSTORE_FILE${NC}"

# Create key.properties
cat > "$KEY_PROPS_FILE" << EOF
storeFile=brightpath-release.jks
storePassword=$STORE_PASSWORD
keyAlias=$KEY_ALIAS
keyPassword=$STORE_PASSWORD
EOF

echo -e "${GREEN}key.properties created: $KEY_PROPS_FILE${NC}"
echo ""

echo -e "${RED}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${RED}║  WARNING: If you lose this keystore file, you CANNOT       ║${NC}"
echo -e "${RED}║  update your app on the Play Store EVER.                   ║${NC}"
echo -e "${RED}║  Back it up in AT LEAST 2 locations NOW.                   ║${NC}"
echo -e "${RED}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo "NEXT STEPS:"
echo "  1. Copy $KEYSTORE_FILE to a secure backup location"
echo "     (Google Drive, USB drive, password manager)"
echo "  2. Store the password in a password manager"
echo "  3. For GitHub Actions CI, encode the keystore as base64:"
echo "     base64 -w0 $KEYSTORE_FILE | pbcopy  (macOS)"
echo "     base64 -w0 $KEYSTORE_FILE > keystore.b64  (Linux)"
echo "     Then add as GitHub secret: KEYSTORE_BASE64"
echo "  4. Verify keystore and key.properties are in .gitignore"
echo ""
echo -e "${GREEN}Done. Ready to build release APK/AAB.${NC}"
