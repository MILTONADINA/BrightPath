# b1229 cloud feature build: hr-grant-lists-screens

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-hr-grant-lists-screens`; push only that branch; open no pull request; merge nothing into dev;
> no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: check dev and the pushed branches, and record instead of rebuilding):

- **J141** (row branch `feature/cloud-wave-m-fix2-20261222@b768e63515`): Grant list read not written; ceremony routes carry ReleaseOperationDisabled (404 in every runtime). Portal screen not written on any branch checked.
- **J142** (row branch `feature/cloud-wave-m-fix2-20261222@b768e63515`): Ceremony routes carry ReleaseOperationDisabled (404 in every runtime); list read sits separately on build-hr-conduct-20261229. Portal screen not written on any branch checked.

Start from feature/cloud-wave-m-fix2-20261222 and the list read on feature/build-hr-conduct-20261229. J109 J110 J167 are NOT yours (procurement and finance governance were reverted on dev: do not bring them back). A route that carries ReleaseOperationDisabled keeps it.

HOW. Per item: read origin/dev and the row's branch first; continue a partial branch by a plain merge; never write a second build of a thing that
exists. A missing part that is only a signature, Docker or a recording: record it, build nothing. Write the code, make the type check pass, commit and
push after EACH item. Backend services 200 lines or fewer, controllers 150, portal files 300. LAST STEP: merge the then-current `origin/dev` and list
conflicts left. NEVER regenerate the Dart client (done once on dev). Keep migration names; for a new one say `QUESTION:` how many you need.

THE CODE KEEPS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source refuses);
every query carries tenant and school or resource predicates; validated DTOs; lists paginated; a NEW operation cites its own pending requirement id
(BM-242), catalogue entry disabled, on no release list; APPEND only to shared catalogue files. Each item reachable from the menu with no typed id.
No requirement register, release profile, enabled-screens or receipt edit; no gate, baseline, workflow or protected file edit; no `as any`. A change
to a money rule or to existing stored rows: do not make it, write `QUESTION:`. The repository is public: no secret or personal data.

Report `docs/evidence/cloud-reports/b1229-b3-hr-grant-lists-screens-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `already_on_branch`, `missing`,
`questions`. Your final message is one line starting with DONE or PARTIAL.
