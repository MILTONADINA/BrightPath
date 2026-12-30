#!/usr/bin/env bash
# Generate or verify the reviewable Flutter contract slice derived from the
# canonical backend OpenAPI document.
#
# Full dart-dio generation currently emits >2,000 files and rewrites 1,769
# tracked paths. Flutter needs only its phone workflow contracts, so this
# pipeline deliberately filters the canonical spec before invoking the pinned
# generator. The committed output is still 100% generator/build_runner-owned.
set -euo pipefail

cd "$(dirname "$0")/.."

MODE="${1:---check}"
SOURCE_SPEC="${OPENAPI_SPEC:-backend/openapi.json}"
TARGET_DIR="${MOBILE_DART_SDK_DIR:-packages/dart-sdk/mobile}"
GENERATOR_WRAPPER_VERSION="2.30.2"
GENERATOR_VERSION="7.20.0"
DART_VERSION="3.14.0" # Dart bundled with apps/flutter/.fvmrc Flutter 3.50.1.
LOCK_FILE="$TARGET_DIR/pubspec.lock"

if [[ "$MODE" != "--check" && "$MODE" != "--write" ]]; then
  echo "usage: bash scripts/mobile-dart-sdk.sh [--check|--write]" >&2
  exit 2
fi
if [[ "$MODE" == "--write" && "$TARGET_DIR" != "packages/dart-sdk/mobile" ]]; then
  echo "FAIL: --write only permits the repository mobile SDK target" >&2
  exit 2
fi
if [[ ! -f "$SOURCE_SPEC" ]]; then
  echo "FAIL: canonical OpenAPI spec not found: $SOURCE_SPEC" >&2
  exit 1
fi
command -v node >/dev/null || {
  echo "FAIL: node is required to derive the mobile OpenAPI slice" >&2
  exit 1
}
command -v npx >/dev/null || {
  echo "FAIL: npx is required to run OpenAPI Generator" >&2
  exit 1
}
command -v dart >/dev/null || {
  echo "FAIL: dart is required to run build_runner" >&2
  exit 1
}
ACTUAL_DART_VERSION="$(dart --version 2>&1)"
if [[ "$ACTUAL_DART_VERSION" != "Dart SDK version: $DART_VERSION (stable) "* ]]; then
  echo "FAIL: expected Dart $DART_VERSION (Flutter 3.50.1), got $ACTUAL_DART_VERSION" >&2
  exit 1
fi
if [[ ! -s "$LOCK_FILE" ]]; then
  echo "FAIL: committed mobile SDK dependency lock is missing: $LOCK_FILE" >&2
  exit 1
fi
if [[ "$TARGET_DIR" == "packages/dart-sdk/mobile" ]] \
  && ! git ls-files --error-unmatch "$LOCK_FILE" >/dev/null 2>&1; then
  echo "FAIL: mobile SDK dependency lock is not tracked: $LOCK_FILE" >&2
  exit 1
fi

WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/brightpath-mobile-sdk.XXXXXX")"
trap 'node -e '\''require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })'\'' "$WORK_DIR"' EXIT
FILTERED_SPEC="$WORK_DIR/mobile-openapi.json"
GENERATED_DIR="$WORK_DIR/generated"

node scripts/mobile-dart-sdk/extract-mobile-openapi.mjs \
  "$SOURCE_SPEC" "$FILTERED_SPEC"

ACTUAL_GENERATOR_VERSION="$(
  npx --yes "@openapitools/openapi-generator-cli@${GENERATOR_WRAPPER_VERSION}" \
    version 2>/dev/null |
    awk '/^[0-9]+\.[0-9]+\.[0-9]+$/ { version=$0 } END { print version }'
)"
if [[ "$ACTUAL_GENERATOR_VERSION" != "$GENERATOR_VERSION" ]]; then
  echo "FAIL: expected OpenAPI Generator $GENERATOR_VERSION, got ${ACTUAL_GENERATOR_VERSION:-unknown}" >&2
  exit 1
fi

npx --yes "@openapitools/openapi-generator-cli@${GENERATOR_WRAPPER_VERSION}" \
  generate \
  -i "$FILTERED_SPEC" \
  -o "$GENERATED_DIR" \
  -c scripts/mobile-dart-sdk/generator-config.json \
  >/dev/null

cp "$LOCK_FILE" "$GENERATED_DIR/pubspec.lock"

if [[ "$(<"$GENERATED_DIR/.openapi-generator/VERSION")" != "$GENERATOR_VERSION" ]]; then
  echo "FAIL: generated metadata is not pinned to $GENERATOR_VERSION" >&2
  exit 1
fi

(
  cd "$GENERATED_DIR"
  if ! dart pub get --enforce-lockfile >"$WORK_DIR/pub-get.log" 2>&1; then
    cat "$WORK_DIR/pub-get.log" >&2
    exit 1
  fi
  if ! dart run build_runner build \
    --delete-conflicting-outputs >"$WORK_DIR/build-runner.log" 2>&1; then
    cat "$WORK_DIR/build-runner.log" >&2
    exit 1
  fi
  if ! dart format lib >"$WORK_DIR/format.log" 2>&1; then
    cat "$WORK_DIR/format.log" >&2
    exit 1
  fi
  if ! dart analyze >"$WORK_DIR/analyze.log" 2>&1; then
    cat "$WORK_DIR/analyze.log" >&2
    exit 1
  fi
)

if [[ ! -s "$GENERATED_DIR/lib/src/model/create_grade_dto.g.dart" ]]; then
  echo "FAIL: build_runner did not emit the grade DTO serializer" >&2
  exit 1
fi

DIFF_ARGS=(
  -ruN
  --exclude=.dart_tool
  --exclude=build
  --exclude=README.md
)

if [[ "$MODE" == "--write" ]]; then
  mkdir -p "$TARGET_DIR"
  rsync -a --delete \
    --exclude=.dart_tool \
    --exclude=build \
    --exclude=README.md \
    "$GENERATED_DIR/" "$TARGET_DIR/"
  echo "Generated mobile Dart SDK at $TARGET_DIR (OpenAPI Generator $GENERATOR_VERSION + build_runner)"
  exit 0
fi

if [[ ! -d "$TARGET_DIR" ]]; then
  echo "FAIL: generated mobile Dart SDK is missing: $TARGET_DIR" >&2
  echo "Run: bash scripts/mobile-dart-sdk.sh --write" >&2
  exit 1
fi

DIFF_FILE="$WORK_DIR/sdk.diff"
if ! diff "${DIFF_ARGS[@]}" "$TARGET_DIR" "$GENERATED_DIR" >"$DIFF_FILE"; then
  echo "FAIL: $TARGET_DIR is stale or was not generated from $SOURCE_SPEC" >&2
  echo "Run: bash scripts/mobile-dart-sdk.sh --write" >&2
  sed -n '1,200p' "$DIFF_FILE" >&2
  exit 1
fi

echo "PASS: mobile Dart SDK matches $SOURCE_SPEC (OpenAPI Generator $GENERATOR_VERSION + build_runner)"
