# b1229 cloud feature build: security-ops

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/feature/q-wave-b-20261223`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-security-ops`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: some of it may be on dev or a branch by now; check, and record instead of rebuilding):

- **J129** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Writer and routes off dev, and drafting needs a SECURITY_CAPABILITY_GRANTS source that no branch binds. Portal screen not written on any branch checked.
- **J130** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Appointment writer under a school-named approver is off dev. Portal screen not written on any branch checked.
- **J131** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Writer and routes off dev, and drafting needs a SECURITY_CAPABILITY_GRANTS source that no branch binds. Portal screen not written on any branch checked.
- **J132** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Routes are behind SecurityOperationsCapabilityGuard and no branch binds SECURITY_CAPABILITY_GRANTS, so every call refuses. Portal screen not written on any branch checked.
- **J133** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Routes are behind SecurityOperationsCapabilityGuard and no branch binds SECURITY_CAPABILITY_GRANTS, so every call refuses. Portal screen not written on any branch checked.
- **J134** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Lifecycle exists, but SECURITY_PLATFORM_OPERATORS is bound to the refusing source, so nobody can draft or publish.
- **J140** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Publication writer off dev; dev only has a read page for evidence, no publishing screen seen.
- **J169** (row branch `feature/q-wave-b-20261223@86a1d20a41`, carrier none): Delivery approver port is not bound (refuses); no release catalogue rows found on this head.

Lane 8l carries wave b; base on that branch and keep its J131 and J203 versions.

HOW. Per item: read origin/dev and the row's branch first; continue a partial branch by a plain merge; never write a second build of a thing that
exists. A missing part that is only a join, a signature, Docker or a recording: record it, build nothing. Write the code, make the type check pass
(backend `tsc --noEmit`; the portal or package you touched too), commit and push after EACH item. Backend services stay at 200 lines or fewer,
controllers at 150, portal files at 300 (a required check): check that before your last push. An item that takes more than about 15 minutes of
stuck product work leaves with one line why. Keep migration names; no number of your own for a new one: say `QUESTION:` how many you need.

THE CODE KEEPS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source refuses);
every query carries the tenant predicate and the school or resource predicate; validated DTOs; lists paginated; a NEW operation cites its own
pending requirement id (BM-242 paragraph of the rules file), catalogue entry disabled, on no release list; APPEND only to shared catalogue files.
Each item reachable from the menu with no typed id. No requirement register, release profile, enabled-screens or receipt edit; no gate, baseline,
workflow or protected file edit; no `as any`. A change to a money rule or to existing stored rows: do not make it, write `QUESTION:`. The
repository is public: no secret or personal data; never read .env or settings files.

Report `docs/evidence/cloud-reports/b1229-b3-security-ops-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
