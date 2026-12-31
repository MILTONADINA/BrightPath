#!/usr/bin/env bash
set -euo pipefail
if [ "$#" -lt 2 ]; then
  printf '%s\n' \
    'Usage: gen-staging-release-root.sh OUTPUT_DIRECTORY ENVIRONMENT_ID [REQUIREMENT_ID|PROFILE ...]' \
    '       PROFILE is FIRST_SCHOOL_PORTAL_V1 (identity rows plus the local exercise finance rows)' \
    '       or LIST_A (the first-school operation list of the role catalogue).' \
    '       gen-staging-release-root.sh --verify OUTPUT_DIRECTORY RELEASE_BOOT_POLICY_SHA256' >&2
  exit 1
fi
exec node "$(dirname "$0")/gen-staging-release-root.mjs" "$@"
