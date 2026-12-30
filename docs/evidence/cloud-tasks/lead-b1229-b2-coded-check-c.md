# b1229 cloud feature build: coded-check-c

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-coded-check-c`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J068** (Coded): Resolve portal binding POST /api/v1/platform/custom-reports/:param/run
  What is missing: joining, checks and merge
  Audit note (unreviewed): The portal calls POST /api/v1/platform/custom-reports/:param/run at apps/portal/src/lib/api/platform/directory-and-reports.ts:207; no same-method static source or stored route match was found.
- **J072** (Coded): Resolve portal binding PATCH /api/v1/university/course-registrations/:param/grade
  What is missing: joining, checks and merge
  Audit note (unreviewed): The portal calls PATCH /api/v1/university/course-registrations/:param/grade at apps/portal/src/lib/api/tertiary.ts:227; no same-method static source or stored route match was found.
- **J074** (Coded): Resolve portal binding POST /api/v1/consents/bulk-check
  What is missing: joining, checks and merge
  Audit note (unreviewed): The portal calls POST /api/v1/consents/bulk-check at apps/portal/src/lib/consents/consentService.ts:127; no same-method static source or stored route match was found.
- **J076** (Coded): Resolve portal binding GET /api/v1/payments/status/:param
  What is missing: joining, checks and merge
  Audit note (unreviewed): The portal calls GET /api/v1/payments/status/:param at apps/portal/src/lib/payments/PaymentProvider/airtel-money-provider.ts:49; no same-method static source or stored route match was found.

NOTE: These are marked coded: first FIND the branch or dev commit that builds each and list it; build only a part that is truly missing.

COPY THE PATTERN from `apps/portal/src/pages/academic/EnrolmentPolicyPanel.tsx` and `apps/portal/src/pages/academic/AssessmentPolicyManager.tsx` (a screen bound to a mounted route, with its menu entry and `@brightpath/shared/api` call).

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

Report `docs/evidence/cloud-reports/b1229-b2-coded-check-c-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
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
