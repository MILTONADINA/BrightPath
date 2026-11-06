#!/usr/bin/env bash
# Validate a PROPOSED MPESA_CALLBACK_ALLOWED_CIDRS value offline (INV-SEC-036).
# Same locked Deno invocation as scripts/test-edge-functions.sh: frozen
# deno.lock, empty environment, and NO permission flags (no env, no network,
# no file access). Usage: validate-mpesa-allowlist.sh '<value>' [hops] | -
set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
deno_bin=$(command -v deno || true)
if [[ -z "$deno_bin" ]]; then
  echo "FAIL: deno is required." >&2
  exit 127
fi
expected_version=$(tr -d '[:space:]' < "$repo_root/.deno-version")
actual_version=$("$deno_bin" --version | awk 'NR == 1 && $1 == "deno" { print $2 }')
if [[ -z "$expected_version" || "$actual_version" != "$expected_version" ]]; then
  echo "FAIL: expected Deno $expected_version, found ${actual_version:-unknown}." >&2
  exit 2
fi

workspace=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-allowlist.XXXXXX")
trap 'rm -r -- "$workspace"' EXIT

cd "$repo_root"
env -i \
  NO_COLOR=1 \
  PATH="$(dirname "$deno_bin"):/usr/bin:/bin" \
  DENO_DIR="$workspace" \
  "$deno_bin" run \
  --frozen \
  --lock="$repo_root/deno.lock" \
  --no-check \
  --no-prompt \
  "$repo_root/supabase/functions/_shared/validate-mpesa-allowlist.ts" \
  "$@"
