#!/usr/bin/env bash
# Validate a PROPOSED MPESA_CALLBACK_ALLOWED_CIDRS value offline (INV-SEC-036).
# Same locked Deno invocation as scripts/test-edge-functions.sh: frozen
# deno.lock, empty environment, and NO permission flags (no env, no network,
# no file access). Usage: validate-mpesa-allowlist.sh '<value>' [hops] | -
#        validate-mpesa-allowlist.sh --selftest   # prove the refusals fire
#
# --selftest (INV-VERIFY-001, gate [12]): drives a table of values the
# validator MUST reject (non-public, overly broad, allow-all, malformed, IPv6,
# bad hop count) and MUST accept through this same locked invocation, and
# exits 1 on any misclassification. A REJECT must also carry the expected
# reason, so a value refused for the wrong cause is a misclassification too.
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
  echo "Pin: $repo_root/.deno-version. Put Deno $expected_version first on PATH (resolved: $deno_bin)." >&2
  exit 2
fi

workspace=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-allowlist.XXXXXX")
trap 'rm -r -- "$workspace"' EXIT

cd "$repo_root"
run_validator() {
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
}

if [[ "${1:-}" != "--selftest" ]]; then
  run_validator "$@"
  exit $?
fi

# Case table: expected|value|hops|reason fragment (REJECT only). An empty hops
# field means "no hops argument". Values never contain '|'.
cases=(
  # Non-public space, each inside the /16 floor so the NON-PUBLIC refusal (not
  # the breadth floor) is the one that must fire.
  "REJECT|10.1.0.0/16||non-public range refused"
  "REJECT|10.1.2.3||non-public range refused"
  "REJECT|172.16.0.0/16||non-public range refused"
  "REJECT|172.31.255.254||non-public range refused"
  "REJECT|192.168.1.0/24||non-public range refused"
  "REJECT|127.0.0.1||non-public range refused"
  "REJECT|169.254.169.254||non-public range refused"
  "REJECT|100.64.0.1||non-public range refused"
  "REJECT|0.0.0.0||non-public range refused"
  "REJECT|192.0.2.10||non-public range refused"
  "REJECT|198.18.0.0/16||non-public range refused"
  "REJECT|198.51.100.0/24||non-public range refused"
  "REJECT|203.0.113.5||non-public range refused"
  "REJECT|192.88.99.1||non-public range refused"
  "REJECT|224.0.0.1||non-public range refused"
  "REJECT|255.255.255.255||non-public range refused"
  "REJECT|196.201.214.200,10.0.0.1||non-public range refused"
  # Overly broad ranges and allow-all in every spelling.
  "REJECT|10.0.0.0/8||range too broad"
  "REJECT|196.0.0.0/8||range too broad"
  "REJECT|196.200.0.0/15||range too broad"
  "REJECT|196.201.0.0/16,196.202.0.0/16,196.203.0.0/16||ranges together exceed"
  "REJECT|0.0.0.0/0||allow-all"
  "REJECT|196.201.214.0/00||allow-all"
  "REJECT|0.0.0.0/1,128.0.0.0/1||allow-all"
  # Malformed input fails closed.
  "REJECT|||allowlist is empty"
  "REJECT| , ||allowlist is empty"
  "REJECT|not-an-ip||invalid CIDR entry"
  "REJECT|256.1.1.1||invalid CIDR entry"
  "REJECT|196.201.214||invalid CIDR entry"
  "REJECT|196.201.214.200.1||invalid CIDR entry"
  "REJECT|01.201.214.200||invalid CIDR entry"
  "REJECT|196.201.214.200/33||invalid CIDR entry"
  "REJECT|196.201.214.0/08||invalid CIDR entry"
  "REJECT|196.201.214.0/||invalid CIDR entry"
  "REJECT|196.201.214.1/24||invalid CIDR entry"
  "REJECT|196.201.214.200;196.201.214.206||invalid CIDR entry"
  # IPv6 forms are malformed for an IPv4-only list, never silently ignored.
  "REJECT|::1||invalid CIDR entry"
  "REJECT|::/0||allow-all"
  "REJECT|2001:db8::/32||invalid CIDR entry"
  "REJECT|fe80::1||invalid CIDR entry"
  "REJECT|::ffff:196.201.214.200||invalid CIDR entry"
  "REJECT|196.201.214.200,2c0f:fe38::/32||invalid CIDR entry"
  # A valid list with an unusable hop count is still refused.
  "REJECT|196.201.214.200|0|invalid trusted hop count"
  "REJECT|196.201.214.200|9|invalid trusted hop count"
  "REJECT|196.201.214.200|01|invalid trusted hop count"
  "REJECT|196.201.214.200|abc|invalid trusted hop count"
  # Public provider-shaped values the validator must keep accepting.
  "ACCEPT|196.201.214.200||"
  "ACCEPT|196.201.214.200/32||"
  "ACCEPT|196.201.214.0/24||"
  "ACCEPT|196.201.214.200,196.201.214.206||"
  "ACCEPT|196.201.214.0/24 196.201.213.0/24||"
  "ACCEPT|196.201.0.0/16||"
  "ACCEPT|196.201.0.0/16,41.215.0.0/16||"
  "ACCEPT|196.201.214.200|2|"
  "ACCEPT|196.201.214.200|8|"
)

misclassified=0
for row in "${cases[@]}"; do
  IFS='|' read -r expected value hops reason <<< "$row"
  args=("$value")
  [[ -n "$hops" ]] && args+=("$hops")
  status=0
  output=$(run_validator "${args[@]}" 2>&1) || status=$?
  label="'$value'${hops:+ hops=$hops}"
  if [[ "$expected" == "ACCEPT" ]]; then
    if [[ $status -ne 0 || "$output" != ACCEPT* ]]; then
      echo "FAIL: $label must ACCEPT (exit 0) — got exit $status: ${output%%$'\n'*}"
      misclassified=$((misclassified + 1))
    fi
  elif [[ $status -ne 1 || "$output" != "REJECT: "*"$reason"* ]]; then
    echo "FAIL: $label must REJECT ($reason, exit 1) — got exit $status: ${output%%$'\n'*}"
    misclassified=$((misclassified + 1))
  fi
done

# Wrong usage is exit 2, distinct from a REJECT.
status=0
run_validator >/dev/null 2>&1 || status=$?
if [[ $status -ne 2 ]]; then
  echo "FAIL: no argument must be usage exit 2 — got exit $status"
  misclassified=$((misclassified + 1))
fi

total=$((${#cases[@]} + 1))
if [[ $misclassified -ne 0 ]]; then
  echo "FAIL: validate-mpesa-allowlist selftest — $misclassified of $total case(s) misclassified"
  exit 1
fi
echo "PASS: validate-mpesa-allowlist selftest — $total case(s) classified"
