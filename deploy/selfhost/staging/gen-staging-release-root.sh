#!/usr/bin/env bash
set -euo pipefail
if [ "$#" -lt 2 ]; then
  printf '%s\n' 'Usage: gen-staging-release-root.sh OUTPUT_DIRECTORY ENVIRONMENT_ID [--profile=local-staging] [REQUIREMENT_ID ...]' >&2
  exit 1
fi
exec node "$(dirname "$0")/gen-staging-release-root.mjs" "$@"
