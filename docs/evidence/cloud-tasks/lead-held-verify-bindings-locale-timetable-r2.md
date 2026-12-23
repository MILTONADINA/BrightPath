# b86 cloud verdict: locale-policy binding through the grant store, final head (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/bindings-locale-timetable-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `315695d5b2`
> (short form); otherwise stop and report (318cd10c7d and 8a2ae57436 are superseded). It is stacked on the reader `1f8c47a031`
> (`origin/feature/shared-capability-grant-reader-20261223`). Deliver ONE new branch
> `feature/cloud-verify-bindings-locale-timetable-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-bindings-locale-timetable-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Judge the non-generated diff `git diff 1f8c47a031...315695d5b2`.

The ruling: "the spec names a holder, bind it". Seven locale-policy routes (level create, supersede, in force; subject create,
supersede, archive, in force) now admit the school administrator's EXISTING role capability through the grant store
(`BP-ACADEMIC-LEVEL-001`, `BP-ACADEMIC-SUBJECT-001`: `first-school-role.catalogue.ts` about lines 205-206). No named grant is involved,
so its 74 route tests are green with the catalogue empty.

Each with its own line in `criteria`, with file and line:
1. For EACH of the seven routes: does its release catalogue entry really cite the requirement whose capability now admits it?
2. Is the school the PATH's school and the tenant the SESSION's (never a body value)?
3. Refused: sibling school, other tenant, ended or revoked role grant, a teacher, a label-only person, an impersonated session.
4. Did any route that was refused before become open to a role that should not have it (a finance or teacher role grant)?
5. The four list and by-id reads and the four privacy rows are untouched and still refused.

Run the route spec once. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
