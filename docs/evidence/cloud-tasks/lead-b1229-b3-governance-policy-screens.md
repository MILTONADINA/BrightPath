# b1229 cloud feature build: governance-policy-screens

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/dev`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-governance-policy-screens`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

HELD until main says the governance join is on dev. BUILD ONLY this: J018 J019 J150 to J159 (registration, qualification and research policies).
Port ONLY the screens of `origin/feature/build-tertiary-university-governance-screens-registration-20261229` (73be59fcd4) and
`origin/feature/build-tertiary-university-governance-screens-research-20261229` (8f97626834) onto dev (those branches sit on the unrepaired base).
Missing: a route that lists drafts (a second person publishes without typing an id), a route that lists programme keys, the capabilities the server
emits, stored grants for drafter and publisher. `feature/cloud-b1229-item-research-grants` may already do J018 J019: check.
Use the patterns dev has (`school-capability.catalogue.ts`, `pending-route-admissions.ts`, `route-admission-publication.helper.ts`): add no second one.
Admit only by a LIVE STORED grant at the acting school; a drafter never approves their own draft. First check origin/dev and the pushed branches
(portal-tvet, admissions, alumni) for any part that exists, and drop that part.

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

Report `docs/evidence/cloud-reports/b1229-b3-governance-policy-screens-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
