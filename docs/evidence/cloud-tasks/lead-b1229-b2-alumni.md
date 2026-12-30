# b1229 cloud feature build: alumni

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-alumni`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P5-41** (Half-coded): Alumni
  What is missing: roadmap says 80%: 2026-12-23 08:46 CST ENTRY TAKEN BACK by the independent audit: Alumni: DenyAllAlumniEvent
- **J137** (Half-coded): Supply the governed alumni_directory_disclosure_policies lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): alumni_directory_disclosure_policies is read at backend/src/alumni/alumni-directory-mentorship.helper.ts:183, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
- **J174** (Half-coded): Supply the governed alumni_cost_owner_approvals lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): alumni_cost_owner_approvals is read at backend/src/alumni/alumni-consent-dispatch.helper.ts:44, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
- **J181** (Half-coded): Supply the governed alumni_field_visibility_grants lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): alumni_field_visibility_grants is read at backend/src/alumni/alumni-profile-history.helper.ts:50, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
- **J182** (Half-coded): Supply the governed alumni_purpose_grants lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): alumni_purpose_grants is read at backend/src/alumni/alumni-profile-history.helper.ts:64, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

NOTE: J173, J175-J180 are another builder's.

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

Report `docs/evidence/cloud-reports/b1229-b2-alumni-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `p5-p8-alumni-48-doors` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P5 41: a stored grant holder can pass the feature 48 alumni event routes
Base origin/dev (read at 598cb9de0c). Security sensitive; one verifier.
## On dev
- alumni/alumni-stored-grant.sources.ts: StoredAlumniOecGrantResolver answers what a person holds at one school. It is never reached by a grant-only person: RolesGuard refuses first.
- Role gates: alumni-event-checkin.controller.ts:80-82, alumni-event-media.controller.ts:74-76, alumni-event-thanks.controller.ts:75,89,112, alumni-event-publication.controller.ts:93-95, alumni-service-contributions.controller.ts:64-66, alumni-onboarding-events-contribution.controller.ts:59,71, finance/restricted-fund-allocations.controller.ts:69,81,110, alumni-event-route-merge.helper.ts (AlumniEventOpsRefusals).
- docs/evidence/cloud-reports/b1229-grants-alumni-report.json, join_steps.
## Missing
Ids: ALUMNI_OEC_CAPABILITIES (common/capabilities/alumni-onboarding-events-contribution.capabilities.ts:13-27: alumni.invite, alumni.event.publish/operate/attendance/media.publish/thanks.author/thanks.dispatch, alumni.contribution.accept/schedule/verify, finance.fund.allocate/correct; finance.fund.* at school-capability.catalogue.ts:184-185).
Per handler: find the id its service helper checks (for example alumni-event-checkin.helper.ts:141 requireCapability), keep RolesGuard, add @AdmitsSchoolGrant(<that id>) so the service gets the held schools as scope. No check found, or an id not in the catalogue (alumni.field.publication.review): no door, list it. Update the matching entries of common/validation/authority-field-denylist.ts (about :416,:452,:458,:792,:798); add none.
A running cloud builder (feature/cloud-b1229-item-alumni-grants, J137 J174 J181 J182) may edit alumni files: read its pushed head first.
## Spec rows
features/feature-48-alumni-onboarding-events-contribution.md: write first a row "a named stored grant admits at its school only".
## Tests first
New alumni/alumni-48-route-doors.repo-contract.test.ts: holder admitted (release flag opened by the test); sibling school, revoked, no grant refused; flag off refuses. No guard overridden, SupabaseGuard included (sign in as auth/web-ceremonies/bff-ceremony-routes.p1-item-2.repo-contract.test.ts does). Grant chain: operator bootstrap, administrator invitation, acceptance, then that administrator grants the invited holder through POST access/schools/:organizationId/capabilities. No seedGrant, no inserted grant; ids from previous answers. A needed record the product cannot write: send BLOCKED.
## Screen
None.
## Do not touch
Feature 44 contribution guard, feature 50 consent, alumni.module.ts bindings, other finance/ files.
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers and INV clause ids are asked from main, never picked. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


---
## Planner note `tertiary-alumni-policy-admission` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# J137 directory disclosure policy, J173 quiet hours, J174 cost-owner approval: admit a real holder; add the quiet-hours routes
Base origin/dev (read at 598cb9de0c). Security sensitive (release admission and authorization); one verifier. Size L.
## On dev
- Writers: alumni/governed-policies/{directory-disclosure,quiet-hours}.service.ts, cost-approval.service.ts; routes for J137 and J174 exist (directory-disclosure-policy.controller.ts:61, cost-approval.controller.ts:64), registered alumni.module.ts:158-159, catalogued (wave-c1.entries.ts). No quiet-hours controller.
- Nobody passes: governed-policy.ports.ts:36-41 refuses admitted, canPreparePolicy, actingOrganizationId; governed-policy-approver.binding.ts binds only isNamedApprover.
## Missing
1. DEFAULT (PROVISIONAL, supervisor ruling 2026-12-23, owner confirms before main): admitted() is true only when release-restricted is literally false, as dev f65d34f03c did for the tertiary family; restricted runtime keeps refusing. If main refuses this default, stop: BLOCKED.
2. canPreparePolicy and actingOrganizationId from stored named grants (one reader, feature 30 FR-072; one school or refused; impersonation refused). Preparer ids alumni.directory_disclosure.propose, alumni.cost_owner.request, alumni.quiet_hours.propose: add to auth/role-grants/school-capability.catalogue.ts (spec row first), held by no role.
3. New governed-policies/quiet-hours.controller.ts (POST propose, POST :id/publish, GET current: the service has propose, publish, current), shaped like cost-approval.controller.ts; register before AlumniController.
4. ALUMNI_DISPATCH_POLICY_PORTS stays refusing (worker not started).
## Spec rows
features/feature-45 line 81 (J137) and 167-169; features/feature-47 lines 84-85 (quiet hours, J174) and 177-180. Write the holder rows and quiet-hours route rows first.
## Tests first
New alumni/governed-policies/policy-admission.http.spec.ts, real guard chain: preparer granted through POST access/schools/:organizationId/capabilities, approver nominated through the nomination routes; publish works; self-publish, sibling school, revoked, no grant and release-restricted refused.
## Screen
None (next brief).
## Do not touch
feedback-grants (J176, blocked), alumni-outcomes/**, feature 48 controllers (P5 41 brief), ALUMNI_FIELD_GRANTS, subject-consent switch.
## Rules and runs
- Public repository: no secret, personal data or .env content; never read .env or settings files. No Docker: PGlite or in-memory only. Read restart-1229.md and proof-builder-brief-1229.md in notes/ first.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts; weaken no gate, baseline or protected file. No `as any`; BrightPathValidationPipe.
- New operation: its own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; pin the release-restricted refusal.
- Migration numbers and INV clause ids are asked from main, never picked. Money is a decimal string. MUI only for web. Every query predicates tenant AND school.
- Before your line: whole jest of every folder touched, whole repo-contract suite, tsc, sections 36, 43, 44 (your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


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
