#!/usr/bin/env bash
# Job-started hook of the local self-hosted runner (ACTIONS_RUNNER_HOOK_JOB_STARTED, set in
# scripts/ops/runner/Dockerfile). It runs before a job's first step and refuses the job when the
# runner's system Node or npm is not the workflows' exact setup-node pin, or when gitleaks, tsc or
# psql is missing. A job that skips setup-node runs on this Node: on 2026-12-10 a slot on Node 22.20.0
# with npm 10.9.3 rejected dev's lockfile, which installs cleanly on the pinned 24.21.0 / 11.19.0.
# scripts/workflow-node-pin.test.mjs keeps these two values equal to the workflows' pin.
set -u

want_node=v24.21.0
want_npm=11.19.0

have_node=$(node --version 2>/dev/null || echo none)
have_npm=$(npm --version 2>/dev/null || echo none)
status=0

if [ "$have_node" != "$want_node" ] || [ "$have_npm" != "$want_npm" ]; then
  echo "::error title=Runner Node pin::system Node ${have_node} / npm ${have_npm}; the pin is ${want_node} / ${want_npm} (scripts/ops/runner/Dockerfile)"
  status=1
fi

for tool in gitleaks tsc psql; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "::error title=Runner tool missing::${tool} is not on PATH (scripts/ops/runner/Dockerfile)"
    status=1
  fi
done

exit "$status"
