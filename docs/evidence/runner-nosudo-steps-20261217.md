# Non-root runner Chromium provisioning regression

Scope: source-only correction under INV-SEC-087. No image build, runner restart,
VM change, GitHub write or deployment is part of this work. Image build,
canary and cutover remain owner actions; the tests below are not runtime-image
or release-readiness evidence.

## Contract and implementation

- The image installs Chromium OS dependencies during its root build phase with
  Playwright 1.64.0, then cleans apt lists. The final user remains 1001:121.
- All four prior browser-install workflow steps invoke the same filter-aware
  helper. Root or passwordless-sudo jobs retain install-with-dependencies;
  unprivileged jobs install browsers only and validate the matching installed
  headless-shell revision using ldd. Missing libraries, a missing binary,
  validation errors and download failures remain failures.
- The thirteen-test suite parses every workflow using Psych, checks local-runner
  run steps, checks the dependency-install version against pnpm-lock.yaml,
  exercises process-boundary argv using spawn stubs, and checks provenance-only
  refresh refusal for permission/source-set changes. Gate [65] registers its
  literal path with floor 13.
- The permission inventory generator uses the repository's collectSources and
  checkInventory functions and updates only existing source hashes/sourceCommit.
- The whole-job semantic pin in test-verification-workflow-guards.py was
  regenerated because replacing the Chromium command changed the reviewed job.
  Before: a7a1e93f83f12329c8b7be7c19673856f0a0849053461e277ddb4b344a8d67fc
  After:  60a0ef4b493391ea65f1a821c18a2ac861b025a3684007eaede8931b12a5637e

## Direct verification

Commands run from the repository root, with test concurrency capped at three:

    node --test --test-reporter=tap --test-concurrency=3 scripts/ci/install-playwright-chromium.test.mjs
    # tests 13
    # pass 13
    # fail 0

    bash -n scripts/ci/install-playwright-chromium.sh
    shellcheck scripts/ci/install-playwright-chromium.sh
    PASS: helper bash -n and shellcheck

    backend/node_modules/.bin/eslint -c scripts/agent-tool-eslint.config.mjs scripts/ci/install-playwright-chromium.test.mjs scripts/ci/refresh-runner-permission-hashes.mjs --max-warnings=0
    PASS: eslint both changed mjs files

    actionlint .github/workflows/marketing-ci.yml .github/workflows/ci-comprehensive.yml .github/workflows/code-quality-gates.yml
    PASS: actionlint changed workflows

    node scripts/ci/refresh-runner-permission-hashes.mjs --write
    PASS: refreshed only reviewed runner inventory source hashes and sourceCommit

    node scripts/check-agent-runner-permissions.mjs
    PASS: agent/runner inventory (42 sources, 28 agents, 2 MCP declarations, 4 runners)

    python3 -B scripts/test-verification-workflow-guards.py --selftest
    PASS: branch-protection verifier selftest (table-driven governance scenarios, real-YAML hostile reachability mutations, 105 PR-contract cases, and 25 maintenance-transaction cases over 39 files)

    python3 -B scripts/test-verification-workflow-guards.py
    PASS: verification workflow commands, triggers, bundle gates, and branch protection (42 files scanned; 7 comprehensive fail/pass scenarios)

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 6994 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test --test-concurrency=3 scripts/script-tests-registered.test.mjs
    ℹ pass 10
    ℹ fail 0

The workflow/runner guard batch, including local-actions-runner.test.mjs,
privileged-runner-rule.test.mjs, check-governance-bootstrap-source.test.mjs,
agent-runner-permissions.test.mjs and the workflow semantic tests, returned:

    ℹ tests 246
    ℹ pass 246
    ℹ fail 0

The fourteen additional Node suites naming changed script inputs returned:

    ℹ tests 343
    ℹ pass 343
    ℹ fail 0

The initial combined run exceeded its 600-second command limit while the
unchanged masterpiece runner suite was still executing. Its standalone retry
with `nice -n 10 node --test --test-concurrency=3 scripts/masterpiece/run-round.test.mjs`
completed successfully (after the memory guard):

    ℹ tests 54
    ℹ pass 54
    ℹ fail 0
    ℹ cancelled 0

The two repository-contract Jest files naming ci-local-gates.sh were selected
explicitly with --maxWorkers=3 (not the full backend suite):

    Test Suites: 2 passed, 2 total
    Tests:       4 passed, 4 total

    python3 -B scripts/test_brightpath_semgrep_rules.py
    PASS: Semgrep rule behavior + 57 live mutation proofs (receiver alias, cross-surface parseFloat, calendar-day exclusion, service-layer IDOR, raw-SQL injection sinks; INV-CONC-037 void-function $queryRaw)

## Mutation proof

Restoring --with-deps in marketing-ci.yml and rerunning the thirteen-test suite
returned exit 1 and the exact diagnostic:

    not ok 1 - every parsed local-runner workflow run step is free of root-only commands
    0: 'marketing-ci.yml: typecheck-and-build step 7: pnpm --filter marketing exec playwright install --with-deps chromium'

After restoring the helper call the same suite returned # pass 13 / # fail 0.
Additional deliberate guard removals/inversions failed selected tests:

    not ok 1 - class guard refuses every forbidden command for label, expression and matrix routing
    not ok 1 - runner image installs locked Playwright OS deps before the unchanged final USER
    not ok 1 - permission hash generator changes only provenance and refuses permission changes

All mutations were restored before the final full thirteen-test rerun.

## Governance handoff

All-workflow `actionlint` is an inherited red, not a claimed pass. It reports
SC2337 in backup-database.yml:100 and security.yml:111, and SC2126 in
nuclei-scan.yml:123. The same diagnostics were reproduced by running actionlint
on fresh copies of those three files obtained from `git show c658b4e071:<path>`.
`git diff --quiet c658b4e071 --` on the same three paths returned zero and:

    PASS: all three actionlint failure files are unchanged from c658b4e071

The explicit changed-workflow actionlint invocation above passes. These
unmodified workflow findings remain with their owners; no suppression was added.

OUT-OF-LANE: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md
Attach this enforcement to INV-SEC-087: local-runner job run steps may not
provision root-only OS packages; Chromium OS dependencies must be installed at
image build time using the lockfile's Playwright version; the unprivileged
browser helper must fail on missing installed headless-shell libraries.
The permitted path list excludes that specification, so no canonical clause was
hand-edited here. The owner must attach the rule and gate [65] test reference.

The requested fix/* branch conflicts with the repository's feature/*-only
short-lived branch rule. Work is on feature/runner-nosudo-steps-20261217.
