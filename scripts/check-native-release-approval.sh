#!/usr/bin/env bash
# Fail-closed native release-profile approval check (INV-VERIFY-082).
# Usage: NATIVE_RELEASE_PROFILE=<id> check-native-release-approval.sh [repo-root]
# Passes only when docs/architecture/native-release-profile-approval.json is a
# regular (non-symlink) UTF-8 file that parses and records: status "approved",
# the approving ADR id (ADR-NNN), that ADR's status exactly "accepted", the
# approver, an ISO approval date (2026-01-01 .. today, UTC) and a release
# profile id equal to $NATIVE_RELEASE_PROFILE, the profile the calling
# workflow publishes. Anything else (missing, empty, partial, unset profile)
# exits non-zero. The ADR id is not resolved to a file (owner decision).
set -euo pipefail

ROOT=${1:-"$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"}
APPROVAL="$ROOT/docs/architecture/native-release-profile-approval.json"

ROOT_REAL=$(cd -- "$ROOT" 2>/dev/null && pwd -P) || ROOT_REAL=""
DIR_REAL=$(cd -- "$ROOT/docs/architecture" 2>/dev/null && pwd -P) || DIR_REAL=""
if [ -n "$DIR_REAL" ] && [ "$DIR_REAL" != "$ROOT_REAL/docs/architecture" ]; then
  echo "::error::Native release approval directory docs/architecture must not resolve outside the repository (symlinked path component)."
  exit 1
fi
if [ -L "$APPROVAL" ]; then
  echo "::error::Native release approval ${APPROVAL#"$ROOT"/} must be a regular file, not a symlink."
  exit 1
fi
if [ -d "$APPROVAL" ]; then
  echo "::error::Native release approval ${APPROVAL#"$ROOT"/} must be a regular file, not a directory."
  exit 1
fi
if [ ! -f "$APPROVAL" ]; then
  echo "::error::Native release profile is DISABLED: ${APPROVAL#"$ROOT"/} is missing. Publishing requires the accepted session-custody ADR and an approved release profile."
  exit 1
fi

python3 - "$APPROVAL" "${NATIVE_RELEASE_PROFILE:-}" <<'PY'
import datetime, json, re, sys, unicodedata

def reject_duplicates(pairs):
    keys = [key for key, _ in pairs]
    duplicates = sorted({key for key in keys if keys.count(key) > 1})
    if duplicates:
        raise ValueError(f"duplicate keys {duplicates}")
    return dict(pairs)


def reject_constant(name):
    raise ValueError(f"non-standard JSON constant {name}")


try:
    with open(sys.argv[1], encoding="utf-8") as handle:
        data = json.load(
            handle,
            object_pairs_hook=reject_duplicates,
            parse_constant=reject_constant,
        )
except (OSError, ValueError, RecursionError) as error:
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
    elif value != value.strip() or any(
        unicodedata.category(char).startswith("C") for char in value
    ):
        problems.append(f"{key} must not have edge whitespace or control characters")
adr = data.get("session_custody_adr")
if isinstance(adr, str) and not re.fullmatch(r"ADR-[0-9]{3}", adr):
    problems.append("session_custody_adr must look like ADR-NNN")
expected_profile = sys.argv[2]
if not expected_profile:
    problems.append("NATIVE_RELEASE_PROFILE (the profile this workflow publishes) is not set")
elif data.get("release_profile") != expected_profile:
    problems.append(f"release_profile must equal {expected_profile!r}")
approval_date = data.get("approval_date")
try:
    if not isinstance(approval_date, str) or not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}", approval_date
    ):
        raise ValueError
    parsed = datetime.date.fromisoformat(approval_date)
    today = datetime.datetime.now(datetime.timezone.utc).date()
    if not datetime.date(2026, 1, 1) <= parsed <= today:
        raise ValueError
except ValueError:
    problems.append("approval_date must be a valid YYYY-MM-DD date between 2026-01-01 and today (UTC)")
if problems:
    for problem in problems:
        print(f"::error::Native release approval invalid: {problem}")
    raise SystemExit(1)
print("Native release profile approval present.")
PY
