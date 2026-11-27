#!/usr/bin/env bash
# Compatibility entry point. Keep one authoritative local verification graph:
# duplicating a hand-picked subset here lets either entry point silently drift.
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
REPO_ROOT=$(cd -- "$SCRIPT_DIR/.." && pwd)
cd "$REPO_ROOT"

exec bash scripts/ci-local-gates.sh
