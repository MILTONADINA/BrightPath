# b86 cloud repair: tenant-delete finance trigger, round 2: gate section [36]

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-tenant-delete-finance-trigger-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `b64bb7e9ad06501a73939f5deeef22c0252bb977`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-tenant-delete-finance-trigger-fix2-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-tenant-delete-finance-trigger-fix2-report.json` on it. Nothing is admitted, enabled or activated.

RECHECK-ONLY: sections [36], [43] and [44] of `scripts/ci-local-gates.sh` pass on this head with no baseline, allow or exception entry added; the piece's own tests pass with no expectation weakened; `supabase/migrations` is unchanged from the base.

## The finding (the only thing to repair; this is the last repair round)

The piece failed at the join: section [36] is red from its own test, `1 backend suite(s) reach no product:
backend/src/platform/finance-generation-tenant-removal.repo-contract.test.ts`.

## What to do

1. Run section [36] as the script runs it and keep the failing line. Read the checker to learn what "reaches product" means.
2. Make that test reach product code as [36] requires: it must exercise the shipped code the piece is about, not only name
   it (an unused import that only satisfies the scanner is not a repair). The test still fails without the piece's change:
   prove it by removing the change once.
3. Keep section [43] green. Add NO baseline, allow or exception entry; change no gate script; do NOT touch
   `supabase/migrations` (the real-database sections [17] and [60] are green on the joined head and carry over only if it
   is unchanged).
4. Run [36], [43] and [44] and keep each last line; run the piece's own tests.

## Lane

- `backend/src/platform/finance-generation-tenant-removal*`

`backend/src/platform/finance-generation-tenant-removal*` and your report file. Nothing else.

## Report

Commit the report: verdict DONE or PARTIAL, the failing and passing lines of [36], the last lines of [43] and [44], the
red line with the change removed, `commits`, `not_done`.
