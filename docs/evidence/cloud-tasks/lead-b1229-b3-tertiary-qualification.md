# b1229 cloud feature build: tertiary-qualification

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/feature/cloud-wave-c2-r2-fix2-joinfiles-20261222`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-tertiary-qualification`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: some of it may be on dev or a branch by now; check, and record instead of rebuilding):

- **J150** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Writer goes to university_qualification_facts, but readers on the same branch still query tertiary_lecturer_qualifications. Qualification fact screens and catalogue rows not written.
- **J151** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Writer goes to university_qualification_facts, but readers still query tertiary_delivery_providers. Screens and catalogue rows not written.
- **J152** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Backend writer exists; publish screen not written (partial screens on build-tertiary-university-governance-screens-registration 73be59fcd4); no release catalogue rows found; head verdict FIX.
- **J153** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Section policy screen not written; no release catalogue rows found; head verdict FIX.
- **J154** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Browse policy screen not written; no release catalogue rows found; head verdict FIX.
- **J155** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Writer goes to university_qualification_facts, but readers still query tertiary_achievement_evidence. Screens and catalogue rows not written.
- **J156** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Writer goes to university_qualification_facts, but readers still query tertiary_prerequisite_waivers. Screens and catalogue rows not written.
- **J157** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Waitlist policy screen not written; no release catalogue rows found; head verdict FIX.
- **J158** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Publish screen not written (current, draft, withdraw only on screens branch 73be59fcd4); no release catalogue rows found; head verdict FIX.
- **J159** (row branch `feature/cloud-wave-c2-r2-fix2-joinfiles-20261222@47d18b0f7c`, carrier none): Publish screen not written; no release catalogue rows found; head verdict FIX.

Also merge feature/build-tertiary-university-governance-screens-registration-20261229 (partial screens). Readers that still query the old tertiary_* tables: move them to the table the writer fills only if no stored row would be lost or changed; otherwise QUESTION.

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

Report `docs/evidence/cloud-reports/b1229-b3-tertiary-qualification-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
