# b86 cloud repair: attendance effective mark, the correction that can be missed

> CLOUD FORM (CTO, 2026-12-23, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-attendance-effective-mark-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `ce107d32b1`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-attendance-effective-mark-fix1-20261222`; push only that
> branch; open no pull request; merge nothing. Commit `docs/evidence/cloud-attendance-effective-mark-fix1-report.json` on it. Call no MCP tool.

RECHECK-ONLY: the bulk entry path sees every requested entry's correction, whatever the number of registers and learners.

## Repair this, and nothing else (F1 of the verifier)

`origin/feature/cloud-verify-attendance-effective-mark-20261222:docs/evidence/cloud-verify-attendance-effective-mark-report.json`, F1:
`attendance-entry-transaction.helper.ts` (about lines 50-64) looks up prior marks for every requested register crossed with every
requested learner with `take: 500` and no `orderBy`. Above 500 rows a requested entry can be left out and its correction is never seen.
Ask for exactly the requested pairs, or page through every row; never silently drop one. Failing test first with more than 500
crossed rows where the corrected entry is the one left out. Run only that test, the type check and the two check scripts.
