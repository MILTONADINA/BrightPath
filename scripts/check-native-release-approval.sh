#!/usr/bin/env bash
# Fail-closed native release-profile approval check (INV-VERIFY-063).
# Usage: check-native-release-approval.sh [repo-root]
# Passes only when docs/architecture/native-release-profile-approval.json
# exists, parses, and records: status "approved", the approving ADR id, that
# ADR's status exactly "accepted", the approver, an ISO approval date and the
# release profile id. Anything else (missing, empty, partial) exits non-zero.
set -euo pipefail

ROOT=${1:-"$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"}
APPROVAL="$ROOT/docs/architecture/native-release-profile-approval.json"

if [ ! -f "$APPROVAL" ]; then
  echo "::error::Native release profile is DISABLED: ${APPROVAL#"$ROOT"/} is missing. Publishing requires the accepted session-custody ADR and an approved release profile."
  exit 1
fi

python3 - "$APPROVAL" <<'PY'
import datetime, json, re, sys

def reject_duplicates(pairs):
    keys = [key for key, _ in pairs]
    duplicates = sorted({key for key in keys if keys.count(key) > 1})
    if duplicates:
        raise ValueError(f"duplicate keys {duplicates}")
    return dict(pairs)


def reject_constant(name):
    raise ValueError(f"non-standard JSON constant {name}")


try:
    with open(sys.argv[1]) as handle:
        data = json.load(
            handle,
            object_pairs_hook=reject_duplicates,
            parse_constant=reject_constant,
        )
except (OSError, ValueError) as error:
    print(f"::error::Native release approval is unreadable: {error}")
    raise SystemExit(1)
if not isinstance(data, dict):
    print("::error::Native release approval must be a JSON object")
    raise SystemExit(1)

problems = []
if data.get("status") != "approved":
    problems.append('status must be exactly "approved"')
if data.get("session_custody_adr_status") != "accepted":
    problems.append('session_custody_adr_status must be exactly "accepted"')
for key in ("session_custody_adr", "approved_by", "release_profile"):
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        problems.append(f"{key} must be a non-empty string")
approval_date = data.get("approval_date")
try:
    if not isinstance(approval_date, str) or not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}", approval_date
    ):
        raise ValueError
    datetime.date.fromisoformat(approval_date)
except ValueError:
    problems.append("approval_date must be a valid YYYY-MM-DD date")
if problems:
    for problem in problems:
        print(f"::error::Native release approval invalid: {problem}")
    raise SystemExit(1)
print("Native release profile approval present.")
PY
