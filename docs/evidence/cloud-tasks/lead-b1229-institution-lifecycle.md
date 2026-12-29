# b1229 cloud build: institution-lifecycle

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: current `origin/dev`, NOT the base the rules file names; it must contain `92109e27c2` (check with `git merge-base --is-ancestor`; if not,
> stop and report). Deliver ONE new branch `feature/cloud-b1229-institution-lifecycle`; push only that branch; open no pull request. Commit
> `docs/evidence/cloud-reports/b1229-institution-lifecycle-report.json` on it. Call no MCP tool.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names.

Item 44 follow-on. Read `docs/evidence/cloud-reports/b1229-grants-institution-report.json` on dev first. Build the lifecycle routes that are deny-all today (`backend/src/tenancy-lifecycle/tenancy-lifecycle.module.ts`, retained-path and custody-exception grant ports). Retention periods are counsel's: a port whose policy refuses before any grant is asked stays refused; report it, do not invent a period.
Admitting cases go over the real route with the real guard chain and stored `access_grants` rows only; another school's holder is refused. Add the
portal screen way-in that opens these routes (never edit `apps/portal/src/release/enabled-screens.ts`, a release profile, the requirement register
or receipts).
The repository is public: report a weakness by id and file, never with exploit steps.
If a change would alter stored rows, a money rule, or a gate, baseline or workflow, say `QUESTION:` with it and continue with the rest.

Report: `verdict` (DONE or PARTIAL), `items`, `spec_map`, `migrations`, `changed_assertions`, `join_steps`, `owner_questions`, `commits`,
`not_done`. Your final message is one line starting with the verdict.
