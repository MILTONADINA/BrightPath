# b86 cloud verdict: section list and link names, tenant and school scope (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cohort-derives-class-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `0cdc614adf` (short
> form); otherwise stop and report. Judge ONE commit: `git diff ad8866e5cd..0cdc614adf`. Deliver ONE new branch
> `feature/cloud-verify-cohort-section-options-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-cohort-section-options-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

It adds `GET /api/v1/enrolment/schools/:organizationId/cohort-section-links/section-options?cohort_version_id=&cursor=&limit=` (the enrolment
capability at the path school; active sections of THAT school in the cohort version's academic year; keyset, max 100, pagination `LIVE_KEYSET`);
the link list now carries `cohort_name` and `class_section_name` and declares `LIVE_KEYSET`; a fourth catalogue row, DISABLED, under
`BP-ENROLMENT-CREATE-001`, with its authority row and counts (3248 compiled, 176 typed, 126 tenant routes, `SchoolCapabilityGuard` 44).

Each with its own line in `criteria`, with file and line:
1. Tenant AND school predicates on the options read and on the two names: a cohort version or section of another school or tenant is refused or
   absent with no existence leak; `cohort_version_id` in the query is checked against the path school.
2. The cursor is scoped: a cursor from another school or another query is refused.
3. Names are never resolved across schools.
4. The DISABLED row is refused in a production build (note: it is one more row under that requirement, for the selector finding BM-147).
5. Three new route cases failed first; link tests 15 of 15; censuses and link specs 1044 pass; G3.3 188 of 188; the one known red is
   `production-mode-admission-census` (3 cases) until the join regenerates.
Also run sections `[36]`, `[43]` and `[44]` on the head merged with current `origin/dev` and report their last lines.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `ratchets`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or
permission bypass), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
