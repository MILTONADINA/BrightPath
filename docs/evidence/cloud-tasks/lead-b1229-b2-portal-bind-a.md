# b1229 cloud feature build: portal-bind-a

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-portal-bind-a`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J056** (Half-coded): Resolve portal binding GET /api/v1/platform/performance
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The portal calls GET /api/v1/platform/performance at apps/portal/src/hooks/usePlatformPerformance.ts:62; no same-method static source or stored route match was found.
- **J064** (Half-coded): Resolve portal binding POST /api/v1/communication/notifications/bulk
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The portal calls POST /api/v1/communication/notifications/bulk at apps/portal/src/lib/api/communication/integrations-and-workflows.ts:180; no same-method static source or stored route match was found.
- **J065** (Half-coded): Resolve portal binding PATCH /api/v1/grades/transcripts/requests/:param
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The portal calls PATCH /api/v1/grades/transcripts/requests/:param at apps/portal/src/lib/api/grades/reports.ts:68; no same-method static source or stored route match was found.
- **J067** (Half-coded): Resolve portal binding POST /api/v1/platform/custom-reports
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The portal calls POST /api/v1/platform/custom-reports at apps/portal/src/lib/api/platform/directory-and-reports.ts:181; no same-method static source or stored route match was found.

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

Report `docs/evidence/cloud-reports/b1229-b2-portal-bind-a-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.

You are on an EASY piece. If you meet money or billing, sign-in, a permission or grant design, a two-person approval, a migration that moves stored rows, sync or sign-up, or any choice that is not mechanical: stop that item, say so in the report, do not decide; go on with the others.
