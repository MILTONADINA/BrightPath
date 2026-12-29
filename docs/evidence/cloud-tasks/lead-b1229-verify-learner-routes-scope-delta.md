# b1229 cloud re-check: learner routes school scope, delta, tenant and school scope (wanted now)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/learner-routes-school-scope-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `a5358cfff1`
> (dev `663dc5a435` merged); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-learner-routes-school-scope-r3-20261222` cut
> from that head, holding ONLY `docs/evidence/cloud-verify-learner-routes-school-scope-r3-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The earlier verdict on `c85ffb3d53` was FIX (ledger BM-148): a real fault
(`institution-stats.service.ts:99` spread the `students` filter into `student_pathway_selections.count`, a model without that relation) and one
MEDIUM (`secondary-subject-combination.service.ts:121`).

WHAT CHANGED; judge each, one line each in `criteria`, with file and line:
1. A `students` relation is declared on `student_pathway_selections` in `backend/prisma/schema.prisma`. The builder says the foreign key already
   exists, so no migration: check that against `supabase/migrations` (the only source of schema) and that the generated client and the migrated
   schema agree. The route-test double now refuses a filter the model lacks.
2. A registration takes only a combination of the learner's school or a shared one. BEHAVIOUR CHANGE: tenant-wide staff can no longer register a
   learner into another school's combination. Is that the right boundary, and does any existing flow need the old behaviour?
3. Milestone-progress and reading-assessment writes sent a bare date string to a DATE column, now a Date (found by the migrated-schema test on dev).
   The R76#5 pinned assertions moved from string to Date: is each a correction of a wrong pin, and is the stored date still the calendar date the
   user sent (no timezone shift)?
4. Six tenancy triage citations moved to current lines: lines only?
5. The sweep claims that of every model receiving the learner `students` filter only `student_pathway_selections` lacked the relation: find one it
   missed.

Stated: route spec 36 of 36 (red first: stats and the sibling combination; the combination mutant fails); repo-contract 7 of 7; related 76 suites
1923 passed. NOT done: a real-PostgreSQL run (PGlite only). Known red, not this piece: check-tenancy-invariants fails on 4 stale citations in files
the branch does not change. Run the route and repo-contract specs, `tsc`, `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, a sign-in or permission
bypass, or a route that refuses every legitimate caller), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message is one line starting with the verdict.
