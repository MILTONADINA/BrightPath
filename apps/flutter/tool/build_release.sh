#!/usr/bin/env bash
# In-lane release entry point. A profile value is an input, never approval.
# Existing CI/local builders must delegate here (owner handoff in evidence).
set -euo pipefail
case "${1:-}" in
  appbundle|apk|ios) target="$1"; shift ;;
  *) printf '%s\n' 'Usage: build_release.sh appbundle|apk|ios [flutter build options]' >&2; exit 2 ;;
esac
for argument in "$@"; do
  case "$argument" in
    --debug|--profile|*BP_NATIVE_CUSTODY_PROFILE*|*BP_NATIVE_CUSTODY_UNPROVED_DEV*)
      printf '%s\n' 'Release custody/build mode overrides are refused.' >&2; exit 2 ;;
  esac
done
cd "$(dirname "$0")/.."
exec flutter build "$target" --release \
  "--dart-define=BP_NATIVE_CUSTODY_PROFILE=${BP_NATIVE_CUSTODY_PROFILE:-}" "$@"
