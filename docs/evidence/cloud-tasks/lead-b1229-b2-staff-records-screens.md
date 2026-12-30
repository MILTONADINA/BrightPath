# b1229 cloud feature build: staff-records-screens

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-staff-records-screens`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J087** (Half-coded): Supply the governed developmental_milestones lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): developmental_milestones is read at backend/src/institution/services/portal-compat.service.ts:128, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
- **J117** (Half-coded): Supply the governed participation_indicator_definitions lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): participation_indicator_definitions is read at backend/src/analytics/participation-indicator-prisma.store.ts:66, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

NOTE: J096 and J107 are another builder's.

COPY THE PATTERN from `apps/portal/src/pages/academic/EnrolmentPolicyPanel.tsx` and `apps/portal/src/pages/academic/AssessmentPolicyManager.tsx` (a screen bound to a mounted route, with its menu entry and `@brightpath/shared/api` call).

HOW. For each item: read origin/dev and the pushed branches first; if a branch already builds it, do not build a second one: record branch and
head and go on. Continue from a partial branch by a plain merge. Write the code, make the type check pass (backend `tsc --noEmit`; the portal or
package you touched too), commit and push after EACH item, take the next one. An item's feature-spec line may be added where none exists; decide
open product points by the specification and BLUEPRINT.md and mark them PROVISIONAL.

THE CODE STILL HAS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source
refuses); every query carries the tenant predicate and the school or resource predicate; validated DTOs; lists paginated; a NEW operation cites
its own pending requirement id (BM-242 paragraph of the rules file), catalogue entry disabled, on no release list. No requirement register,
release profile, enabled-screens or receipt edit; no gate, baseline, workflow or protected file edit; no `as any`. A change to a money rule or to
existing stored rows: do not make it, write `QUESTION:`. The repository is public: no secret or personal data; never read .env or settings files.
An item that cannot be built (signature, device, hosted service, legal answer): record it with the reason.

Report `docs/evidence/cloud-reports/b1229-b2-staff-records-screens-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `rest-staff-records-screen` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# Portal screen and chain proof for departments, subject assignments, milestone definitions
Items: J096, J107, J087. Base: origin/dev.

## On dev
- backend/src/departments/school-records/department-membership.controller.ts:39 (versions, publication, list).
- backend/src/hod/subject-assignments/subject-assignment.controller.ts:39 (same three).
- backend/src/institution/services/milestone-definitions/milestone-definition.controller.ts:39 (same three).
- Families staff_department, staff_subject_assignment, developmental_milestone: backend/src/approver-grants/approver-families.ts:57-59. Naming route: approver-nominations.controller.ts:37,53.
## Missing
- No portal caller of these routes (audit sweep on dev 0359a2d4a9) and no chain-grant route test.
- One screen, three tabs: draft, publish by a second named person, version list; refusals shown from the typed code; menu entry.
- Spec: features/feature-62-institution-model.md:141 (SR-AC2 and its neighbours); add a row for the screen first.
- Tests first: screen test (list, publish, self-publish refusal) and one chain test per family.
- Do not touch: approver-grants, learner-records.

## Standing rules
- Branch feature/cloud-b1229-rest-staff-records-screen from origin/dev; plain merge of current origin/dev first; never rebase. Spec rows, then failing tests, then code.
- One real-route test: no guard overridden, grant written by the product chain (operator bootstrap, invitation, acceptance, nomination or grant route); no seedGrant. The holder is admitted; a signed-in person without it is refused with the typed code. A chain that needs a staff record no dev door creates: BLOCKED (BM-255), do not seed.
- Every query carries tenant_id and the school (organizationId) predicate. Money is a decimal string. Every id the client sends comes from a server answer.
- Screen: MUI only, via @brightpath/shared/api; way in through apps/portal/src/hooks/useRoleNavigation/nav-bound-screens.ts. Do not edit apps/portal/src/release/enabled-screens.ts.
- New operation: its own pending id in PENDING_REGISTRATION (BM-242, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list. Do not edit the register, release profiles or receipts.
- Migration numbers are asked from main, never picked. Generated files only by their generators. No gate, baseline or shrink-only list grows without a ruling.
- Runs before the line: whole jest of every folder touched, repo-contract, backend tsc, sections 36, 43, 44 (on the head and on a trial merge with dev), Detector self-tests step; portal tests and typecheck if touched.


---
## Planner note `rest-participation-screen` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# Participation indicator definitions screen and chain proof
Items: J117. Base: origin/dev.

## On dev
- backend/src/analytics/participation-definition.controller.ts:50 (definition-drafts :62, publication :80, list :105, versions :122).
- Approver ports bound to family analytics.participation_definition (approver-families.ts:53).
## Missing
- No portal caller of definition-drafts and no chain-grant route test (audit sweep).
- Screen: draft, publish by a named second person, versions in force; menu entry.
- Spec: no row found by grepping "participation definition" in features/; search the analytics feature file, and write the row first.
- Tests first: screen test and chain test.
- Do not touch: other analytics controllers (risk and cue screens are on their own queued branch).

## Standing rules
- Branch feature/cloud-b1229-rest-participation-screen from origin/dev; plain merge of current origin/dev first; never rebase. Spec rows, then failing tests, then code.
- One real-route test: no guard overridden, grant written by the product chain (operator bootstrap, invitation, acceptance, nomination or grant route); no seedGrant. The holder is admitted; a signed-in person without it is refused with the typed code. A chain that needs a staff record no dev door creates: BLOCKED (BM-255), do not seed.
- Every query carries tenant_id and the school (organizationId) predicate. Money is a decimal string. Every id the client sends comes from a server answer.
- Screen: MUI only, via @brightpath/shared/api; way in through apps/portal/src/hooks/useRoleNavigation/nav-bound-screens.ts. Do not edit apps/portal/src/release/enabled-screens.ts.
- New operation: its own pending id in PENDING_REGISTRATION (BM-242, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list. Do not edit the register, release profiles or receipts.
- Migration numbers are asked from main, never picked. Generated files only by their generators. No gate, baseline or shrink-only list grows without a ruling.
- Runs before the line: whole jest of every folder touched, repo-contract, backend tsc, sections 36, 43, 44 (on the head and on a trial merge with dev), Detector self-tests step; portal tests and typecheck if touched.


You are on an EASY piece. If you meet money or billing, sign-in, a permission or grant design, a two-person approval, a migration that moves stored rows, sync or sign-up, or any choice that is not mechanical: stop that item, say so in the report, do not decide; go on with the others.

## Added by the supervisor (12-29 21:50; applies to every item above)
- NO STAND-INS. If your item needs unmerged work, base your branch on that branch (plain merge) and name it in the report. If dev has no way in
  for the item (nothing lets a real person reach it), build that way in first; if you cannot, skip the item and give the reason.
- Each item must be reachable from the menu with no typed id (every id comes from a list or picker), admitted by a stored grant on the real guard
  chain and refused without it.
- The catalogue entries file is shared by all builders: only APPEND your own rows; reorder and reformat nothing in it.
- SIX POINTS. Before your report check each item against these and list under `misses` (per item) the ones it does not meet: (1) a test through
  the real route (owed, do NOT write it now: list point 1 as owed); (2) no guard overridden or stubbed; the caller admitted by a STORED holder on
  the real guard chain; (3) capability ids come from the real GET /me/capabilities answer, never typed; (4) the admitting grant can be written by
  the product's own chain (operator bootstrap, administrator invitation, acceptance, the school's own grant or nomination routes), not by a
  seed or a direct insert; (5) the way in (menu or screen entry) exists; (6) no hand-typed id anywhere on the path.
