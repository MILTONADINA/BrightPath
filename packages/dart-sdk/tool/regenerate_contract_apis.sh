#!/usr/bin/env bash
# Regenerate or verify the complete legacy Dart SDK runtime library from the
# canonical backend OpenAPI document. The expected API/model filenames are the
# pinned generator's output, never a hand-maintained tag or DTO allowlist.
set -euo pipefail

cd "$(dirname "$0")/../../.."

mode="${1:---check}"
source_spec="backend/openapi.json"
target_root="packages/dart-sdk"
surface_guard="$target_root/tool/contract_surface.mjs"
surface_tests="$target_root/tool/contract_surface.test.mjs"
formatter_tests="$target_root/tool/regenerate_contract_apis.test.mjs"
generator_wrapper_version="2.30.2"
generator_version="7.20.0"
dart_version="3.14.0" # Dart bundled with apps/flutter/.fvmrc Flutter 3.50.1.

if [[ "$mode" != "--check" && "$mode" != "--write" && "$mode" != "--selftest" ]]; then
  echo "usage: bash packages/dart-sdk/tool/regenerate_contract_apis.sh [--check|--write|--selftest]" >&2
  exit 2
fi

if [[ "$mode" == "--selftest" ]]; then
  exec node --test "$surface_tests" "$formatter_tests"
fi

for command in dart node npx; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "FAIL: $command is required to verify the complete legacy Dart SDK" >&2
    exit 1
  fi
done
actual_dart_version="$(dart --version 2>&1)"
if [[ "$actual_dart_version" != "Dart SDK version: $dart_version (stable) "* ]]; then
  echo "FAIL: expected Dart $dart_version (Flutter 3.50.1), got $actual_dart_version" >&2
  exit 1
fi
if [[ ! -s "$source_spec" ]]; then
  echo "FAIL: canonical OpenAPI document is missing: $source_spec" >&2
  exit 1
fi

work_dir="$(mktemp -d "${TMPDIR:-/tmp}/brightpath-contract-sdk.XXXXXX")"
trap 'node -e '\''require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })'\'' "$work_dir"' EXIT
generated_dir="$work_dir/generated"

actual_version="$(
  npx --yes "@openapitools/openapi-generator-cli@${generator_wrapper_version}" \
    version 2>/dev/null |
    awk '/^[0-9]+\.[0-9]+\.[0-9]+$/ { value=$0 } END { print value }'
)"
if [[ "$actual_version" != "$generator_version" ]]; then
  echo "FAIL: expected OpenAPI Generator $generator_version, got ${actual_version:-unknown}" >&2
  exit 1
fi

# Do not pass --global-property apis=... or models=.... Those selectors were
# the original fail-open bug: the freshness check compared two chosen APIs and
# no models while the canonical document already described dozens of API tags
# and hundreds of schemas.
if ! npx --yes "@openapitools/openapi-generator-cli@${generator_wrapper_version}" \
  generate \
  -i "$source_spec" \
  -g dart-dio \
  -o "$generated_dir" \
  --additional-properties=pubName=brightpath_api,pubVersion=1.0.0,serializationLibrary=built_value \
  >"$work_dir/generate.log" 2>&1; then
  cat "$work_dir/generate.log" >&2
  exit 1
fi
if [[ "$(<"$generated_dir/.openapi-generator/VERSION")" != "$generator_version" ]]; then
  echo "FAIL: generated metadata is not pinned to OpenAPI Generator $generator_version" >&2
  exit 1
fi

node "$surface_guard" normalize --generated "$generated_dir"

# Generator 7.20.0 can repeat an identical import for schemas represented as
# JsonObject. Make that deterministic across the whole generated library, then
# format the exact sources the freshness guard will compare.
generated_sources=()
while IFS= read -r -d '' generated_source; do
  awk '!(/^import / && seen[$0]++) { print }' "$generated_source" \
    >"$generated_source.deduplicated"
  mv "$generated_source.deduplicated" "$generated_source"
  generated_sources+=("$generated_source")
done < <(find "$generated_dir/lib" -type f -name '*.dart' ! -name '*.g.dart' -print0)
if [[ "${#generated_sources[@]}" -eq 0 ]]; then
  echo "FAIL: OpenAPI Generator emitted no Dart runtime sources" >&2
  exit 1
fi

# A byte-fresh but uncompilable package is not a generated contract. Generate
# every built_value part in isolation and reject analyzer errors. Generator
# warnings remain non-fatal because they are upstream style diagnostics.
if ! (
  cd "$generated_dir"
  dart pub get >"$work_dir/pub-get.log" 2>&1
  # Bind formatting to the resolved generated package's language version.
  # Keep argv bounded; the complete source list exceeds ARG_MAX on macOS.
  dart format "$generated_dir/lib" >"$work_dir/format.log" 2>&1
  dart run build_runner build >"$work_dir/build-runner.log" 2>&1
  dart analyze --no-fatal-warnings >"$work_dir/analyze.log" 2>&1
); then
  for log in pub-get.log build-runner.log analyze.log; do
    if [[ -s "$work_dir/$log" ]]; then
      echo "--- $log" >&2
      tail -200 "$work_dir/$log" >&2
    fi
  done
  exit 1
fi

guard_mode="check"
[[ "$mode" == "--write" ]] && guard_mode="write"
node "$surface_guard" "$guard_mode" \
  --spec "$source_spec" \
  --generated "$generated_dir" \
  --target "$target_root"

if [[ "$mode" == "--write" ]]; then
  echo "Generated the complete legacy Dart SDK runtime library from $source_spec (OpenAPI Generator $generator_version)"
fi
