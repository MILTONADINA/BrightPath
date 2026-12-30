# b1229 cloud feature build: alumni-evidence-finish

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-alumni-evidence-finish`; push only that branch; open no pull request; merge nothing into dev;
> no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: check dev and the pushed branches, and record instead of rebuilding):

- **J175** (row branch `feature/build-alumni-20261229@454cd938b0`): Reverted from dev by e5cd19f4f0 (gate 72), so a plain merge of the old finance branch brings nothing back. Branch has no tests, screen or regenerated clients, and fund capabilities have no holder.
- **J176** (row branch `feature/build-alumni-20261229@454cd938b0`): Writer is on dev; route is on the branch without tests or screen. Release admission refuses all (legal answer or signature).
- **J177** (row branch `feature/build-alumni-20261229@454cd938b0`): Evidence routes are on the branch without tests, withdraw or screen; receipt reader and release admission refuse; register cells pending legal review (LB-06).
- **J178** (row branch `feature/build-alumni-20261229@454cd938b0`): Evidence routes are on the branch without tests, withdraw or screen; admission refuses; LB-06 legal review.
- **J179** (row branch `feature/build-alumni-20261229@454cd938b0`): Evidence routes are on the branch without tests, withdraw or screen; admission refuses; LB-06 legal review.

FINISH feature/cloud-b1229-b3-alumni-funds (ffa8f61f6b, PARTIAL, its session ended): plain merge it and build what its report lists as missing. Close the FIX findings on origin/feature/cloud-verify-b1229-q-* about the alumni branches that touch these items. J181 and J182 are NOT yours.

PERSISTENCE BAR (CTO 12-30). Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`.
Any finding on a table that is not already on origin/dev is yours: fix it by typed columns or child tables with row security, a non-null tenant_id, or
two tables. Never register it, never add a baseline or class entry; if you believe a table is truly platform-wide, say so in the report and leave it
for a review. No JSON column that code decides from, no nullable tenant_id.
HOW. Per item: read origin/dev and the row's branch first; continue a partial branch by a plain merge; never write a second build of a thing that
exists. A missing part that is only a signature, Docker or a recording: record it, build nothing. Write the code, make the type check pass, commit and
push after EACH item. Backend services 200 lines or fewer, controllers 150, portal files 300. LAST STEP: merge the then-current `origin/dev` and list
conflicts left. NEVER regenerate the Dart client (done once on dev). Keep migration names; for a new one say `QUESTION:` how many you need.

THE CODE KEEPS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source refuses);
every query carries tenant and school or resource predicates; validated DTOs; lists paginated; a NEW operation cites its own pending requirement id
(BM-242), catalogue entry disabled, on no release list; APPEND only to shared catalogue files. Each item reachable from the menu with no typed id.
No requirement register, release profile, enabled-screens or receipt edit; no gate, baseline, workflow or protected file edit; no `as any`. A change
to a money rule or to existing stored rows: do not make it, write `QUESTION:`. The repository is public: no secret or personal data.

Report `docs/evidence/cloud-reports/b1229-b3-alumni-evidence-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `already_on_branch`, `missing`,
`questions`. Your final message is one line starting with DONE or PARTIAL.
