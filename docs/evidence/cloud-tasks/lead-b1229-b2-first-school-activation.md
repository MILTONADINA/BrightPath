# b1229 cloud feature build: first-school-activation

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-first-school-activation`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P1-57** (Not started): First-school subscription activation is reachable: an approved offer can exist through an authorised path
  What is missing: no code on any branch
- **P1-3** (Half-coded): Learner batch with enrolment
  What is missing: roadmap says 80%: 2026-12-23 09:03 CST ENTRY TAKEN BACK by the independent audit (point six), after being re
- **P1-54** (Half-coded): One enrolment store for first-school operations: a learner enrolled by row 21 is on the attendance roster, in 
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map

NOTE: Build the missing way in; write no proof test.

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

Report `docs/evidence/cloud-reports/b1229-b2-first-school-activation-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `money-proof-offer-activation-p1-57` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# P1 57: first-school subscription activation is reachable (an approved offer exists through an authorised path)
START ONLY WHEN main says "integration 6 is on dev <sha>". Proof, test-only (proof-builder-brief-1229).
## What exists
- dev: platform/commercial-offers list, draft, approve (tenancy-lifecycle/commercial-offer.controller.ts:46-94); platform/tenants/:tenantId activation-offers, subscriptions, trials (tenant-subscription-terms.controller.ts:58-125); second operator by POST access/role-grants/platform (role-grants.controller.ts:103).
- dev has NO grant source for saas.catalog.manage / approve, so both refuse everyone. feature/q-integration-6-20261229 adds it: common/capabilities/authority-sources.capabilities.ts:141-146 (saas.trial.start, saas.catalog.manage, saas.catalog.approve: PLATFORM_OPERATOR; approve is an approval duty).
- So J032 (saas.trial.start) and J025 (profile.budget.record, same file :74) need nothing from you.
## Missing
One route test: operator A bootstraps (CLI principal), grants operator B through the route; A drafts an offer, A is refused approval, B approves; activation-offers lists it; POST subscriptions activates the provisioned tenant with that offer id. No guard override, no seeded grant, ids from answers.
## Spec rows
BP-SAAS-CATALOG-001 and BP-SAAS-ACTIVATE-001 rows in features/feature-36-tenancy-lifecycle.md; a missing row is written first.
## Tests
New backend/src/tenancy-lifecycle/p1-item-57.offer-activation.repo-contract.test.ts. Cases: the path above; refusal of a signed-in non-operator on draft and on activate; self-approval refused (SAAS.OFFER.APPROVAL_CONFLICT or the step-up/duty refusal the code gives); release-restricted runtime refuses.
## Do not touch
Product code. If any route refuses the rightful holder send DEFECT; if the second operator cannot be issued send BLOCKED.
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
