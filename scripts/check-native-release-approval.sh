#!/usr/bin/env bash
# Fail-closed native release-profile approval check (INV-VERIFY-063).
# Usage: check-native-release-approval.sh [repo-root]
# Passes only when docs/architecture/native-release-profile-approval.json
# exists, parses, and records an approved profile with an accepted
# session-custody ADR and a named approver. Anything else exits non-zero.
set -euo pipefail

ROOT=${1:-"$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"}
APPROVAL="$ROOT/docs/architecture/native-release-profile-approval.json"

if [ ! -f "$APPROVAL" ]; then
  echo "::error::Native release profile is DISABLED: ${APPROVAL#"$ROOT"/} is missing. Publishing requires the accepted session-custody ADR and an approved release profile."
  exit 1
fi

python3 - "$APPROVAL" <<'PY'
import json, sys

try:
    data = json.load(open(sys.argv[1]))
except (OSError, ValueError) as error:
    print(f"::error::Native release approval is unreadable: {error}")
    raise SystemExit(1)
if not isinstance(data, dict):
    print("::error::Native release approval must be a JSON object")
    raise SystemExit(1)

problems = []
if data.get("status") != "approved":
    problems.append('status must be exactly "approved"')
for key in ("session_custody_adr", "approved_by", "release_profile"):
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        problems.append(f"{key} must be a non-empty string")
if problems:
    for problem in problems:
        print(f"::error::Native release approval invalid: {problem}")
    raise SystemExit(1)
print("Native release profile approval present.")
PY
