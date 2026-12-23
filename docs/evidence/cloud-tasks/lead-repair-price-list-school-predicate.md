# b86 cloud: price list: a school is billed for its own learners only

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-price-list-r3-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `d9c68165fb` (short form); if the branch has moved, run `git switch --detach d9c68165fb` first.
> Deliver ONE new branch `feature/cloud-price-list-r3-fix3-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-price-list-r3-fix3-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Repair this, and nothing else (money)

The offer for a school counts every current enrolment in the tenant (`supabase/migrations/20261223211003_platform_school_offer_repairs.sql`
about lines 47-51); the only guard refuses when another school is not archived, and archiving leaves enrolments open. So an archived
sibling school's learners are billed on the remaining school. Add the school predicate. Failing test first: two schools in one tenant,
one archived; the offer counts the remaining school's learners only. Do not edit the existing migration: add a new one. Do not apply
the row-security patch file. Run only that test and the price spec tests it touches, the type check and the two check scripts.

If you add a migration, name it after 20261223215000, one minute apart, and say the version in your report.
