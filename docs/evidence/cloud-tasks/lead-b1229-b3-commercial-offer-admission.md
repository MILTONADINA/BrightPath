# b1229 cloud feature build: commercial-offer-admission

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/feature/cloud-b1229-b2-operator-and-release-authority` (15a8b56ab5); FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-commercial-offer-admission`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

READ FIRST: `git show origin/feature/cloud-verify-b1229-q-first-school-activation-45d3a3:docs/evidence/cloud-verify-b1229-q-first-school-activation-45d3a3-report.json`
(ledger BM-270 was a HIGH on exactly these routes; do not reproduce it).

BUILD ONLY this (CTO ruling 12-29 23:06; opens P1-57 and P5-45): `CommercialOfferController` also admits the holder of the STORED operator grant for
that exact capability, with second factor, a live grant, and two different people for draft and approval, as `PlatformOperatorGrantGuard` does.
The present guard and the role path stay as they are; NOTHING is removed from the class.

SECOND, same area (CTO 23:13; lane 8j left this piece out): plain-merge `a16d37be88` (platform administrator invitation revoke) and fix the one line
that kept it out: `platform-administrator-invitation-lifecycle.helper.ts:42` must use `holdsLivePlatformOperator`. Report it as built.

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

Report `docs/evidence/cloud-reports/b1229-b3-commercial-offer-admission-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
