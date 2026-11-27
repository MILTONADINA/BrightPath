#!/usr/bin/env bash
# Full zero-writer battery required before the legacy fix-wave dispatcher may
# publish completion. The canonical masterpiece control plane remains primary.
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
REPO_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd -P)
cd "$REPO_ROOT"

node scripts/canonical-backend-verification.mjs run
node scripts/canonical-backend-verification.mjs check
npm --prefix apps/portal test
env CI=1 SEMGREP_REQUIRED=1 bash scripts/ci-local-gates.sh
