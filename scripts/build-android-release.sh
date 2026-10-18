#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# BrightPath — Android Release Builder
# Builds AAB (for Play Store) and split APKs (for direct testing)
# ─────────────────────────────────────────────────────────────
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

FLUTTER_DIR="apps/flutter"
KEY_PROPS="$FLUTTER_DIR/android/key.properties"
AAB_OUTPUT="$FLUTTER_DIR/build/app/outputs/bundle/release/app-release.aab"
APK_OUTPUT_DIR="$FLUTTER_DIR/build/app/outputs/flutter-apk"

# ── Parse arguments ─────────────────────────────────────────
BUILD_TYPE="all"  # all | aab | apk
SKIP_CLEAN=false

usage() {
  echo "Usage: $0 [--aab | --apk | --all] [--skip-clean]"
  echo ""
  echo "  --aab         Build only the AAB (for Play Store upload)"
  echo "  --apk         Build only split APKs (for device testing)"
  echo "  --all         Build both AAB and APKs (default)"
  echo "  --skip-clean  Skip flutter clean step"
  exit 1
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --aab) BUILD_TYPE="aab"; shift ;;
    --apk) BUILD_TYPE="apk"; shift ;;
    --all) BUILD_TYPE="all"; shift ;;
    --skip-clean) SKIP_CLEAN=true; shift ;;
    -h|--help) usage ;;
    *) echo "Unknown option: $1"; usage ;;
  esac
done

echo ""
echo "═══════════════════════════════════════════════════"
echo "  BrightPath Android Release Builder"
echo "═══════════════════════════════════════════════════"
echo ""

# ── Check prerequisites ─────────────────────────────────────
if ! command -v flutter &>/dev/null; then
  echo -e "${RED}ERROR: flutter not found on PATH.${NC}"
  exit 1
fi

if [ ! -f "$KEY_PROPS" ]; then
  echo -e "${RED}ERROR: $KEY_PROPS not found.${NC}"
  echo "Run scripts/generate-android-keystore.sh first."
  exit 1
fi

# ── Check environment variables ──────────────────────────────
DART_DEFINES=""

if [ -z "${SENTRY_DSN:-}" ]; then
  echo -e "${YELLOW}WARNING: SENTRY_DSN not set. Sentry error reporting will be disabled.${NC}"
else
  DART_DEFINES="$DART_DEFINES --dart-define=SENTRY_DSN=$SENTRY_DSN"
fi

if [ -z "${SUPABASE_URL:-}" ]; then
  echo -e "${RED}ERROR: SUPABASE_URL not set. Export it before running this script.${NC}"
  echo "  export SUPABASE_URL=https://xxxxx.supabase.co"
  exit 1
fi
DART_DEFINES="$DART_DEFINES --dart-define=SUPABASE_URL=$SUPABASE_URL"

if [ -z "${SUPABASE_ANON_KEY:-}" ]; then
  echo -e "${RED}ERROR: SUPABASE_ANON_KEY not set. Export it before running this script.${NC}"
  echo "  export SUPABASE_ANON_KEY=eyJ..."
  exit 1
fi
DART_DEFINES="$DART_DEFINES --dart-define=SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY"

# ── Print build info ────────────────────────────────────────
VERSION=$(grep '^version:' "$FLUTTER_DIR/pubspec.yaml" | awk '{print $2}')
echo -e "${CYAN}App version:${NC}  $VERSION"
echo -e "${CYAN}Build type:${NC}   $BUILD_TYPE"
echo -e "${CYAN}Flutter:${NC}      $(flutter --version | head -1)"
echo ""

# ── Clean ────────────────────────────────────────────────────
if [ "$SKIP_CLEAN" = false ]; then
  echo -e "${CYAN}Cleaning previous build artifacts...${NC}"
  (cd "$FLUTTER_DIR" && flutter clean)
  echo ""
fi

# ── Get dependencies ─────────────────────────────────────────
echo -e "${CYAN}Getting dependencies...${NC}"
(cd "$FLUTTER_DIR" && flutter pub get)
echo ""

# Generated Drift/Freezed/Riverpod parts are intentionally not tracked. A
# release build must derive them from this exact source tree and fail closed if
# generation fails; a warm developer checkout is not release evidence.
echo -e "${CYAN}Generating Dart source parts...${NC}"
(cd "$FLUTTER_DIR" && dart run build_runner build)
echo ""

# ── Build AAB ────────────────────────────────────────────────
if [ "$BUILD_TYPE" = "aab" ] || [ "$BUILD_TYPE" = "all" ]; then
  echo -e "${CYAN}Building release AAB (for Play Store)...${NC}"
  (cd "$FLUTTER_DIR" && flutter build appbundle --release $DART_DEFINES)
  echo ""

  if [ -f "$AAB_OUTPUT" ]; then
    AAB_SIZE=$(ls -lh "$AAB_OUTPUT" | awk '{print $5}')
    echo -e "${GREEN}AAB built successfully: $AAB_OUTPUT ($AAB_SIZE)${NC}"
  else
    echo -e "${RED}ERROR: AAB not found at expected location.${NC}"
    exit 1
  fi
  echo ""
fi

# ── Build split APKs ────────────────────────────────────────
if [ "$BUILD_TYPE" = "apk" ] || [ "$BUILD_TYPE" = "all" ]; then
  echo -e "${CYAN}Building release APKs (split per ABI)...${NC}"
  (cd "$FLUTTER_DIR" && flutter build apk --release --split-per-abi $DART_DEFINES)
  echo ""

  echo -e "${GREEN}APKs built:${NC}"
  for apk in "$APK_OUTPUT_DIR"/app-*-release.apk; do
    if [ -f "$apk" ]; then
      APK_SIZE=$(ls -lh "$apk" | awk '{print $5}')
      echo "  $(basename "$apk") ($APK_SIZE)"
    fi
  done
  echo ""
fi

# ── Summary ──────────────────────────────────────────────────
echo "═══════════════════════════════════════════════════"
echo -e "${GREEN}  Build complete!${NC}"
echo "═══════════════════════════════════════════════════"
echo ""

if [ "$BUILD_TYPE" = "aab" ] || [ "$BUILD_TYPE" = "all" ]; then
  echo "Play Store upload:"
  echo "  1. Go to https://play.google.com/console"
  echo "  2. Select BrightPath > Testing > Internal testing"
  echo "  3. Create new release > Upload $AAB_OUTPUT"
  echo ""
fi

if [ "$BUILD_TYPE" = "apk" ] || [ "$BUILD_TYPE" = "all" ]; then
  echo "Device testing:"
  echo "  adb install $APK_OUTPUT_DIR/app-arm64-v8a-release.apk"
  echo ""
fi

echo "See docs/play-store/BUILD_GUIDE.md for full instructions."
echo "See docs/play-store/TEST_CHECKLIST.md before uploading."
echo ""
