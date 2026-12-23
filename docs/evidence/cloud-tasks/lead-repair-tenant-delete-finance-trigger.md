# b86 cloud repair: tenant-delete finance trigger, gate section [43]

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-tenant-delete-finance-trigger-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `ee6f4088d1047ff4350701394b983747bcf2438e`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-tenant-delete-finance-trigger-fix1-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-tenant-delete-finance-trigger-fix1-report.json` on it. Nothing is admitted, enabled or activated.

RECHECK-ONLY: section [43] of `scripts/ci-local-gates.sh` passes on this head with no baseline, allow or exception entry added; the piece's own tests still pass and no expectation changed.

## The finding (the only thing to repair)

The piece was ACCEPTed but cannot merge: section [43] of `scripts/ci-local-gates.sh` is red from the piece itself,
`TABLE removal_probe, defined in NO migration` (`backend/src/platform/finance-generation-tenant-removal-pglite-runner.mjs`,
line 400 and the `CREATE TABLE removal_probe` near line 426: a probe table the test runner creates for itself).

## What to do

1. Run section [43] as the script runs it, on this head, and keep the failing line.
2. Change the TEST RUNNER so that the scanner no longer sees a shipped table (read the scanner to learn what it reads; for
   example the probe is not spelled as a table the shipped code queries). The test must still observe the same thing and
   still fail without the piece's change: prove it by removing the change once.
3. Add NO baseline, allow-list or exception entry, and change no gate script.
4. Run section [43] again and keep the passing line; run the piece's own tests.

## Lane

- `backend/src/platform/finance-generation-tenant-removal*`

`backend/src/platform/finance-generation-tenant-removal*` and your report file. Nothing else.

## Report

Commit `docs/evidence/cloud-tenant-delete-finance-trigger-fix1-report.json`: verdict DONE or PARTIAL, `spec_map` (criterion, clause, test, red line, green line, code), `commits`,
`changed_assertions`, `owner_must_add`, `not_done`.
