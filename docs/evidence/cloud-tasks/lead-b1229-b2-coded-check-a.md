# b1229 cloud feature build: coded-check-a

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-coded-check-a`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J009** (Coded): Create purpose-bound communication audiences and members
  What is missing: joining, checks and merge
  Audit note (unreviewed): Dispatch reads audiences/members but no backend, edge or migration writer was detected (backend/src/communication/outbox/comm-dispatch-capability.guard.ts:47; comm-dispatch-audience.helper.ts:56).
- **J010** (Coded): Add signed school quiet-hours policy authoring
  What is missing: joining, checks and merge
  Audit note (unreviewed): The worker suppresses without a signed policy, but no writer for the policy read was detected (backend/src/communication/cross-cutting/comm-quiet-hours.helper.ts:133, :96).
- **J044** (Coded): Trace portal reachability for AttendanceCorrectionController_correct
  What is missing: markable-classes admits the stored teacher grant and assignment instead of the label (and is catalogued). | 20
  Audit note (unreviewed): The generated name has zero portal references but wrappers can call POST /api/v1/attendance/commits/{id}/corrections; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4511).
- **J051** (Coded): Trace portal reachability for AcademicPublicationReviewsController_decide
  What is missing: a mounted list that links to the screen. | 2026-12-23 08:02 CST FINISHED on dev b197fcd8c6: pull request 967, 
  Audit note (unreviewed): The generated name has zero portal references but wrappers can call POST /api/v1/academic-publication/grades/{versionId}/decision; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:5091).

NOTE: These are marked coded: first FIND the branch or dev commit that builds each and list it; build only a part that is truly missing.

COPY THE PATTERN from `backend/src/departments/departments.controller.ts` with its service, DTOs and module (tenant and school predicates, guards, pagination).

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

Report `docs/evidence/cloud-reports/b1229-b2-coded-check-a-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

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
