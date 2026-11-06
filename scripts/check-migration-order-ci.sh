#!/usr/bin/env bash
# INV-DATA-005 gate [66] helper, called by scripts/ci-local-gates.sh from the repository root.
# Hosted GitHub Actions checkouts are shallow and carry no base branch, so the gate cannot find the merge base
# there. Under GitHub Actions this helper fetches the complete history and origin/dev, then prints the base the gate
# must use: the exact PR base (GRAPH_PROOF_BASE_SHA, set on pull_request) or origin/dev (pushes). Outside GitHub
# Actions it prints nothing, so the gate uses its own default base. Exit 2 means the history could not be fetched.
set -uo pipefail

[ -n "${GITHUB_ACTIONS:-}" ] || exit 0

if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
  if ! git fetch --no-tags --unshallow origin '+refs/heads/dev:refs/remotes/origin/dev' >&2; then
    echo "check-migration-order-ci: cannot fetch the complete history; refusing to pass" >&2
    exit 2
  fi
fi

printf '%s\n' "${GRAPH_PROOF_BASE_SHA:-origin/dev}"
