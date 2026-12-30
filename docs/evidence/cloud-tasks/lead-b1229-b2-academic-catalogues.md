# b1229 cloud feature build: academic-catalogues

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-academic-catalogues`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J165** (Not started): Supply the governed progression_policy_versions lifecycle
  What is missing: no code on any branch
  Audit note (unreviewed): progression_policy_versions is read at backend/src/learner-membership/learner-membership-transition.helper.ts:65, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
- **J115** (Half-coded): Supply the governed subject_catalog lifecycle
  What is missing: the university module; J086 untouched (owner); two migrations 2026122321000x; ten picks for the owner listed
  Audit note (unreviewed): subject_catalog is read at backend/src/billing/billing-subject-catalog.helper.ts:19, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
- **J168** (Half-coded): Supply the governed access_duty_conflicts lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): access_duty_conflicts is read at backend/src/auth/principal-grant.store.ts:204, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.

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

Report `docs/evidence/cloud-reports/b1229-b2-academic-catalogues-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

---
## Planner note `money-subject-catalogue-j115` (use its facts and file pointers; its test, proof and run instructions do NOT apply; skip items held by another builder)

# J115 (P9 189): subject core designation routes
Base origin/dev.
## On dev
- billing/subject-catalogue.service.ts (draft :35, publish :96, list :127), publish helper, DTOs, tables; billing/billing.module.ts provides the service and its approver port but mounts NO controller (unmounted at the wave a2 join).
- The controller and its spec are on origin/feature/b86-wave-a2-20261222: backend/src/billing/subject-catalogue.controller.ts (@Controller('subject-catalogue'): POST drafts, POST drafts/:draftId/publish, GET drafts).
## Missing
Bring the controller back and mount it, with catalogue rows for the three operations (own pending ids, BM-242). The branch version admits drafts by @Roles(ADMIN): the spec asks for the subject-configuration capability; admit by the stored named grant at the school instead (find the existing capability id in school-capability.catalogue.ts; if none fits send QUESTION).
Publish stays the school-named approver only, never the drafter.
## Spec rows
features/feature-02-academic-structure.md:644-652, STRUCT-SUBJ-001 to 004.
## Tests first
Real route, no guard override: holder drafts (Idempotency-Key replay returns the first); administrator names the approver through the approver-naming routes; approver publishes; drafter 403 SUBJECT_CATALOGUE_SELF_PUBLISH_REFUSED; unnamed 403 APPROVER_REQUIRED; no grant 403; other school 404; list capped at 100; core-subject auto-enrolment reads the published version.
## Screen
If apps/portal has a subject screen that calls these, say so; do not build one here.
## Do not touch
billing controllers other than the new one, platform-billing, plan-catalogue (held billing branch), subject_catalog writers.
## Rules and runs
- Public repository: no secret, personal data or .env content. Never read .env or settings files. No Docker; PGlite or in-memory only.
- Never edit the requirement register, release profiles, docs/product/receipts, enabled-screens.ts. No gate, baseline or protected file weakened. No `as any`; BrightPathValidationPipe.
- New operation: its own NEW pending requirement id in PENDING_REGISTRATION (reason, "Ledger BM-242", verifier report file, "supervisor ruling 2026-12-23, owner confirms before main"), on no release list; test the release-restricted refusal.
- Migration numbers are asked from main, never picked. New INV clause ids come from main. Money is a decimal string. MUI only for web. Every query predicates tenant and school.
- Before your line: whole jest of every folder touched, the whole repo-contract suite, tsc, sections 36, 43, 44 (on your head and a trial merge with origin/dev), Detector self-tests step. Report only reds your diff adds.

