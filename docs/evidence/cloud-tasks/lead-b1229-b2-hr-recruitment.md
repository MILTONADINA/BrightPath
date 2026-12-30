# b1229 cloud feature build: hr-recruitment

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-hr-recruitment`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P5-40** (Half-coded): HR: employment, payroll, recruitment, work and leave
  What is missing: roadmap says 80%: 2026-12-23 08:46 CST ENTRY TAKEN BACK by the independent audit: HR: the permission sources

NOTE: HR lifecycles J096 J097 J107 J163-J167 are another builder's.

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

Report `docs/evidence/cloud-reports/b1229-b2-hr-recruitment-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `money-recruitment-grants-p5-40` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P5 40 (recruitment half): stored named grants admit on the recruitment routes
Base origin/dev. Payroll is NOT yours (held: ruling "payroll stays off", BM-018).
## On dev
- recruitment/recruitment.module.ts:70-73 binds RecruitmentGrantSource to DenyAllRecruitmentGrantSource (recruitment-capability.guard.ts:35), so every staff recruitment route answers 403. No branch changes this.
- The capability ids are already grantable: auth/role-grants/school-capability.catalogue.ts:349-358 (recruitment.*, MFA NONE or REQUIRED).
- Model to copy: alumni/alumni-stored-grant.sources.ts over school-capability-holding.helper (capabilitiesHeldAt, holdsCapability).
## Missing
A StoredRecruitmentGrantSource: stored grants of the actor at the request's school only; MFA-REQUIRED capabilities held only with the session's second factor; no role label; impersonation holds nothing. Bind it. Public applicant intake stays disabled.
Check recruitment.offer.approve (used in code): if it is not in the catalogue, ask main before adding.
## Spec rows
features/feature-32-recruitment.md capability table (about :154), API table (:184-:196), FR-008. Operator holds no recruitment capability. Write a row for stored-grant admission first.
## Tests first (new files in backend/src/recruitment/)
- Real route, no guard override: administrator grants recruitment.policy.manage and recruitment.requisition.publish through POST access/schools/:organizationId/capabilities; holder writes a policy, then publishes a requisition and lists it; ids from answers.
- Without the grant 403; grant of school A refused at school B; withdrawn grant refused on the next request; MFA-required without step-up refused.
- The platform operator is refused.
## Screen
None in this piece: say in your line which screens exist in apps/portal for recruitment.
## Do not touch
staff/**, staff.module.ts, payroll, school-capability catalogue pairs.
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: its own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers are asked from main, never picked. New INV clause ids come from main. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (on your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.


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
