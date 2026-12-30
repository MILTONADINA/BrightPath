# b1229 cloud feature build: first-school-ways-in

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/dev`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-first-school-ways-in`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: some of it may be on dev or a branch by now; check, and record instead of rebuilding):

- **P1-7** (row branch `feature/cloud-b1229-grade-first-publish@1d74edbf17`, carrier none): Grade entry (/grades/class-entry) still asks a typed Assessment ID on dev; no list of the teacher's own assessments. The branch reports itself PARTIAL.
- **P1-3** (row branch `feature/cloud-b1229-class-section-create@6b86994737`, carrier lane 8b): The class-section write route is only in lane 8b. A grant-only administrator still meets typed ids on the calendar and cohort screens (audit of 12-29), and no end-to-end learner batch with enrolment is shown.
- **P1-20** (row branch `none`, carrier none): Only a sandbox Resend transport is on dev, and a release-restricted runtime refuses it; no release-runtime mail path is seen. A live Resend account, key and recorded delivery are also owed.

P1-3: branch feature/cloud-b1229-pickers-cohort-assignment already builds the calendar and cohort pickers (and lane 8b has the class-section route): merge it, build only what it leaves. P1-7: feature/cloud-b1229-grade-first-publish (d2b25a4eda, in join lane 8o) is the start. P1-20: release mail path behind configuration, off by default, no secret.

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

Report `docs/evidence/cloud-reports/b1229-b3-first-school-ways-in-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
