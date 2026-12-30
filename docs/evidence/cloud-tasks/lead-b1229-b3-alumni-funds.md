# b1229 cloud feature build: alumni-funds

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/feature/build-alumni-20261229`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-alumni-funds`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: some of it may be on dev or a branch by now; check, and record instead of rebuilding):

- **J173** (row branch `feature/build-tertiary-alumni-policy-screens-20261229@a2ee155470`, carrier none): Writer is on dev; route and quiet-hours tab are on the branch with no tests or way in. Release admission port still refuses (signed release needed).
- **J174** (row branch `feature/build-tertiary-alumni-policy-screens-20261229@a2ee155470`, carrier none): Writer and controller are on dev; screen has no tests or way in; port admission is separately on cloud-b1229-b2-alumni 53d6cc033e.
- **J175** (row branch `feature/build-alumni-20261229@454cd938b0`, carrier none): Reverted from dev by e5cd19f4f0 (gate 72), so a plain merge of the old finance branch brings nothing back. Branch has no tests, screen or regenerated clients, and fund capabilities have no holder.
- **J176** (row branch `feature/build-alumni-20261229@454cd938b0`, carrier none): Writer is on dev; route is on the branch without tests or screen. Release admission refuses all (legal answer or signature).
- **J177** (row branch `feature/build-alumni-20261229@454cd938b0`, carrier none): Evidence routes are on the branch without tests, withdraw or screen; receipt reader and release admission refuse; register cells pending legal review (LB-06).
- **J178** (row branch `feature/build-alumni-20261229@454cd938b0`, carrier none): Evidence routes are on the branch without tests, withdraw or screen; admission refuses; LB-06 legal review.
- **J179** (row branch `feature/build-alumni-20261229@454cd938b0`, carrier none): Evidence routes are on the branch without tests, withdraw or screen; admission refuses; LB-06 legal review.
- **J181** (row branch `dev`, carrier none): Writer and alumni/me visibility routes are on dev; no portal screen calling them found. Main also lists it as needing a legal answer or signature.
- **J182** (row branch `dev`, carrier none): Writer and alumni/me grant routes are on dev; no portal screen calling them found. Main also lists it as needing a legal answer or signature.

Legal answers: the most protective PROVISIONAL default, admission stays refused where a signature is needed. Gate 72 reverted J175 from dev once (commit e5cd19f4f0): do not edit the check.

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

Report `docs/evidence/cloud-reports/b1229-b3-alumni-funds-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
