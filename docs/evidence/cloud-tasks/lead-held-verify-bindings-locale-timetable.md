# b86 cloud verdict: first binding against the shared grant reader (locale and timetable, J049, J050) (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/bindings-locale-timetable-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `318cd10c7d`
> (short form); otherwise stop and report. It is stacked on the reader `1f8c47a031` (`origin/feature/shared-capability-grant-reader-20261223`).
> Deliver ONE new branch `feature/cloud-verify-bindings-locale-timetable-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-bindings-locale-timetable-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Judge the non-generated diff `git diff 1f8c47a031...318cd10c7d`. The piece's
own report is `docs/evidence/bindings-locale-timetable-report.json`. It binds the locale-policy permission source
(`locale-policy.module.ts`, about line 37) to `requireSchoolCapability` / `holdsCapability` for `academic.level.write` and
`academic.subject.write`.

By design 5 of its 22 route tests are red on this head: the reader answers only for ids in
`backend/src/auth/role-grants/school-capability.catalogue.ts`, which ships empty and is filled by the issue route's branch. The builder
proved 22 of 22 with the two ids added in the working tree only.

Each with its own line in `criteria`, with file and line:
1. The binding passes the school of the REQUEST's resource (never one from the body) and the real actor.
2. Impersonation is refused.
3. Refused: sibling school, other tenant, ended grant, revoked grant, no grant, and an administrator without a named grant.
4. With the catalogue empty, NOTHING is admitted.
5. Was any other caller of that source changed, or left reading the old source?
6. Repeat the proof yourself: add the two ids in the working tree ONLY, run the route spec, give the counts, then restore
   (`git status --porcelain` empty before you write the report). Never commit that edit.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or
permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
