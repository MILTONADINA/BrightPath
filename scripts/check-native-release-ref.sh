#!/usr/bin/env bash
# Fail-closed native release ref check (INV-VERIFY-082).
# Usage: GITHUB_REF=<ref> GITHUB_SHA=<sha> check-native-release-ref.sh
# Run from a checkout with full history (actions/checkout fetch-depth: 0).
# The approval file is trusted only because it reached main through a reviewed
# PR, so a publishing run must come from refs/heads/main, or from a vX.Y.Z tag whose
# commit is an ancestor of origin/main. Tag components have no leading zeros
# (the workflow trigger glob cannot express that, so this check enforces it). A branch that carries its own approval
# file (workflow_dispatch from any branch) fails here, before signing.
set -euo pipefail

ref=${GITHUB_REF:-}
sha=${GITHUB_SHA:-}
# bash [[ =~ ]] matches the whole string, so an embedded newline cannot satisfy the anchors.
tag_re='^refs/tags/v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'
sha_re='^[0-9a-f]{40}$'

case "$ref" in
  refs/heads/main)
    exit 0
    ;;
  refs/tags/?*)
    if [[ ! "$ref" =~ $tag_re ]]; then
      echo "::error::Tag '${ref}' is not a vMAJOR.MINOR.PATCH release tag."
      exit 1
    fi
    if [[ ! "$sha" =~ $sha_re ]]; then
      echo "::error::GITHUB_SHA is not a full commit id; cannot prove the tag is on main."
      exit 1
    fi
    if git merge-base --is-ancestor "$sha" refs/remotes/origin/main 2>/dev/null; then
      exit 0
    fi
    echo "::error::Tag commit ${sha} is not an ancestor of origin/main; native releases publish only from reviewed main history."
    exit 1
    ;;
  *)
    echo "::error::Native release must run from refs/heads/main or a tag on main history; got '${ref}'."
    exit 1
    ;;
esac
