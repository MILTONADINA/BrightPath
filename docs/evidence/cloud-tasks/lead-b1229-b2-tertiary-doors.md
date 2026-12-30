# b1229 cloud feature build: tertiary-doors

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-tertiary-doors`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P5-43** (Half-coded): Tertiary + TVET: admission, attendance, exams, registration, timetable, GPA, competency, placement, research
  What is missing: roadmap says 80%: 2026-12-23 08:46 CST ENTRY TAKEN BACK by the independent audit: Tertiary and TVET: DenyAll

NOTE: TVET lifecycles J084-J086 and J160-J162 are another builder's.

## Staff records
Staff admission is pushed: `origin/feature/q-integration-7-20261229` (f9847a390d). If an item needs a staff record or a staff grant, base your branch on it, not on dev, and name it.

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

Report `docs/evidence/cloud-reports/b1229-b2-tertiary-doors-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `p5-p8-exam-learner-grants` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P5 43 (examinations): stored named grants admit on the per-registration exam routes
Base origin/dev (read at 598cb9de0c). SECURITY SENSITIVE; one verifier.
## On dev
- university/university-exams.module.ts:105 binds ExamCapabilityGrants to DenyAllExamCapabilityGrants (university-exam-capability.guard.ts:31): all 39 gated handlers refuse everyone.
- EXAM_* ids are grantable (auth/role-grants/school-capability.catalogue.ts:23-30 and on). The port has(tenantId,userId,capability) carries no school.
- university_exam_periods, _registrations and _components have no organization_id; a registration's school is its student's (university-exam-organization.helper.ts).
## Missing (size L)
Scope: EXAM_REGISTRATION_DECIDE, EXAM_ELIGIBILITY_DECIDE, EXAM_RESULT_RECORD, EXAM_RESULT_MODERATE handlers that act on one registration.
1. A stored source (holdsCapability over schoolsHolding) plus @AdmitsSchoolGrant on those handlers. RECORD and MODERATE are a forbidden pair (school-capability.catalogue.ts:459): two people.
2. Their services call assertTenantWideOrganizationScope (decisions.service.ts:26, eligibility.service.ts:34,88,130, result-marks:29, result-decisions:27, results:35,102, slips:28), so a school grant alone is refused. On per-registration acts only, replace it with assertScopeCoversOrganization(the registration's student school).
TRAP: a role door may admit with school A in scope while the grant is at school B. The capability must be held at the STUDENT's school; never answer yes from "holds it somewhere".
DEFAULT (say it in your line): period, configuration, policy, schedule, seat and publication acts stay tenant-wide and refused.
## Spec rows
features/feature-87-tertiary-examination.md: first one row for stored-grant admission at the student's school; cite FR-072/072c of feature 30.
## Tests first
New university/university-exam-stored-grants.repo-contract.test.ts: holder decides eligibility and records a mark, a second person moderates; refused for a sibling-school learner, role at A plus grant at B, revoked, no grant, no second factor; a registration with no student stays refused. No guard overridden, SupabaseGuard included (sign in as auth/web-ceremonies/bff-ceremony-routes.p1-item-2.repo-contract.test.ts does). Grant chain: operator bootstrap, administrator invitation, acceptance, then that administrator grants the invited holder through POST access/schools/:organizationId/capabilities. No seedGrant, no inserted grant; ids from previous answers. A needed record the product cannot write: send BLOCKED.
auth/role-grants/role-grant-rebinding.spec.ts lists rebound modules (recruitment and report-card pieces touch it too): append only, tell main.
## Screen
None.
## Do not touch
tertiary-* and tvet/** (other briefs).
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers and INV clause ids are asked from main, never picked. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


---
## Planner note `p5-p8-tertiary-route-doors` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P5 43 (tertiary half): a stored named grant admits on the university/tertiary routes
Base origin/dev (read at 598cb9de0c). Security sensitive (authorization): one verifier.
## On dev
- Sources already answer from stored grants: university/university-stored-grants.helper.ts (StoredTertiaryCapabilityGrants).
- Door: auth/role-grants/school-grant-door.helper.ts:22 (AdmitsSchoolGrant); auth/roles.guard.ts:129 opens it only for a handler that declares it.
- Only one of the 18 university/tertiary-*.controller.ts files declares it (tertiary-lecturer-workload, the GET). The rest answer 403 "No roles assigned" to a grant-only holder.
- docs/evidence/cloud-reports/b1229-grants-tertiary-report.json, join_steps 1.
## Missing
Add @AdmitsSchoolGrant(<the capability that handler's service ALREADY requires>) handler by handler. No new capability. A handler whose service asks no capability, a learner-relationship route, or an id outside the closed catalogue (TERTIARY_BROWSE_DELEGATE, TERTIARY_DRAFT_DELEGATE) stays without a door: list each in your report.
Before each door, check that the service honours the request's school scope (the door narrows it to the held schools); if it reads tenant-wide, give no door and say so.
## Spec rows
features/feature-30-principal-capabilities.md:174-181 (FR-072c route door, AS-SC8, AS-SC9). No spec edit.
## Tests first
New university/tertiary-route-doors.repo-contract.test.ts: holder admitted per door; sibling school, revoked, no grant, missing second factor refused. No guard overridden, SupabaseGuard included (sign in as auth/web-ceremonies/bff-ceremony-routes.p1-item-2.repo-contract.test.ts does). Grant chain: operator bootstrap, administrator invitation, acceptance, then that administrator grants the invited holder through POST access/schools/:organizationId/capabilities. No seedGrant, no inserted grant; ids from previous answers. A needed record the product cannot write: send BLOCKED.
Door changes move guard lists in backend/operation-catalogue.json: its generator only.
## Screen
None.
## Do not touch
university-exam-* (separate brief), tvet/**, university-appointments/faculty/department controllers (already done).
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers and INV clause ids are asked from main, never picked. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


---
## Planner note `p5-p8-tvet-route-doors` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P5 43 (TVET half): a stored named grant admits on the placement and logbook routes
Base origin/dev (read at 598cb9de0c). START after fix/bm238-tvet-typed-routes-20261229 is on dev or merge it first: it edits tvet-placement-record.controller.ts.
## On dev
- tvet/tvet-stored-placement-grants.helper.ts answers from stored grants; tvet-placement-capability.guard.ts.
- Of the tvet-placement-* and tvet-logbook-* controllers only tvet-placement-case.controller.ts:92 (one GET) declares @AdmitsSchoolGrant.
- tvet/tvet-placement-case-scope.helper.ts:104 assertCaseOwnerIsStaff reads user_roles, so an operator-provisioned school cannot name a case owner.
- docs/evidence/cloud-reports/b1229-grants-tertiary-report.json, join_steps 1-2 and missing_bindings.
## Missing
1. @AdmitsSchoolGrant(<the capability the service already requires>) handler by handler. placement.result.appeal.open/read, placement.evidence.read, placement.outcome.read are not in the closed catalogue: no door, list them.
2. assertCaseOwnerIsStaff uses isStaffMemberOfSchool (auth/role-grants/school-capability-holding.helper.ts:48).
3. The placement source carries no impersonation fact: each door must refuse an impersonated request (test it).
A capability the spec binds to a second factor or an assessor relationship that the source cannot see: no door; say so.
## Spec rows
features/feature-30-principal-capabilities.md:174-181 (FR-072c, AS-SC8, AS-SC9). No spec edit.
## Tests first
New tvet/tvet-route-doors.repo-contract.test.ts: holder admitted; sibling school, revoked, no grant, impersonation refused; a case owner holding only a grant-store staff role is accepted. No guard overridden, SupabaseGuard included (sign in as auth/web-ceremonies/bff-ceremony-routes.p1-item-2.repo-contract.test.ts does). Grant chain: operator bootstrap, administrator invitation, acceptance, then that administrator grants the invited holder through POST access/schools/:organizationId/capabilities. No seedGrant, no inserted grant; ids from previous answers. A needed record the product cannot write: send BLOCKED.
Door changes move guard lists in backend/operation-catalogue.json: its generator only.
## Screen
None.
## Do not touch
university/**, tvet-assessor-qualification controller, common/family-route-admission (bm238).
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers and INV clause ids are asked from main, never picked. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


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
