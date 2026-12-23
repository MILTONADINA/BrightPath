# b86 cloud re-check: cohort derives class, the test-only delta (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `branch feature/cohort-derives-class-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `ad8866e5cd` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-cohort-derives-class-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-cohort-derives-class-delta-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Over `55a31414d2` (the section links commit, judged by another session): ONE test-only commit, no product code. Confirm that with `git diff
--stat 55a31414d2 ad8866e5cd`. The FIX on `e287477774` was a red unit test (`sync-helper.service.spec.ts:405`,
`tx.classes.findFirst is not a function`).
1. The transaction double now answers `classes.findFirst` as the database does (is it no kinder?); a new case: an offline delete of a derived class
   is refused and writes nothing.
2. `v1-effect-fence.G2-6.spec.ts` was red from the link routes of `55a31414d2`: fixed by PINNING the two link writes (the publication among the
   in-service decided routes): a pin move: say whether the two routes are classified truthfully there, in `pin_ruling`.
59 of 59 with the sync spec. STILL RED, named, owned by the join: `production-mode-admission-census.spec.ts`, 3 cases ("missing build operation
`enrolment.cohort_section_link.draft`") until `operation-catalogue.json` and the census matrix are regenerated. Related run: 18 changed source
files, 254 unit specs: 252 passed plus those two; repo-contract 54 of 54. Run the sync, G2-6 and derive specs.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `pin_ruling`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
