#!/usr/bin/env bash
# Regenerate the legacy SDK's Financial and Sync API surfaces from the
# canonical backend OpenAPI document without refreshing its unrelated,
# intentionally deferred API surfaces.
set -euo pipefail

cd "$(dirname "$0")/../../.."

mode="${1:---check}"
source_spec="backend/openapi.json"
target_dir="packages/dart-sdk/lib/src/api"
generator_wrapper_version="2.30.2"
generator_version="7.20.0"

if [[ "$mode" != "--check" && "$mode" != "--write" ]]; then
  echo "usage: bash packages/dart-sdk/tool/regenerate_contract_apis.sh [--check|--write]" >&2
  exit 2
fi

work_dir="$(mktemp -d "${TMPDIR:-/tmp}/brightpath-contract-sdk.XXXXXX")"
trap 'rm -rf "$work_dir"' EXIT
generated_dir="$work_dir/generated"

actual_version="$(
  npx --yes "@openapitools/openapi-generator-cli@${generator_wrapper_version}" \
    version 2>/dev/null | awk '/^[0-9]+\.[0-9]+\.[0-9]+$/ { value=$0 } END { print value }'
)"
if [[ "$actual_version" != "$generator_version" ]]; then
  echo "expected OpenAPI Generator $generator_version, got ${actual_version:-unknown}" >&2
  exit 1
fi

common_args=(
  generate
  -i "$source_spec"
  -g dart-dio
  -o "$generated_dir"
  --additional-properties=pubName=brightpath_api,pubVersion=1.0.0,serializationLibrary=built_value
  --import-mappings JsonObject=package:built_value/json_object.dart
)

# RecordPaymentDto is fully described in OpenAPI and validated server-side.
# Mapping it to JsonObject keeps this legacy SDK slice source-compatible while
# still serializing the canonical transaction payload before Dio sends it.
npx --yes "@openapitools/openapi-generator-cli@${generator_wrapper_version}" \
  "${common_args[@]}" \
  --global-property apis=Financial \
  --model-name-mappings RecordPaymentDto=JsonObject \
  >"$work_dir/financial.log" 2>&1

# The table path chooses one of four DTOs, so no single Dart nominal type can
# represent it. Keep the exact oneOf in OpenAPI and expose a required JsonObject
# at the legacy client boundary; the backend applies the selected table DTO.
npx --yes "@openapitools/openapi-generator-cli@${generator_wrapper_version}" \
  "${common_args[@]}" \
  --global-property apis=Sync \
  --inline-schema-name-mappings SyncController_syncTable_request=JsonObject \
  --model-name-mappings OfflinePackRequestDto=JsonObject \
  >"$work_dir/sync.log" 2>&1

generated_files=(financial_api.dart sync_api.dart)
dart format \
  "$generated_dir/lib/src/api/financial_api.dart" \
  "$generated_dir/lib/src/api/sync_api.dart" \
  >/dev/null

if [[ "$mode" == "--write" ]]; then
  for file in "${generated_files[@]}"; do
    cp "$generated_dir/lib/src/api/$file" "$target_dir/$file"
  done
  echo "generated FinancialApi and SyncApi from $source_spec"
  exit 0
fi

for file in "${generated_files[@]}"; do
  if ! cmp -s "$target_dir/$file" "$generated_dir/lib/src/api/$file"; then
    echo "$target_dir/$file is stale; run this command with --write" >&2
    diff -u "$target_dir/$file" "$generated_dir/lib/src/api/$file" | sed -n '1,200p' >&2
    exit 1
  fi
done

echo "FinancialApi and SyncApi match $source_spec (OpenAPI Generator $generator_version)"
