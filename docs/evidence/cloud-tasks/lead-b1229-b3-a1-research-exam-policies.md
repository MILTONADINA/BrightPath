# b1229 cloud feature build: a1-research-exam-policies

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `origin/dev`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-a1-research-exam-policies`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

BUILD ONLY this (CTO ruling, 12-29 23:25): PORT onto current dev the family below from `origin/feature/cloud-wave-c2-r2-fix2-joinfiles-20261222`
(47d18b0f7c). Do NOT merge that branch: it is thousands of commits behind and holds an older copy of the approver code. FAMILY A1: research and examination policies and research governance decisions (migrations 151000, 151100, 152000; 154000 and 154100 as far as research or qualification). If this is too large for one session, cut at research / qualification: push research first and record the rest.

- Start from origin/dev. Bring over ONLY this family's own tables, services, controllers, DTOs, specs and spec text. Dev's code wins in every shared
  file (approver grants, nominations, endings, app module, catalogue structure); append your entries there.
- Do NOT bring `20261222171000_school_named_approver_grants` (dev has it), `20261222194000_platform_billing_period_snapshots`, or the
  `20261222201000` to `201002` assignment lifecycles. In `endNominations` NOTHING of the wave's version comes over (verifier: a missing
  `organizationId` there takes the erasure path, HIGH).
- Then add the missing parts: a route that lists drafts (a second person publishes without typing an id), a route that lists programme keys, the
  capabilities the server emits, stored drafter and publisher grants; and port ONLY the matching screens (below). Programme identity is the
  `academic_programs` record (owner, 12-22). A drafter never approves their own draft.
- Every binding stays catalogued and NOT enabled for release. New migrations: give yours temporary names after dev's newest and say in the report
  `QUESTION: migration block needed: <count>, in this order`.
Items J150 J151 J155 J156 (and J018 J019 as far as they are research or qualification). Screens: `origin/feature/build-tertiary-university-governance-screens-research-20261229` (8f97626834). Check `feature/cloud-b1229-item-research-grants` for J018 J019 first.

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

Report `docs/evidence/cloud-reports/b1229-b3-a1-research-exam-policies-report.json`: `verdict` (DONE or PARTIAL), `head`, `built` (item ids), `already_on_branch`,
`missing` (per item), `questions`. Your final message is one line starting with DONE or PARTIAL.
