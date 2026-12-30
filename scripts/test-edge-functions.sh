#!/usr/bin/env bash
# Canonical least-privilege runner for repository Edge Function tests.
set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
functions_root="$repo_root/supabase/functions"
deno_bin=$(command -v deno || true)

if [[ -z "$deno_bin" ]]; then
  echo "FAIL: deno is required for Edge Function tests." >&2
  exit 127
fi

expected_version=$(tr -d '[:space:]' < "$repo_root/.deno-version")
actual_version=$(
  "$deno_bin" --version | awk 'NR == 1 && $1 == "deno" { print $2 }'
)
if [[ -z "$expected_version" || "$actual_version" != "$expected_version" ]]; then
  echo "FAIL: expected Deno $expected_version, found ${actual_version:-unknown}." >&2
  echo "Pin: $repo_root/.deno-version. Put Deno $expected_version first on PATH (resolved: $deno_bin)." >&2
  exit 2
fi

report_args=()
proof_mode=0
if [[ "${1:-}" == "--junit-exact" ]]; then
  if (($# != 3)); then
    echo "FAIL: --junit-exact requires one test name and one test file." >&2
    exit 2
  fi
  test_name=$2
  if [[ -z "$test_name" || ${#test_name} -gt 4096 || "$test_name" == *$'\n'* || "$test_name" == *$'\r'* ]]; then
    echo "FAIL: exact test name must be non-empty, single-line and bounded." >&2
    exit 2
  fi
  # Deno treats slash-delimited filters as regexes. Escape the name as literal
  # data, including the delimiter, so it cannot select an unreviewed sibling.
  exact_filter='/^'
  for ((i = 0; i < ${#test_name}; i++)); do
    character=${test_name:i:1}
    case "$character" in
      '.'|'^'|'$'|'*'|'+'|'?'|'('|')'|'['|']'|'{'|'}'|'|'|'\'|'/')
        exact_filter+="\\$character" ;;
      *) exact_filter+="$character" ;;
    esac
  done
  exact_filter+='$/'
  report_args=(--quiet --filter "$exact_filter" --reporter junit)
  proof_mode=1
  shift 2
fi

if (($# == 0)); then
  set -- "$functions_root"
fi

targets=()
for target in "$@"; do
  if [[ "$target" == -* ]]; then
    echo "FAIL: runner flags are fixed; target begins with '-': $target" >&2
    exit 2
  fi
  if [[ "$target" != /* ]]; then
    target="$repo_root/$target"
  fi
  if [[ ! -e "$target" ]]; then
    echo "FAIL: Edge Function test target does not exist: $target" >&2
    exit 2
  fi
  target=$(realpath "$target")
  if ((proof_mode)) && [[ ! -f "$target" ]]; then
    echo "FAIL: exact-test mode requires one regular test file." >&2
    exit 2
  fi
  case "$target" in
    "$functions_root"|"$functions_root"/*) ;;
    *)
      echo "FAIL: target escapes supabase/functions: $target" >&2
      exit 2
      ;;
  esac
  targets+=("$target")
done

runner_workspace=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-edge-deno.XXXXXX")
deno_cache="$runner_workspace/cache"
test_tmp="$runner_workspace/tmp"
mkdir -p "$deno_cache" "$test_tmp"
cleanup() {
  # `runner_workspace` is the exact directory returned by mktemp above; never accept
  # a caller path for this cleanup target.
  rm -r -- "$runner_workspace"
}
trap cleanup EXIT

allowed_reads=(
  "$repo_root/supabase/functions"
  "$repo_root/supabase/migrations"
  "$repo_root/backend/prisma"
  "$repo_root/backend/src/auth/app-roles.ts"
  "$repo_root/backend/src/common/provisioning-saga.helper.ts"
  "$repo_root/backend/src/finance/finance.module.ts"
  "$repo_root/backend/src/finance/payments-write.service.spec.ts"
  "$repo_root/backend/src/finance/stripe-settlement.controller.ts"
  "$repo_root/backend/src/finance/stripe-settlement.queries.ts"
  "$repo_root/backend/src/financial/financial-child-scope.helper.ts"
  "$repo_root/backend/src/queues/provisioning-attempt-reconciliation.helper.ts"
  "$repo_root/apps/portal/src/lib/auth/passkey.ts"
  "$test_tmp"
)
read_permission=$(IFS=,; printf '%s' "${allowed_reads[*]}")
# The granted names are pinned by scripts/test-edge-functions.test.mjs and
# listed in INV-VERIFY-057 (see also INV-SEC-039 to INV-SEC-044). ENVIRONMENT
# drives the cleanup-test-users guard (INV-SEC-037); MPESA_CONSUMER_KEY/SECRET
# and SENDGRID_API_KEY are read by test-mpesa-connection and
# test-email-connection (INV-SEC-038), whose handler tests set them per case to
# prove missing-credential handling; MPESA_ENVIRONMENT is never read and is
# granted only so a test can prove it is ignored; SUPABASE_PUBLISHABLE_KEY is
# the public key the shared caller verification rejects as a bearer token;
# AFRICASTALKING_API_KEY/USERNAME and INFOBIP_API_KEY/INFOBIP_BASE_URL are the
# test-sms-connection platform keys and WHATSAPP_ACCESS_TOKEN/
# WHATSAPP_PHONE_NUMBER_ID the test-whatsapp-connection ones (INV-SEC-044). The
# runner starts with an empty environment, so the tests only ever see values
# they set.
env_permission=$(
  printf '%s' \
    'SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,'\
'RESEND_API_KEY,STRIPE_WEBHOOK_SECRET,STRIPE_SECRET_KEY,CRON_SECRET,'\
'BACKEND_URL,ENCRYPTION_KEY,SENDGRID_API_KEY,WHATSAPP_ACCESS_TOKEN,'\
'WHATSAPP_PHONE_NUMBER_ID,SUPABASE_PUBLISHABLE_KEY,MPESA_CONSUMER_KEY,'\
'MPESA_CONSUMER_SECRET,MPESA_ENVIRONMENT,AFRICASTALKING_API_KEY,'\
'AFRICASTALKING_USERNAME,INFOBIP_API_KEY,INFOBIP_BASE_URL,TMPDIR,ENVIRONMENT'
)

cd "$repo_root"
# --node-modules-dir=none: npm: specifiers resolve through the frozen lock into
# Deno's runner-owned cache. With the root package.json and a pnpm node_modules,
# Deno would otherwise use manual (BYONM) resolution and cannot find them.
env -i \
  NO_COLOR=1 \
  PATH="$(dirname "$deno_bin"):/usr/bin:/bin" \
  DENO_DIR="$deno_cache" \
  TMPDIR="$test_tmp" \
  "$deno_bin" test \
  --frozen \
  --lock="$repo_root/deno.lock" \
  --no-check \
  --no-prompt \
  --node-modules-dir=none \
  --allow-read="$read_permission" \
  --allow-write="$test_tmp" \
  --allow-env="$env_permission" \
  ${report_args[@]+"${report_args[@]}"} \
  "${targets[@]}"
