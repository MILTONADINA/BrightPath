# b86 cloud re-check: portal enrolment, repaired head

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-portal-enrolment-fix1-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-portal-enrolment-fix1-recheck-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-portal-enrolment-fix1-recheck-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier. You wrote none of this work. Change no product file; a file mutated in place
for a proof is restored exactly, and `git status --porcelain` shows only your report. LIMITED re-check of exactly these.

## The fixed list, each with its own line in `criteria`

1. The learner list has an explicit school predicate; a second school's learners in the same tenant are not listed; the test
   fails without it; a caller-named school the caller may not read is refused.
2. The piece reads enrolments through the one read helper (`616c58c53f`), writes nothing beside it, moves and backfills no
   row.
3. Gate [36] is green because the test drives product code, and [99] because the inventory was generated (re-run the
   generator: no diff).
4. The report's statement about [51], [68], [89] on dev itself: check it.
5. The piece's own tests and every no-Docker gate section its files feed; each last line.

A new finding blocks only if money is wrong, a tenant or school boundary is crossed, or sign-in or permissions are
bypassed; the rest go under `follow_ups`. Report `verdict` (ACCEPT or FIX), `head`, `gates_on_head`, `criteria`,
`findings`, `follow_ups`, `not_done`. Your final message starts with the verdict line.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
