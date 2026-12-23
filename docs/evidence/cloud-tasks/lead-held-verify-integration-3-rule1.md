# b86 cloud: RULE 1 REVIEW for integration 3, one pending requirement id (wanted now; the merge waits for it)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-integration-3-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `8d4a15fad7` (short form);
> otherwise stop and report (dev `c2d77b06ce` merged). Deliver ONE new branch `feature/cloud-verify-integration-3-rule1-20261222` cut from that
> head, holding ONLY `docs/evidence/cloud-verify-integration-3-rule1-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier. Small and specific: judge only what is named here.

## What

Wave n has four routes for publishing a progression policy (`GET` and `POST /api/v1/progression/policy-versions`, `GET :id`,
`POST :id/approve`). No register row describes that act (the `BP-PROGRESSION-*` rows are learner transitions), so the CTO ruled: catalogue them
under a PENDING requirement id, `BP-PROGRESSION-POLICY-001`, through the pending-registration list the supervisor set up (same shape as
`BP-EMPLOYMENT-HIRE-001`, judged SAFE): ledger BM-111, blocks main; the list is empty before main.

## Read exactly

- The list entry: `backend/src/release-catalogue/release-list-cites-registered-rows.repo-contract.test.ts` about lines 79-102.
- The four rows: `fragments/progression-policy.entries.ts` about lines 68, 74, 80, 85 (functions from line 15) and the inline copy
  `release-catalogue.entries.ts` about lines 6119-6200 (spread at about 6067).
- The tests: `fragments/progression-policy.entries.spec.ts` (real route: admitted outside a restricted runtime; refused in production, with an
  unknown marker and with an absent marker); the rule test, 18 of 18; `features/feature-22` about line 105 cites the id as pending registration.

THE JOINER WANTS YOU TO KNOW: the compiled enabled set for these routes is EMPTY (feature FR-005), so no runtime admits anyone today; the test's
admitting direction overrides that set (not a guard).

## Answer, by name

`rule1_review`: `SAFE` or `NOT SAFE` for the entry `BP-PROGRESSION-POLICY-001`, on these points, each its own line in `criteria`:
a. A release-restricted runtime, a production build, and a missing or unknown marker each refuse all four routes.
b. The pending id appears in no first-school list, no profile, register, receipt or signed file, and no release root would select these rows
   (check how release roots select rows, the practice root's `allowlist()` included).
c. The list is closed (any other unregistered id still fails the rule test): prove it with one throwaway id, then restore.
d. The rows' classifications (effect, tenancy, paging for the list) are truthful.
e. Does the admitting test prove anything real given the empty enabled set, or should it be worded "would admit"?

Report `verdict` (ACCEPT or FIX), `head`, `rule1_review`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message is one line:
SAFE or NOT SAFE by name, then the verdict.
