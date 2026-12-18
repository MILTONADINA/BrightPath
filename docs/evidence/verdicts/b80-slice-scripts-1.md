VERDICT: ACCEPT — no odd-index scripts/CI file lowers a floor, baseline or ratchet, makes a gate non-fatal, adds `|| true`, broadens workflow permissions or triggers, adds a hosted call without an explicit opt-in, or reads an exit code through a pipe; the two new exception lists are disclosed, closed and shrink-only.

- Commit reviewed: b655076481 (feature/b80-batch-20261218), compared with origin/dev using a three-dot diff
- Slice: `git diff --name-only origin/dev...b655076481 -- scripts/ .github/ .claude/ | LC_ALL=C sort`, files with a 0-based index where index % 2 == 1
- Files reviewed: 60 of 60 in the slice (121 files in total)
- Reviewer: scheduled cloud review, 2026-12-18, 10:43 to 10:50 UTC

## Findings (none blocking)

1. `scripts/script-tests-registered.test.mjs:334`: new exception entry. `FLOOR_MISMATCH_DEBT` exempts 3 files
   (portal-typecheck-baseline, scan-edge-unchecked-writes, shrink-only-ratchet) from the new
   cross-gate floor-agreement check (INV-VERIFY-062). This weakens nothing: the check is new. The list is
   disclosed, stale entries fail, and length is pinned at 3. Follow-up: these 3 workflow floors are still
   lower than ci-local-gates.sh until the CTO re-pins the gate-integrity governance hash.
2. `scripts/privileged-runner-rule.mjs:197`: new closed exception list. `MACOS_ROUTED_JOBS` moves 3
   non-privileged pull_request jobs out of `HOSTED_EXEMPTIONS` (ci-comprehensive#test, flutter-ci#analyze-and-test,
   performance#lighthouse) onto `vars.BP_MACOS_RUNNER`, which falls back to ubuntu-latest. Permissions and
   triggers are unchanged. Privileged or non-PR jobs, unlisted jobs and stale entries all fail. Effect: once
   the variable is set, PR code runs on a self-hosted macOS runner. Acceptable only because the repo
   accepts no fork PRs (CLAUDE.md branch topology); keep that precondition.
3. `.github/workflows/workflow-guard-tests.yml:190-196,209`: test floors were raised, none lowered
   (29→34, 42→54, 12→15, 7→9). `scripts/r122-verification-wiring.test.mjs` raises the
   DANGEROUS_BASH_TESTS floor from 185 to 275.
4. `scripts/check-grant-before-rls.mjs:673`: tightened. The JSON baseline ceiling may no longer exceed the
   in-code `BASELINE_CEILING` (0). The selftest covers this.
5. `scripts/check-supabase-advisor.mjs:23`: new hosted opt-in. The script refuses to run, exit 2, unless
   `BP_ALLOW_HOSTED_ADVISOR=owner`. The only CI caller (`schema-validation.yml`, an even-index file) sets the variable,
   so the advisor gate stays live. `scripts/hosted-project-guard.test.mjs` asserts this, and asserts that
   ci-local-gates.sh never opts in.
6. `scripts/sprint2_test.py:6`, `scripts/run-load-tests.sh:16`, `scripts/security-audit.sh:5`,
   `scripts/security/header-audit.sh:17`, `scripts/setup-monitoring.sh:20`,
   `scripts/verify-vercel-deployment.mjs:351`: these scripts now refuse hosted targets before
   any network call (`node … || exit $?` keeps the guard's status). verify-vercel picks the target with
   `lastIndexOf('--base-url')`, which matches parseCli's last-wins handling at :311.
7. `scripts/check-gate-mutation-proofs.mjs:161`: `--list-unproven` now credits sibling suites and
   `--self-test`. It is an inventory only: it exits 0, and no gate or workflow consumes it, so nothing
   loosens. Nit: `line.includes(suite)` would also credit a path that has the suite name as a prefix.
8. `scripts/shrink-only-ratchet.mjs:163`: `atomicReplace` now keeps the primary error (AggregateError)
   and still fails on a cleanup error. This is a behaviour fix, not a weakening.
9. `scripts/shared-ts-projection.mjs:132,196`: new fail-closed check that refuses stray files in the
   generated dir (INV-VERIFY-214).
10. `.github/workflows/code-quality-gates.yml:41,52-54`: changes `fetch-depth: 0` and removes `--depth` from
    the PR-base fetch. Permissions and triggers are unchanged. The digest was re-pinned with a reason at
    `scripts/test-verification-workflow-guards.py:244`, and `scripts/ci/runner-image-gate-tools.test.mjs`
    mutation-tests it.
11. `scripts/ops/runner/Dockerfile:101-121`: trivy 0.77.0 is SHA-256 pinned per arch and installed with
    `--no-same-owner`. A build-time check fails if a gate tool is missing. Not a finding.
12. New tests (`k14-reconciliation-freshness`, `g1-5-stale-examples`, `hosted-project-guard`,
    `runner-image-gate-tools`, `ci/setup-flutter`, `.claude/hooks/guard-dangerous-bash`): every test
    asserts a status or output. No skip, todo or bare-pass path was found.
13. Other files (cross-repo-contracts ×21, check-applied-schema-deps, check-behavioural-proofs,
    check-cross-surface-source-proofs, check-guard-preservation, check-mutation-score,
    check-override-runtime-compat, check-pr-spec-contract, check-release-authority-readiness,
    check-spec-traceability-duplicate-gates.test (one import), count-tables, cto-production-readiness-scan,
    loop-graph/run, migration-credential-scan, performance-baseline, production-verification,
    scan-unapplied-schema-deps, validate-schema): these are lint-only (unused imports or vars, `catch {}`,
    regex escapes). check-mutation-score replaced a destructure with `delete` but the assertion is
    unchanged. `sign-owner-receipt.py:196` re-pins the PROFILE-R2 digest; that pin's correctness was not
    re-derived here. `ci-local-gates-preflight.sh:211` adds a required-commit check.

## Not reached

- None. All 60 slice files were read at hunk level. Not done: the PROFILE-R2 pin in sign-owner-receipt.py
  was not recomputed, and no test suite was executed; this is a static diff review only.
