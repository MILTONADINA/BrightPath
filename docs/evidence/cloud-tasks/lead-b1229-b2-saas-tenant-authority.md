# b1229 cloud feature build: saas-tenant-authority

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-saas-tenant-authority`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J032** (Half-coded): Provide approved authority for saas.trial.start
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted saas.trial.start has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts:147).
- **J034** (Half-coded): Provide approved authority for saas.suspend
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted saas.suspend has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/entitlement-suspension.controller.ts:83).
- **J035** (Half-coded): Provide approved authority for tenant.cancel
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted tenant.cancel has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/tenant-cancellation.controller.ts:77).
- **J036** (Half-coded): Provide approved authority for tenant.lifecycle.read
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted tenant.lifecycle.read has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts:98).
- **J041** (Half-coded): Provide approved authority for tenant.slug.claim
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted tenant.slug.claim has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/slug-claim.controller.ts:62).
- **J042** (Half-coded): Provide approved authority for tenant.domain.claim
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted tenant.domain.claim has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/domain-claim.controller.ts:67).
- **J043** (Half-coded): Provide approved authority for tenant.delete
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The asserted tenant.delete has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts:81).

NOTE: A sibling session (operator-and-release-authority) builds the signed operator roster source; use it, do not build a second.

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

Report `docs/evidence/cloud-reports/b1229-b2-saas-tenant-authority-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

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
