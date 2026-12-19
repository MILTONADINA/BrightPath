#!/usr/bin/env bash
# scripts/ci/setup-flutter.sh — put the apps/flutter/.fvmrc-pinned Flutter SDK
# on PATH for the "Local gates (mirror of scripts/ci-local-gates.sh)" job.
#
# Why this script exists (PR #870 blocker): subosito/flutter-action resolves a
# version from the published release manifest, and that manifest has no
# linux-arm64 archive, so on the bp-local Linux ARM64 runners the action failed
# for every version ("Unable to determine Flutter version for channel: stable
# version: 3.50.1 architecture: arm64"). The required-check job may neither
# mask nor skip, so the action could not stay. This script obtains the exact
# tag pinned in apps/flutter/.fvmrc from the official source repository — a
# tagged checkout builds its own toolchain on any architecture — caches it
# under the runner's tool cache, verifies `flutter --version` reports exactly
# the pin, and appends the SDK to $GITHUB_PATH for later steps.
#
# Owner's rule: the pin is the latest stable release, never a downgrade. A
# cache holding a different version therefore fails closed instead of
# silently upgrading or downgrading; the remedy is to remove the cache
# directory. CI runner containers are ephemeral (one job per container), so
# this only bites persistent machines.
#
# Usage: scripts/ci/setup-flutter.sh [path-to-fvmrc]
#   Default pin file: <repo>/apps/flutter/.fvmrc. The argument overrides it
#   for the mutation proof in scripts/ci/setup-flutter.test.mjs.
#
# Environment overrides (used by scripts/ci/setup-flutter.test.mjs):
#   SETUP_FLUTTER_CACHE_ROOT   cache root; defaults to $RUNNER_TOOL_CACHE,
#                              else $HOME/.cache/brightpath-tool-cache
#   SETUP_FLUTTER_SOURCE_URL   source repository; defaults to
#                              https://github.com/flutter/flutter.git
#   SETUP_FLUTTER_DART_PIN_FILE file whose DART_VERSION="x.y.z" line pins the
#                              Dart the SDK must bundle; defaults to
#                              <repo>/scripts/mobile-dart-sdk.sh
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
FVMRC="${1:-$REPO_ROOT/apps/flutter/.fvmrc}"

die() {
  printf 'FAIL: %s\n' "$*" >&2
  exit 1
}

DART_PIN_FILE="${SETUP_FLUTTER_DART_PIN_FILE:-$REPO_ROOT/scripts/mobile-dart-sdk.sh}"

[ -f "$FVMRC" ] || die "pin file is missing: $FVMRC"
# Gate [27] (scripts/mobile-dart-sdk.sh) and the gate preflight compare `dart`
# exactly against this pin; the Dart on PATH is the one this SDK bundles, so
# the SDK must bundle exactly it (the same awk the preflight uses).
[ -f "$DART_PIN_FILE" ] || die "Dart pin file is missing: $DART_PIN_FILE"
DART_PIN="$(awk -F'"' '/^DART_VERSION="/ { print $2; exit }' "$DART_PIN_FILE")"
[ -n "$DART_PIN" ] || die "no DART_VERSION=\"x.y.z\" pin in $DART_PIN_FILE"

# The pin must be an exact release, never a channel name: the same contract
# scripts/test-flutter-workflow-guards.sh enforces over apps/flutter/.fvmrc.
PIN="$(python3 - "$FVMRC" <<'PY'
import json
import re
import sys

try:
    with open(sys.argv[1], encoding="utf-8") as handle:
        data = json.load(handle)
except (OSError, ValueError) as error:
    sys.exit(f"the pin file is unreadable: {error}")
version = data.get("flutter") if isinstance(data, dict) else None
if not isinstance(version, str) or not re.fullmatch(
    r"[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z.]+)?", version
):
    sys.exit(f"the pin must be an exact Flutter release, got {version!r}")
print(version)
PY
)" || die "invalid pin in $FVMRC (an exact release is required)"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
case "$OS" in
  linux | darwin) ;;
  *) die "unsupported operating system: $OS" ;;
esac
ARCH="$(uname -m)"
case "$ARCH" in
  aarch64 | arm64) ARCH="arm64" ;;
  x86_64 | amd64) ARCH="x64" ;;
  *) die "unsupported architecture: $ARCH" ;;
esac
PLATFORM="$OS-$ARCH"

CACHE_ROOT="${SETUP_FLUTTER_CACHE_ROOT:-${RUNNER_TOOL_CACHE:-$HOME/.cache/brightpath-tool-cache}}"
SDK_DIR="$CACHE_ROOT/flutter-sdk/$PLATFORM"
STAMP="$SDK_DIR/.brightpath-flutter-pin"
STAGING="${SDK_DIR}.installing"
SOURCE_URL="${SETUP_FLUTTER_SOURCE_URL:-https://github.com/flutter/flutter.git}"
trap 'rm -rf "$STAGING"' EXIT

if [ -f "$STAMP" ]; then
  # Reuse path: the cache already holds exactly this pin. The version check
  # below still runs, so a corrupt cache fails closed instead of passing.
  INSTALLED="$(cat "$STAMP")"
  if [ "$INSTALLED" != "$PIN" ]; then
    die "the tool cache at $SDK_DIR holds Flutter $INSTALLED but $FVMRC pins $PIN; the pin changed — remove the cache directory (or point SETUP_FLUTTER_CACHE_ROOT at a clean one) to install $PIN; an upgrade is never silent and a downgrade is never allowed"
  fi
  [ -x "$SDK_DIR/bin/flutter" ] || die "the cached SDK at $SDK_DIR has no bin/flutter; remove the cache directory"
  printf 'REUSE: cached Flutter %s at %s (%s)\n' "$PIN" "$SDK_DIR" "$PLATFORM"
else
  # Absent path: obtain the exact tag from the official source repository.
  # A Linux ARM64 host builds its own toolchain from the tagged checkout.
  [ ! -e "$SDK_DIR" ] || die "$SDK_DIR exists but is unstamped; remove it"
  printf 'INSTALL: cloning Flutter %s from %s into %s (%s)\n' \
    "$PIN" "$SOURCE_URL" "$STAGING" "$PLATFORM"
  git clone --depth 1 --branch "$PIN" "$SOURCE_URL" "$STAGING"
  if ! TAGGED="$(git -C "$STAGING" describe --exact-match --tags 2>/dev/null)"; then
    die "the clone of $SOURCE_URL is not exactly tag $PIN"
  fi
  [ "$TAGGED" = "$PIN" ] || die "the clone resolved to tag $TAGGED, not $PIN"
  mv "$STAGING" "$SDK_DIR"
fi

export FLUTTER_SUPPRESS_ANALYTICS=true
# The first invocation bootstraps the Dart SDK and builds the flutter tool
# from the tagged checkout; later invocations are fast. Its output must
# report exactly the pin — this is the check the mutation proof mutates.
if ! VERSION_OUT="$("$SDK_DIR/bin/flutter" --version 2>&1)"; then
  printf '%s\n' "$VERSION_OUT" >&2
  die "flutter --version failed inside $SDK_DIR"
fi
REPORTED="$(printf '%s\n' "$VERSION_OUT" | sed -n 's/^Flutter \([0-9][^ ]*\).*/\1/p' | tail -1)"
[ -n "$REPORTED" ] || die "flutter --version reported no version inside $SDK_DIR"
[ "$REPORTED" = "$PIN" ] || die "flutter --version reports $REPORTED but the pin is $PIN"
DART_REPORTED="$(printf '%s\n' "$VERSION_OUT" | awk '$1 == "Tools" { for (i = 2; i < NF; i++) if ($i == "Dart") { print $(i + 1); exit } }')"
[ -n "$DART_REPORTED" ] || die "flutter --version reported no bundled Dart version inside $SDK_DIR"
[ "$DART_REPORTED" = "$DART_PIN" ] || die "Flutter $PIN bundles Dart $DART_REPORTED but $DART_PIN_FILE pins DART_VERSION $DART_PIN"
printf '%s\n' "$PIN" > "$STAMP"

if [ -n "${GITHUB_PATH:-}" ]; then
  printf '%s\n' "$SDK_DIR/bin" >> "$GITHUB_PATH"
  printf 'PATH: appended %s/bin to %s for later steps\n' "$SDK_DIR" "$GITHUB_PATH"
else
  printf 'PATH: GITHUB_PATH is unset; add %s/bin to PATH to use this SDK\n' "$SDK_DIR"
fi
printf 'PASS: flutter --version reports %s (pin %s, %s) with Dart %s (pin %s) at %s/bin\n' \
  "$REPORTED" "$PIN" "$PLATFORM" "$DART_REPORTED" "$DART_PIN" "$SDK_DIR"
