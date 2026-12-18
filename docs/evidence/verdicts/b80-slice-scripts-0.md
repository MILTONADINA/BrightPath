VERDICT: ACCEPT — no reviewed hunk lowers a floor, baseline or ratchet, makes a gate non-fatal, adds `|| true`, a skip or an exception, broadens workflow permissions or triggers, or reads an exit code through a pipe; the three notes below are non-blocking.

# b80 slice review: scripts/.github/.claude, even indices

- Range: `git diff --name-only origin/dev...b655076481 -- scripts/ .github/ .claude/ | LC_ALL=C sort` (121 files)
- Slice: 0-based index % 2 == 0 (61 files)
- Files reviewed: 61 of 61. Each diff hunk was read; test files were read for assertion presence and network reach.
- Reviewed at: 2026-12-18 ~10:45 UTC, by an automated scheduled reviewer. It only read the diff; it ran no gates.

## Red-flag checks (all clear)

- Floors only go up in scripts/ci-local-gates.sh: 9→12, 4→32, 185→275 (dangerous-bash count),
  7→9, 24→26, 15→16, 42→54, 2→27, 3→6, 5→17, 7→16, 10→15. The registration floors in
  scripts/run-governance-bootstrap-proof.mjs also go up: 29→34, 99→105, 10→25. Nothing was lowered.
- New gates are fatal (`fail=1`): [15c] scripts lint (scripts/ci-local-gates.sh:998-1011), hosted-project-guard,
  k14 freshness, g1-5, runner-image-gate-tools, and the workspace dev-dependency audit (scripts/ci-local-gates.sh:3017-3038).
- Exit codes: the [15c] status comes from command substitution (scripts/ci-local-gates.sh:1005-1006). The dev audit
  status is taken directly after a redirect, not a pipe (scripts/ci-local-gates.sh:3026-3027).
- No added `|| true`, skip, todo or exception entry was found in any reviewed hunk. scripts/workspace-dev-audit-gate.test.mjs
  asserts the gate block has no `|| true` and no `--prod`, and that an unreachable registry fails closed.
- The deletions in check-migration-rls.mjs, scan-capped-result-completeness.mjs, check-runtime-errors.js,
  cto-production-readiness-scan-fast.js, quick-verification.js and others are lint-driven dead code.
  At b655076481, `git grep` finds no remaining reference to the removed identifiers. `finalInitialJSPass` is still
  declared in its inner scope (quick-verification.js:153). `clauseFieldValues` is still re-exported.
- New tests assert (counts of `assert` lines added): lint-node-scripts-gate 14, privileged-runner-rule 27,
  sign-owner-receipt 13, workspace-dev-audit-gate 17, count-tables 4, operation-catalogue 3, shared-ts-projection,
  and shrink-only-ratchet. None can pass without an assertion.
- Hosted reach now needs an explicit opt-in: scripts/hosted-project-owner-guard.mjs (new) refuses any non-loopback target unless
  BP_ALLOW_HOSTED_PROJECT=owner, and refuses an empty target too. It is wired in before any network or file write in extract-cert-pin.sh:43,
  security/api-probe.sh:17, security/run-all-security-tests.sh:55, verify-deployment.sh:10 and sprint4_test.py:7.
- No workflow `permissions:` or `on:` block was changed.

## Findings (non-blocking)

1. .claude/hooks/guard-dangerous-bash.mjs:779 — `runsHostedSupabase` returns false for any `pnpm` invocation that is
   not `exec` or `dlx`. So `pnpm supabase db push --linked` (pnpm runs a bin directly) is not denied. Neither is
   `node check-supabase-advisor.mjs` run from inside scripts/ (the :790 regex needs a `scripts/` prefix), nor
   `yarn dlx` / `bunx`. The advisor script has its own env opt-in, but bare `supabase` CLI calls through those
   routes do not. This is a gap in a new defence-in-depth guard, not a regression. Suggested fix: treat
   pnpm's first non-option argument as the executable, and match the advisor script by basename.
2. .github/workflows/schema-validation.yml:178 — the workflow hardcodes `BP_ALLOW_HOSTED_ADVISOR: owner`. The job already
   reached the hosted project before this change (link step + SUPABASE_ACCESS_TOKEN, same-repo PRs/push/dispatch
   only), so its reach is unchanged. The opt-in is now the workflow file itself, not a human step. Record this
   under INV-SEC-270 as the accepted CI exemption.
3. .github/workflows/ci-comprehensive.yml:170 and .github/workflows/flutter-ci.yml:39 — the PR jobs `test` and
   `analyze-and-test` can now be placed on a self-hosted macOS runner through `vars.BP_MACOS_RUNNER`. They fall back to
   ubuntu-latest while that variable is unset. Permissions and triggers are unchanged, and the repository takes no fork PRs. TZ=UTC is pinned.
   The routing is checked by MACOS_ROUTED_JOBS in privileged-runner-rule (an odd-index file, outside this slice).

## Files not reached

None. All 61 files in the slice were reviewed. The 60 odd-index files are outside this slice.

## Slice (index: file)
- 0: .claude/hooks/guard-dangerous-bash.mjs
- 2: .github/workflows/ci-comprehensive.yml
- 4: .github/workflows/flutter-ci.yml
- 6: .github/workflows/schema-validation.yml
- 8: scripts/add-error-states-v2.mjs
- 10: scripts/check-attendance-day-resolution.mjs
- 12: scripts/check-browser-supabase-zero-witness.mjs
- 14: scripts/check-endpoint-dto-binding.mjs
- 16: scripts/check-governance-bootstrap-source.test.mjs
- 18: scripts/check-grant-before-rls.test.mjs
- 20: scripts/check-migration-rls.mjs
- 22: scripts/check-new-table.mjs
- 24: scripts/check-portal-money-currency.mjs
- 26: scripts/check-prisma-applied-native-types.mjs
- 28: scripts/check-runtime-errors.js
- 30: scripts/check-spec-traceability.mjs
- 32: scripts/check-web-mui-only.mjs
- 34: scripts/ci-local-gates.sh
- 36: scripts/ci/setup-flutter.sh
- 38: scripts/convert-styles.cjs
- 40: scripts/count-tables.test.mjs
- 42: scripts/cross-repo-contracts/assets--FR-009.stock-projection-backfill.test.mjs
- 44: scripts/cross-repo-contracts/audit--platform-audit-fr-004-fr-007.test.mjs
- 46: scripts/cross-repo-contracts/auth--web-credentials--fr-012-refresh-cas-terminal-fence.test.mjs
- 48: scripts/cross-repo-contracts/clinical-billing--clinical-billing.FR-008.test.mjs
- 50: scripts/cross-repo-contracts/common--fr-016-fr-017-pin-policy.test.mjs
- 52: scripts/cross-repo-contracts/common--graph-provider-custody-acceptance.test.mjs
- 54: scripts/cross-repo-contracts/common--workflow-contract--FR-004.transition-record.test.mjs
- 56: scripts/cross-repo-contracts/export--cohort-export-us-52-3-fr-011-fr-018.test.mjs
- 58: scripts/cross-repo-contracts/finance-adjustments--legacy--FR-009.legacy-currency.test.mjs
- 60: scripts/cross-repo-contracts/grades--FR-006.grade-max-exact.test.mjs
- 62: scripts/cross-repo-contracts/identity--identity-FR-012-US-21.8-propagation.test.mjs
- 64: scripts/cross-repo-contracts/institution-rules--institution-rules-sc-004.test.mjs
- 66: scripts/cross-repo-contracts/queues--scale-job-dead-letter.pglite.test.mjs
- 68: scripts/cross-repo-contracts/staff--us-17-1-payroll-separation.test.mjs
- 70: scripts/cross-repo-contracts/tenancy-lifecycle--tenancy-acceptance.FR-001.test.mjs
- 72: scripts/cto-production-readiness-scan-fast.js
- 74: scripts/extract-cert-pin.sh
- 76: scripts/generate-operation-catalogue.mjs
- 78: scripts/hosted-project-owner-guard.mjs
- 80: scripts/lint-node-scripts-gate.test.mjs
- 82: scripts/masterpiece/reachable_files.json
- 84: scripts/operation-catalogue.test.mjs
- 86: scripts/owner-signing-fixture.mjs
- 88: scripts/prefix-unused-params.mjs
- 90: scripts/privileged-runner-rule.test.mjs
- 92: scripts/quick-verification.js
- 94: scripts/run-governance-bootstrap-proof.mjs
- 96: scripts/scan-capped-result-completeness.mjs
- 98: scripts/scan-unbounded-materialization.mjs
- 100: scripts/security-audit.js
- 102: scripts/security/api-probe.sh
- 104: scripts/security/run-all-security-tests.sh
- 106: scripts/setup_admin_dashboard.mjs
- 108: scripts/shared-ts-projection.test.mjs
- 110: scripts/shrink-only-ratchet.test.mjs
- 112: scripts/sign-owner-receipt.test.mjs
- 114: scripts/sprint4_test.py
- 116: scripts/unzipper-reachability.test.mjs
- 118: scripts/verify-deployment.sh
- 120: scripts/workspace-dev-audit-gate.test.mjs
