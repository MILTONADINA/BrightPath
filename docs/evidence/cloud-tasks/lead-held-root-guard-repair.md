# b86 cloud repair (first in the queue once PR 936 is on dev): the merged portal root guard

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-verify-wave-e-portal-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d3b0c1870963866c035476b91ef703cb7f94a9c6`; otherwise stop and report.
> Then, on your own branch, `git merge origin/dev`. `git merge-base --is-ancestor b8b70bf578 origin/dev` must succeed (pull request 936, the portal signed-out order repair); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-root-guard-fix1-20261222`; push only that branch; open no pull request; merge nothing into any other branch.
> Commit `docs/evidence/cloud-root-guard-fix1-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The verdict being repaired

`origin/feature/cloud-verify-root-guard-20261222`, `docs/evidence/cloud-verify-root-guard-report.json`: FIX with ONE finding,
F1. No permission bypass was found (criteria 1 to 3 pass).

F1: `apps/portal/src/tests/portal-navigation/administratorInvitation.trace.test.ts:12` is red on the merged tree and green on
wave E alone. J055 builds the path with two chained `.replace` calls
(`apps/portal/src/lib/api/identity/administrator-invitation-api.ts:33-37`); wave E's static scanner
(`apps/portal/src/tests/portal-navigation/screen-operations.mjs:43-53`) follows the first only. The request on the wire is
correct.

## Task

1. Failing test first: a planted caller with two or more chained `.replace` calls is read by the scanner as its operation.
2. Fix the SCANNER so it follows the chain (every caller, not this one). Do not weaken or skip the trace test, and do not
   change J055's request.
3. Merging dev with PR 936 into this tree may touch the root guard or `routes/ClosedScreenGate.tsx`: resolve so that BOTH the
   signed-out order gate and the merged guard hold, and say which lines you resolved. The merged guard is re-judged once, on
   your head, by a separate verifier.
4. Run both changes' journey tests, the 936 tests and every section of `scripts/ci-local-gates.sh` the changed portal files
   feed that needs no Docker; list each section's last line. No baseline or allow entry.

Report `verdict`, `red`, `green`, `conflicts_resolved`, `lane`, `commits`, `not_done`.
