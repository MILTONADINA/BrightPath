# b1229 cloud feature build: boarding-hr-screens

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/feature/q-wave-c2-boarding-hr-20261223`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-boarding-hr-screens`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: some of it may be on dev or a branch by now; check, and record instead of rebuilding):

- **J122** (row branch `feature/q-wave-c2-boarding-hr-20261223@c3efd09337`, carrier lane 8b): Writer and routes off dev; ACCEPT only for the earlier placement piece ce7639f460. Portal screen not written on any branch checked.
- **J123** (row branch `feature/q-wave-c2-boarding-hr-20261223@c3efd09337`, carrier lane 8b): Writer and routes off dev; ACCEPT only for the earlier placement piece ce7639f460. Portal screen not written on any branch checked.
- **J164** (row branch `feature/q-wave-c2-boarding-hr-20261223@c3efd09337`, carrier lane 8b): Controller is mounted, but no release catalogue rows or new screen for hr-assignments. The ACCEPT covers only the delta cb453be85a..c3efd09337.
- **J090** (row branch `feature/cloud-item-j090-fix1-20261222@e398eb7986`, carrier none): Boarding diet limits (replacing the dead medical_records table) not on dev; ACCEPT only for earlier a0529ec60a. Portal screen not written on any branch checked.
- **J125** (row branch `feature/cloud-wave-d-r2-fix2-20261222@c12d2ffb97`, carrier none): Membership writer exists, but the drafting authority is bound to DenyingCohortProfileLifecycleAuthority. Portal screen not written on any branch checked.
- **J126** (row branch `feature/cloud-b1229-locale-variant-route@a39435ba26`, carrier none): Route and operator authority are on the branch only (dev has neither). Portal screen not written on any branch checked.

J090 starts from feature/cloud-item-j090-fix1-20261222; J125 from feature/cloud-wave-d-r2-fix2-20261222; J126 from feature/cloud-b1229-locale-variant-route.

PERSISTENCE BAR (CTO 12-30). Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`.
Any finding on a table that is not already on origin/dev is yours: fix it by typed columns or child tables with row security, a non-null tenant_id, or
two tables. Never register it, never add a baseline or class entry; if you believe a table is truly platform-wide, say so in the report and leave it
for a review. No JSON column that code decides from, no nullable tenant_id.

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

Report `docs/evidence/cloud-reports/b1229-b3-boarding-hr-screens-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
