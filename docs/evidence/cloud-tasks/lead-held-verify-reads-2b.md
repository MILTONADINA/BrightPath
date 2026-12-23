# b86 cloud verdict: reads 2b, two picker reads, permission code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-reads-2b-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d74b0538dc` (short form);
> otherwise stop and report (it sits on dev `db162397a7`). Deliver ONE new branch `feature/cloud-verify-reads-2b-20261222` cut from that
> head, holding ONLY `docs/evidence/cloud-verify-reads-2b-report.json`; push only that branch; open no pull request; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Two new reads: `GET /academic/calendar-years` (`BP-ACADEMIC-CALENDAR-001`;
standalone root school only, as year create; newest first; keyset; max 100) and `GET /academic/staff-choices`
(`BP-ACADEMIC-ASSIGNMENT-001`; live staff ROWS of the school: id and display name only; name search; keyset; max 100).

Each with its own line in `criteria`, with file and line:
1. Tenant AND school predicates on every query.
2. The cursor is "looked up in scope: foreign = unknown = empty page": a cursor naming another tenant's or school's row answers exactly like
   one naming no row.
3. The name search: no injection, no wildcard that scans beyond the school.
4. `staff-choices` returns nothing personal beyond the display name, and excludes ended and soft-deleted staff.
5. An impersonated session and no grant are refused; and the admitting case runs the real guard chain with a grant-only holder (rules file).
6. "Standalone root school only" for years: what a school inside a group gets (refusal or empty), and whether that matches year create.
7. The two catalogue entries and their rows in the FR-007 pinned id map; no shrink-only list grew.
8. Rerun the 30 routed tests; two mutants (the school predicate on each read), one command each, restore (`git status --porcelain` empty).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or
permission bypass, or an admitting case that does not run the real guard chain), `follow_ups`, `not_done`. Your final message starts with the
verdict line.
