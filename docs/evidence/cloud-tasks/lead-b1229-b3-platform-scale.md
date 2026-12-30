# b1229 cloud feature build: platform-scale

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/dev`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-platform-scale`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: some of it may be on dev or a branch by now; check, and record instead of rebuilding):

- **P5-41** (row branch `feature/build-alumni-20261229@0c27bad99c`, carrier none): Release admission for the quiet-hours and feedback ports still refuses, outcome capability grants are empty, fund capabilities need a second factor nobody holds, and there are no portal screens.
- **P5-43** (row branch `none`, carrier none): Exam capability grants are deny-all on dev and the tertiary family fence refuses university routes; the tertiary-doors build has no pushed branch.
- **P5-44** (row branch `feature/cloud-b1229-institution-levels@1077b3ef6e`, carrier none): Institution model routes are grant-gated on dev; institution levels and org authorities (bfa95ade19) are not on dev; retained-path and custody grants are deny-all.
- **P5-45** (row branch `none`, carrier none): Platform admin and coverage routes still need the PLATFORM_ADMIN role label that no product path writes; the commercial-platform build has no pushed branch.

P5-45: platform admin and coverage routes admit a stored holder, not the PLATFORM_ADMIN role label.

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

Report `docs/evidence/cloud-reports/b1229-b3-platform-scale-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
