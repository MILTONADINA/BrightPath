# BrightPath Feature Specs (OC SpecKit format)

One specification file per BrightPath graph feature bucket. Each file follows the OC SpecKit shape in `_TEMPLATE.md` (header fields plus the ordered `## ` sections) and the style of `_examples/speckit-feature-2-todo-list-management.md`: user stories with priority and an independent test, numbered `FR-` requirements that each cite their `PRODUCT_SPEC.md` requirement id, measurable `SC-` criteria, Gherkin scenarios that cite acceptance-criterion ids, a Test Coverage Map, a copy-paste agent implementation request, a Definition of Done and an explicit Out of Scope. Every file is a **Draft**: nothing here approves a requirement, enables a profile row or claims production readiness.

**Totals:** 97 features, 485 graph tasks (D1 specification plus D2 to D5 implementation per feature), 787 distinct requirements, 1498 distinct acceptance criteria (1509 feature-criterion pairs), 7600 executable anchors.

## Spec-driven development rule

**No code without a requirement in these files.** A change to application code, a migration, a DTO, a screen or a test must trace to a numbered `FR-` item in the owning feature file, and that item must cite a `PRODUCT_SPEC.md` requirement id and at least one acceptance-criterion id. If work is needed that no file covers, the spec is edited first (or in the same reviewed change) and the gap is recorded as a new clause under `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (`NEW-CLAUSE`) before the fix. The loop is DETECT, CLASSIFY, SPECIFY, FIX, VERIFY, RECORD; the mutation proof (revert, watch it fail, restore, watch it pass) is the conformance proof for a controlling check.

Binding conventions repeated in every file: the backend API is canonical; every tenant, school and resource predicate is explicit in NestJS (Prisma uses `service_role` and bypasses RLS); web surfaces use MUI only and native apps are truly native Flutter; offline behaviour is only what a release profile names; no feature claims support for any country, language or provider beyond the approved release profile; generated files are never hand-edited.

## How these specs feed the BrightPath graph

1. **Spec to anchors.** For each feature `<ID>`, `features/anchors/<ID>.json` lists one executable anchor per `ac_map` entry of every task `PRODUCT-D1..D5-<ID>` in `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`, in order, as `{"requirement", "acceptance", "anchor"}`. Anchors use only the graph grammar: `JEST-CASE`, `VITEST-CASE`, `PLAYWRIGHT-CASE`, `DART-CASE`, `DEVICE-CASE`, `NODE-CASE`, and `SPEC-CASE requirement-trace` for D1 specification tasks only. The anchor file must be one of the task's write paths (existing test files are preferred; a new file is declared under `new_paths`).
2. **Anchors to catalogue.** A `GRAPH-TASKS` scope turns the anchors and the specs into the task catalogue entries. Receipts from that scope, not these files, are what the graph consumes; these files are the reviewed input.
3. **Catalogue to admissible tasks.** Graph admission makes a task admissible only when its prerequisites are proved: `GRAPH-SETUP` and `BLUEPRINT-SEMANTICS`, then D1 before D2 to D5 of the same feature, plus the cross-feature `requires` edges (a D3 of one feature before the D4/D5 of another) that determine the implementation order below.
4. **Admissible tasks to one-shot implementation.** An implementation agent receives one task, the feature file and the `Agent implementation request` block, and implements the layer in one pass inside the declared write paths. Completion needs the anchors green in their canonical check on the exact tree, then the content-addressed zero anchor and two fresh-process exact-repeat zeros (`docs/architecture/MASTERPIECE_WORKFLOW.md`).
5. **No approval by completion.** Finishing a graph task records evidence only. Requirement approval, owner decisions, release-profile activation (ADR-007, Proposed) and any release claim remain separate, owner-held steps. Each file's `Release Status` and `Masterpiece Conformance` sections list the FIXED-NOT-LIVE items and their owners.

Branches: each feature uses `feature/<NN>-<short-name>` from current `dev` and returns through a pull request to `dev`. This spec set itself lives on `feature/feature-specs-2026-10-09`.

## Cross-spec conventions (binding on every file; set by the cross-spec consistency pass of 2026-10-09)

Where a feature file says something different, this list wins and the file is a defect to fix. Each item names its authority.

1. **API paths are prefix-relative.** Tables write controller paths (`/grades/...`); `backend/src/app-setup.ts` adds the global prefix `api/v1` (`setGlobalPrefix`, line 151) and the portal reaches it through the same-origin `/api` BFF (ADR-005). Never write `/api/v1/...` in a route table, so generated-route checks do not double-prefix.
2. **Idempotency transport.** Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5); the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`, stores keys in PostgreSQL `idempotency_keys` and dedups for 24 h. A body `intent_id` travels with it, and a per-table `unique(tenant_id, intent_id)` index is the backstop after the 24 h horizon.
3. **Identifier vocabulary** (API_DESIGN_SPEC): `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id`. A new contract never uses a bare `operation_id`.
4. **Error codes** are registered once in `backend/src/common/errors/error-codes.ts` in `DOMAIN.CATEGORY.SPECIFIC` form (for example `AUTH.TOKEN.EXPIRED`), with the existing `VALIDATION.FIELD_REQUIRED` / `VALIDATION.FIELD_INVALID` reused, not duplicated. A SCREAMING_SNAKE or two-part code in a feature file is a working label that feature 53 (BPB-API-DTO-ERRORS) registers in that form. Statuses come from `ERROR_STATUS_MAP`: no `206` (byte ranges only; a capped or partial result answers `200` with a completeness flag, INV-TRUTH-004) and no `423` (a closed or locked state is `409`, a semantic refusal `422`).
5. **Disabled or unadmitted operation.** Today `ReleaseAdmissionGuard` answers every product route in a production-like runtime with `503` and the unregistered code `RELEASE_AUTHORITY_UNAVAILABLE`. The target is one registered code, `RELEASE.OPERATION.DISABLED` (working label), whose status feature 53 fixes (OPEN O-53-4; recommended 404-class and non-disclosing, with `503 RELEASE.AUTHORITY.UNAVAILABLE` kept only for a release-authority outage). Clients discriminate by `code`, never by HTTP status, because `503` is shared with provider degradation.
6. **Pagination** is keyset (cursor), default 25, at most 100 per page (API_DESIGN_SPEC). A current offset-paged route is recorded as current state to migrate, never as the target.
7. **Rate limits.** Live tiers in `backend/src/app.module.ts` (AppThrottlerGuard per authenticated user, IP fallback, on the shared `PostgresThrottlerStorage`): short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s, overridable by `THROTTLE_SHORT|MEDIUM|LONG`. They are provisional (SECURITY_SPEC 1.2, FIRST_SCHOOL_PORTAL_V1 section 9) and calibrated by LB-34. A feature names a per-operation limit as a provisional planning value with a per-route `@Throttle` override, counters shared across Vercel instances, fail-closed on counter-store failure and `429` with `Retry-After` and no existence leak. "Throttled" with no number is not a requirement.
8. **Leaf scope column.** The ADR-006 leaf school scope is `organization_id` on every tenant-scoped table (with `tenant_id`, CLAUDE.md rule 5), child, fact and event tables included, with composite same-scope foreign keys. A `NULL` `organization_id` is never a wildcard (ADR-006 decision 5). `school_id` appears only as the named legacy compatibility mirror of an existing table.
9. **Closed catalogue class.** A global, public, provisioning or control-plane table has no `tenant_id` only when it names a closed catalogue class with server-derived scope and independent review. Feature 14 (BPA-DOMAIN-PERSISTENCE) proposes the vocabulary `PLATFORM_CATALOGUE`, `PROVISIONING`, `CONTROL_PLANE`; until it is approved every use is labelled proposed.
10. **Release-profile wording.** `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`. A list-A row is "proposed ENABLED (draft, unapproved)" until PROFILE-R1 and the ADR-007 signed envelope admit it; no file says a row is ENABLED today. A `PENDING` cell in the register's `BP_GLOBAL_AC_001..013` columns blocks approval and activation (BP-GLOBAL-AC-013); every file carries a generated applicability table under Requirements and a generated activation-blocker line in Release Status.
11. **Feature flags only narrow.** A server flag or kill switch can only narrow what the signed profile admits; it never enables an operation the profile does not list.
12. **Recovery claims.** No RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist (OWNER-OPS-001-TARGETS, AMENDED). After that, RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (at most 26 h since the last success), the latest real-artifact restore receipt is at most 35 days old and the school keeps paper registers and receipt books; the RTO is then replaced by the measured staging-drill value plus 50 percent. "Acknowledged commits are durable in the primary database" is a durability statement, not an RPO.
13. **Observation window.** For `FIRST_SCHOOL_PORTAL_V1`: 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and solo on-call (OWNER-OPS-001-ONCALL). A later profile names its own window (planning default 28 days); "one school term" is an OPEN recommendation, not an approved value.
14. **Numeric thresholds.** UX_SPEC section 9 and OWNER-UX-001 approve no numeric budgets, and SECURITY_SPEC 1.2 / OWNER-OPS-001 make limits provisional. Every number a file introduces (latency, bytes, alert multiplier, retention, limit) is labelled "provisional planning value" or "OPEN, recommended default" with an owner; retention periods are never defaulted in code and stay with counsel (LB-08).
15. **Decided auth values** (cite them, never call them OPEN): purpose-bound step-up of current password plus fresh TOTP, valid 15 minutes, for grant/invitation/revoke-all/factor/password/tenant-lifecycle operations (LB-06-F08); TOTP-only MFA for operators and administrators (OWNER-IDENTITY-001 as amended by LB-06-F08, effective at receipt R1); invitation expiry 72 h (OWNER-INVITE-001); BFF ceremony values recovery 1800 s, setup 259200 s, issuance 3 per account and purpose per hour, claim attempts 3, verification 3 per 900 s (AUTH-CEREMONY-LIFETIMES).
16. **Accessibility.** WCAG 2.2 AA; interactive targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7), with the 24 px WCAG floor only as a recorded exception. Copy uses `{currency}` and `{amount}` placeholders, never a literal currency amount (CLAUDE.md rule 7).
17. **Existing assets that are not there.** There is no `features/reference/` directory and the series does not create one: reference updates go to `backend/openapi.json` (regenerated), `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md`. There is no SBOM generator (feature 80 owns creating it). There is no `GET /health/ready`: the public probes are `GET /health` and `GET /health/detailed` (tenant-data-free) and operator readiness is `GET /platform/system/health`. The marketing-claim check is gate `[21]` (INV-TRUTH-027); a new check needs its own clause (gate `[41]`).
18. **Catalogue write-path gap.** No D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, and `graph_scope_policy.py` rejects any undeclared path. Every file that proposes a table, column or regenerated client therefore needs one catalogue-level GRAPH-TASKS rebind before its D3 can start; `new_paths` in an anchors file satisfies `check_specs.py` but does not widen graph scope. Files record this once in Dependencies and do not treat it as solved.
19. **Depends on.** Each header starts with the graph `requires` edges generated from the task catalogue (hard D3 prerequisites) and the co-delivered cluster; anything after "Functional context" is informative and is not a graph edge.
20. **Capability, event and metric names are working labels.** `docs/architecture/RBAC.md` defines no dotted capability vocabulary yet, and the files mix two-segment (`department.read`) and three-segment (`finance.settlement.allocate`) names. The target shape is `domain.resource.action`, assigned together with `catalogue_operation_id` by LB-09; a two-segment name is a working label to normalise then, and no name in a file creates authority (role labels, rank and wildcards never do). Metrics are snake_case with a unit suffix (`_total`, `_seconds`, `_bytes`, `_ratio`) and carry no tenant, learner or free-text label values. These names were shape-checked, not renamed, in the 2026-10-09 pass.

## Masterpiece audit 2026-10-09

An independent audit of all 97 specs against the Masterpiece (production-complete) workflow and its authorities, run in ten batches, followed by a cross-spec consistency pass over the specs, the anchors files and this README. Every gap that could be fixed in the spec text was fixed in place. "Unfixable" counts gaps that need an owner or lead decision; they are recorded as open items in the specs and listed below. In batch 8, the 3 gaps that were not fixed are the same 3 counted as unfixable.

| Batch | Gaps found | Fixed | Unfixable (owner decision) |
|---|---|---|---|
| 0 | 35 | 35 | 3 |
| 1 | 63 | 63 | 3 |
| 2 | 68 | 68 | 5 |
| 3 | 42 | 42 | 2 |
| 4 | 73 | 73 | 2 |
| 5 | 81 | 81 | 4 |
| 6 | 47 | 47 | 4 |
| 7 | 51 | 51 | 8 |
| 8 | 64 | 61 | 3 |
| 9 | 79 | 79 | 0 |
| **Total** | **603** | **600** | **34** |

The checker (`{"features": 97, "problems": 0}`) checks only structure and anchors, so it does not show that the content is right. The evidence for the content is the snapshot diff and the before/after pattern counts from the cross-spec pass. Examples: `44 px`/`44 dp` touch targets went from 55 to 1, `/api/v1` route prefixes from 68 to 0, references to the missing `features/reference/*.md` files from 18 to 0, and disabled-operation answers that used 403/404 or other codes from 28 to 1 (history text in O-53-4). The binding results are the "Cross-spec conventions" above.

Design changes made by the consistency pass that still need owner or lead confirmation:

1. `lms_attempts` was split into `lms_assignment_attempts` (65) and `lms_quiz_attempts` (71).
2. Feature 81's `security_incidents*` tables were renamed `privacy_incidents*`, because the live `security_incidents` table is feature 33's physical-security log.
3. Feature 96 adds its revocation columns to feature 21's `identity_invitations` instead of expanding `user_invitations_v2`.
4. `CONTROL_PLANE_GLOBAL` was folded into feature 14's proposed class vocabulary (`PLATFORM_CATALOGUE`, `PROVISIONING`, `CONTROL_PLANE`).
5. `RELEASE.OPERATION.DISABLED` is a working code name; O-53-4 decides its final status.

Not swept: capability, event and metric names were checked for shape only (see convention 20). Also not swept: GET routes with side effects outside feature 47, a row-by-row `tenant_id` check on child tables, and the `first_name`/`last_name` migration (BP-LOCALE-NAMES).

### Open owner decisions (deduplicated)

- **Decided, evidence still needed:** OWNER-OPS-001-TARGETS. Any RPO/RTO statement needs 7 green nights and a real-artifact restore receipt first.
- **Open, with an owner:**
  - LB-08 counsel matrix and retention periods (15 specs)
  - LB-07 school policy values (8 specs)
  - LB-34 rate-limit calibration
  - LB-33 performance budgets
  - LB-11 error-registry freeze
  - OWNER-UX-001 numeric budgets
  - LB-04-FACTS
  - PROFILE-R1 approval and the ADR-007 envelope
  - O-53-4, the disabled-operation status (due TRUST-R2, 2026-11-16)
  - Alert thresholds under OPS-ALERTING-001
  - Successors to OWNER-EXPORT-001 and OWNER-FILE-001
  - OWNER-IDENTITY-001 follow-ups: SameSite, alumni and applicant credentials, and widening the MFA population
- **Structural, no owner assigned:**
  - A catalogue-level rebind of `PRODUCT_DEVELOPMENT_TASKS.json` that adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to the write paths. Without it, almost no spec's tables can be delivered.
  - Approval of feature 14's closed catalogue class names.
  - The `first_name`/`last_name` NOT NULL VarChar(100) name-column migration (BP-LOCALE-NAMES).
- **Proposed decision ids not yet in the owner queue** (labelled proposed in the files): OWNER-TVET-001 and OWNER-TRANSCRIPT-001.
- **Consolidations:** recognition is specified twice (feature 03 and feature 63), and the five design changes listed above need confirmation.

## Feature catalog

"AC count" is the number of distinct acceptance criteria across the feature's tasks. "Graph tasks" is D1 (specification) plus D2 to D5 (implementation); "Depends on" shows cross-feature graph `requires` edges outside the feature's co-delivered cluster (feature numbers), derived from the task catalogue; each file's header lists every edge including in-cluster ones. "Release-profile status" counts the feature's owned register rows by their list in the draft `FIRST_SCHOOL_PORTAL_V1` (section 3: list A proposed ENABLED, list B owner-gated, list C disabled, referenced control prerequisites), generated from the profile and the task catalogue rather than from each file's prose; the profile itself is DRAFT, unapproved and `NOT_LISTED`, so nothing counted here is enabled.

| ID | File | BrightPath feature | Branch | Status | Depends on | Graph tasks | AC count | Release-profile status |
|----|------|--------------------|--------|--------|------------|-------------|----------|------------------------|
| 01 | [feature-01-academic-publication.md](feature-01-academic-publication.md) | `BPA-ACADEMIC-PUBLICATION` | `feature/01-academic-publication` | Draft | 08, 09, 57 (co-delivered with 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 65 | 7 list A (proposed ENABLED); 3 list B (owner-gated); 2 full scope, not in profile |
| 02 | [feature-02-academic-structure.md](feature-02-academic-structure.md) | `BPA-ACADEMIC-STRUCTURE` | `feature/02-academic-structure` | Draft | 89 (co-delivered with 01, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 8 | 2 list A (proposed ENABLED); 1 full scope, not in profile |
| 03 | [feature-03-activities.md](feature-03-activities.md) | `BPA-ACTIVITIES` | `feature/03-activities` | Draft | none | D1-D5 (5) | 6 | 6 full scope, not in profile |
| 04 | [feature-04-admissions.md](feature-04-admissions.md) | `BPA-ADMISSIONS` | `feature/04-admissions` | Draft | 05, 09, 15, 19, 26 | D1-D5 (5) | 36 | 4 list B (owner-gated); 2 control prerequisite; 10 full scope, not in profile |
| 05 | [feature-05-auth-ceremonies.md](feature-05-auth-ceremonies.md) | `BPA-AUTH-CEREMONIES` | `feature/05-auth-ceremonies` | Draft | 08 (co-delivered with 01, 02, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 57 | 2 list A (proposed ENABLED); 2 list B (owner-gated); 4 list C (disabled); 2 full scope, not in profile |
| 06 | [feature-06-boarding.md](feature-06-boarding.md) | `BPA-BOARDING` | `feature/06-boarding` | Draft | none | D1-D5 (5) | 9 | 9 full scope, not in profile |
| 07 | [feature-07-clinical.md](feature-07-clinical.md) | `BPA-CLINICAL` | `feature/07-clinical` | Draft | none | D1-D5 (5) | 8 | 8 full scope, not in profile |
| 08 | [feature-08-cohort-profiles.md](feature-08-cohort-profiles.md) | `BPA-COHORT-PROFILES` | `feature/08-cohort-profiles` | Draft | 26, 35 | D1-D5 (5) | 19 | 1 list A (proposed ENABLED); 1 control prerequisite; 3 full scope, not in profile |
| 09 | [feature-09-communication-moderation.md](feature-09-communication-moderation.md) | `BPA-COMMUNICATION-MODERATION` | `feature/09-communication-moderation` | Draft | 26 | D1-D5 (5) | 54 | 6 list C (disabled); 15 full scope, not in profile |
| 10 | [feature-10-counseling.md](feature-10-counseling.md) | `BPA-COUNSELING` | `feature/10-counseling` | Draft | none | D1-D5 (5) | 6 | 6 full scope, not in profile |
| 11 | [feature-11-country-profiles.md](feature-11-country-profiles.md) | `BPA-COUNTRY-PROFILES` | `feature/11-country-profiles` | Draft | 08, 15, 39 | D1-D5 (5) | 12 | 1 control prerequisite; 7 full scope, not in profile |
| 12 | [feature-12-department-acceptance.md](feature-12-department-acceptance.md) | `BPA-DEPARTMENT-ACCEPTANCE` | `feature/12-department-acceptance` | Draft | 15, 26 | D1-D5 (5) | 1 | 1 full scope, not in profile |
| 13 | [feature-13-department-policy.md](feature-13-department-policy.md) | `BPA-DEPARTMENT-POLICY` | `feature/13-department-policy` | Draft | none | D1-D5 (5) | 1 | 1 full scope, not in profile |
| 14 | [feature-14-domain-persistence.md](feature-14-domain-persistence.md) | `BPA-DOMAIN-PERSISTENCE` | `feature/14-domain-persistence` | Draft | 26 (co-delivered with 01, 02, 05, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 28 | 2 list A (proposed ENABLED); 1 list C (disabled); 1 control prerequisite; 9 full scope, not in profile |
| 15 | [feature-15-durable-process.md](feature-15-durable-process.md) | `BPA-DURABLE-PROCESS` | `feature/15-durable-process` | Draft | 09, 26, 35, 57 (co-delivered with 01, 02, 05, 14, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 78 | 1 list A (proposed ENABLED); 7 list B (owner-gated); 3 control prerequisite; 4 full scope, not in profile |
| 16 | [feature-16-employment-protected-decisions.md](feature-16-employment-protected-decisions.md) | `BPA-EMPLOYMENT-PROTECTED-DECISIONS` | `feature/16-employment-protected-decisions` | Draft | 08, 15, 30, 42 | D1-D5 (5) | 19 | 19 full scope, not in profile |
| 17 | [feature-17-employment-relationships.md](feature-17-employment-relationships.md) | `BPA-EMPLOYMENT-RELATIONSHIPS` | `feature/17-employment-relationships` | Draft | 15, 21, 26, 30 | D1-D5 (5) | 5 | 5 full scope, not in profile |
| 18 | [feature-18-finance-adjustments.md](feature-18-finance-adjustments.md) | `BPA-FINANCE-ADJUSTMENTS` | `feature/18-finance-adjustments` | Draft | 08, 09, 26 (co-delivered with 01, 02, 05, 14, 15, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 36 | 3 list A (proposed ENABLED); 1 list B (owner-gated); 5 list C (disabled); 5 full scope, not in profile |
| 19 | [feature-19-finance-collection.md](feature-19-finance-collection.md) | `BPA-FINANCE-COLLECTION` | `feature/19-finance-collection` | Draft | 09 (co-delivered with 01, 02, 05, 14, 15, 18, 21, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 69 | 3 list A (proposed ENABLED); 3 list B (owner-gated); 4 list C (disabled); 6 full scope, not in profile |
| 20 | [feature-20-ict-support.md](feature-20-ict-support.md) | `BPA-ICT-SUPPORT` | `feature/20-ict-support` | Draft | none | D1-D5 (5) | 5 | 5 full scope, not in profile |
| 21 | [feature-21-identity-relationships.md](feature-21-identity-relationships.md) | `BPA-IDENTITY-RELATIONSHIPS` | `feature/21-identity-relationships` | Draft | 09 (co-delivered with 01, 02, 05, 14, 15, 18, 19, 30, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 49 | 3 list A (proposed ENABLED); 3 list B (owner-gated); 3 list C (disabled); 3 full scope, not in profile |
| 22 | [feature-22-learner-membership.md](feature-22-learner-membership.md) | `BPA-LEARNER-MEMBERSHIP` | `feature/22-learner-membership` | Draft | 05, 09, 14, 15, 21, 26, 31 | D1-D5 (5) | 30 | 6 list C (disabled); 1 full scope, not in profile |
| 23 | [feature-23-library.md](feature-23-library.md) | `BPA-LIBRARY` | `feature/23-library` | Draft | none | D1-D5 (5) | 10 | 10 full scope, not in profile |
| 24 | [feature-24-locale-policy.md](feature-24-locale-policy.md) | `BPA-LOCALE-POLICY` | `feature/24-locale-policy` | Draft | 09, 18, 19, 21, 22, 26, 31, 73 | D1-D5 (5) | 12 | 2 list A (proposed ENABLED); 2 list B (owner-gated); 1 full scope, not in profile |
| 25 | [feature-25-native-offline-journeys.md](feature-25-native-offline-journeys.md) | `BPA-NATIVE-OFFLINE-JOURNEYS` | `feature/25-native-offline-journeys` | Draft | 01, 09, 19, 31, 39, 52, 57, 89 | D1-D5 (5) | 7 | 1 control prerequisite |
| 26 | [feature-26-native-session-custody.md](feature-26-native-session-custody.md) | `BPA-NATIVE-SESSION-CUSTODY` | `feature/26-native-session-custody` | Draft | none (co-delivered with 35) | D1-D5 (5) | 59 | 1 list B (owner-gated); 2 list C (disabled); 5 control prerequisite; 2 full scope, not in profile |
| 27 | [feature-27-offline-boundaries.md](feature-27-offline-boundaries.md) | `BPA-OFFLINE-BOUNDARIES` | `feature/27-offline-boundaries` | Draft | 09, 26, 57 | D1-D5 (5) | 4 | 4 full scope, not in profile |
| 28 | [feature-28-offline-recovery.md](feature-28-offline-recovery.md) | `BPA-OFFLINE-RECOVERY` | `feature/28-offline-recovery` | Draft | 15, 26, 57 | D1-D5 (5) | 2 | 1 full scope, not in profile |
| 29 | [feature-29-payroll.md](feature-29-payroll.md) | `BPA-PAYROLL` | `feature/29-payroll` | Draft | 26, 52 | D1-D5 (5) | 16 | 15 full scope, not in profile |
| 30 | [feature-30-principal-capabilities.md](feature-30-principal-capabilities.md) | `BPA-PRINCIPAL-CAPABILITIES` | `feature/30-principal-capabilities` | Draft | 09 (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 31, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 18 | 2 list A (proposed ENABLED); 1 list B (owner-gated); 5 full scope, not in profile |
| 31 | [feature-31-record-boundaries.md](feature-31-record-boundaries.md) | `BPA-RECORD-BOUNDARIES` | `feature/31-record-boundaries` | Draft | none (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 30, 36, 37, 39, 42, 52, 73) | D1-D5 (5) | 90 | 10 list A (proposed ENABLED); 5 list B (owner-gated); 2 list C (disabled); 3 full scope, not in profile |
| 32 | [feature-32-recruitment.md](feature-32-recruitment.md) | `BPA-RECRUITMENT` | `feature/32-recruitment` | Draft | 26 | D1-D5 (5) | 9 | 6 full scope, not in profile |
| 33 | [feature-33-security-operations.md](feature-33-security-operations.md) | `BPA-SECURITY-OPERATIONS` | `feature/33-security-operations` | Draft | none | D1-D5 (5) | 5 | 5 full scope, not in profile |
| 34 | [feature-34-session-custody.md](feature-34-session-custody.md) | `BPA-SESSION-CUSTODY` | `feature/34-session-custody` | Draft | 05, 08, 15, 26, 36, 42 | D1-D5 (5) | 3 | 3 full scope, not in profile |
| 35 | [feature-35-surface-contracts.md](feature-35-surface-contracts.md) | `BPA-SURFACE-CONTRACTS` | `feature/35-surface-contracts` | Draft | none (co-delivered with 26) | D1-D5 (5) | 15 | 2 control prerequisite; 6 full scope, not in profile |
| 36 | [feature-36-tenancy-lifecycle.md](feature-36-tenancy-lifecycle.md) | `BPA-TENANCY-LIFECYCLE` | `feature/36-tenancy-lifecycle` | Draft | 26 (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 37, 39, 42, 52, 73) | D1-D5 (5) | 38 | 2 list A (proposed ENABLED); 1 list B (owner-gated); 4 list C (disabled); 1 control prerequisite; 9 full scope, not in profile |
| 37 | [feature-37-tenant-isolation.md](feature-37-tenant-isolation.md) | `BPA-TENANT-ISOLATION` | `feature/37-tenant-isolation` | Draft | 26 (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 39, 42, 52, 73) | D1-D5 (5) | 18 | 2 list A (proposed ENABLED); 1 control prerequisite; 5 full scope, not in profile |
| 38 | [feature-38-transport.md](feature-38-transport.md) | `BPA-TRANSPORT` | `feature/38-transport` | Draft | none | D1-D5 (5) | 7 | 7 full scope, not in profile |
| 39 | [feature-39-typed-offline.md](feature-39-typed-offline.md) | `BPA-TYPED-OFFLINE` | `feature/39-typed-offline` | Draft | 26, 57 (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 42, 52, 73) | D1-D5 (5) | 19 | 3 control prerequisite; 1 full scope, not in profile |
| 40 | [feature-40-ux-accessibility.md](feature-40-ux-accessibility.md) | `BPA-UX-ACCESSIBILITY` | `feature/40-ux-accessibility` | Draft | 01, 11, 15, 25, 26, 31 | D1-D5 (5) | 13 | 13 full scope, not in profile |
| 41 | [feature-41-ux-journeys.md](feature-41-ux-journeys.md) | `BPA-UX-JOURNEYS` | `feature/41-ux-journeys` | Draft | 21, 25, 28, 30, 39 | D1-D5 (5) | 10 | 9 full scope, not in profile |
| 42 | [feature-42-web-native-credentials.md](feature-42-web-native-credentials.md) | `BPA-WEB-NATIVE-CREDENTIALS` | `feature/42-web-native-credentials` | Draft | 26 (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 52, 73) | D1-D5 (5) | 35 | 3 list A (proposed ENABLED); 1 list B (owner-gated); 1 list C (disabled); 1 control prerequisite; 4 full scope, not in profile |
| 43 | [feature-43-work-and-leave.md](feature-43-work-and-leave.md) | `BPA-WORK-AND-LEAVE` | `feature/43-work-and-leave` | Draft | none | D1-D5 (5) | 13 | 12 full scope, not in profile |
| 44 | [feature-44-alumni-contribution-model.md](feature-44-alumni-contribution-model.md) | `BPB-ALUMNI-CONTRIBUTION-MODEL` | `feature/44-alumni-contribution-model` | Draft | none | D1-D5 (5) | 5 | 5 full scope, not in profile |
| 45 | [feature-45-alumni-directory-mentorship.md](feature-45-alumni-directory-mentorship.md) | `BPB-ALUMNI-DIRECTORY-MENTORSHIP` | `feature/45-alumni-directory-mentorship` | Draft | none | D1-D5 (5) | 6 | 6 full scope, not in profile |
| 46 | [feature-46-alumni-event-model.md](feature-46-alumni-event-model.md) | `BPB-ALUMNI-EVENT-MODEL` | `feature/46-alumni-event-model` | Draft | none | D1-D5 (5) | 8 | 8 full scope, not in profile |
| 47 | [feature-47-alumni-jobs-community.md](feature-47-alumni-jobs-community.md) | `BPB-ALUMNI-JOBS-COMMUNITY` | `feature/47-alumni-jobs-community` | Draft | none | D1-D5 (5) | 6 | 6 full scope, not in profile |
| 48 | [feature-48-alumni-onboarding-events-contribution.md](feature-48-alumni-onboarding-events-contribution.md) | `BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION` | `feature/48-alumni-onboarding-events-contribution` | Draft | 09, 18, 19, 52, 62 | D1-D5 (5) | 13 | 11 full scope, not in profile |
| 49 | [feature-49-alumni-outcomes-international.md](feature-49-alumni-outcomes-international.md) | `BPB-ALUMNI-OUTCOMES-INTERNATIONAL` | `feature/49-alumni-outcomes-international` | Draft | none | D1-D5 (5) | 8 | 8 full scope, not in profile |
| 50 | [feature-50-alumni-profile-consent.md](feature-50-alumni-profile-consent.md) | `BPB-ALUMNI-PROFILE-CONSENT` | `feature/50-alumni-profile-consent` | Draft | none | D1-D5 (5) | 11 | 11 full scope, not in profile |
| 51 | [feature-51-api-authority.md](feature-51-api-authority.md) | `BPB-API-AUTHORITY` | `feature/51-api-authority` | Draft | 04, 08, 11, 15, 19, 37, 39, 42 | D1-D5 (5) | 3 | 3 full scope, not in profile |
| 52 | [feature-52-api-cohort-export.md](feature-52-api-cohort-export.md) | `BPB-API-COHORT-EXPORT` | `feature/52-api-cohort-export` | Draft | none (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 73) | D1-D5 (5) | 21 | 2 list B (owner-gated); 2 control prerequisite; 1 full scope, not in profile |
| 53 | [feature-53-api-dto-errors.md](feature-53-api-dto-errors.md) | `BPB-API-DTO-ERRORS` | `feature/53-api-dto-errors` | Draft | 25 | D1-D5 (5) | 1 | 1 full scope, not in profile |
| 54 | [feature-54-api-file-issuance.md](feature-54-api-file-issuance.md) | `BPB-API-FILE-ISSUANCE` | `feature/54-api-file-issuance` | Draft | 15, 26, 52 | D1-D5 (5) | 4 | 3 full scope, not in profile |
| 55 | [feature-55-api-provider-observability.md](feature-55-api-provider-observability.md) | `BPB-API-PROVIDER-OBSERVABILITY` | `feature/55-api-provider-observability` | Draft | 19 | D1-D5 (5) | 4 | 4 full scope, not in profile |
| 56 | [feature-56-api-replay.md](feature-56-api-replay.md) | `BPB-API-REPLAY` | `feature/56-api-replay` | Draft | none | D1-D5 (5) | 6 | 3 full scope, not in profile |
| 57 | [feature-57-api-sync.md](feature-57-api-sync.md) | `BPB-API-SYNC` | `feature/57-api-sync` | Draft | none | D1-D5 (5) | 52 | 6 list C (disabled); 8 full scope, not in profile |
| 58 | [feature-58-asset-stock-journeys.md](feature-58-asset-stock-journeys.md) | `BPB-ASSET-STOCK-JOURNEYS` | `feature/58-asset-stock-journeys` | Draft | none | D1-D5 (5) | 11 | 9 full scope, not in profile |
| 59 | [feature-59-asset-stock-model.md](feature-59-asset-stock-model.md) | `BPB-ASSET-STOCK-MODEL` | `feature/59-asset-stock-model` | Draft | none | D1-D5 (5) | 8 | 8 full scope, not in profile |
| 60 | [feature-60-conduct-due-process.md](feature-60-conduct-due-process.md) | `BPB-CONDUCT-DUE-PROCESS` | `feature/60-conduct-due-process` | Draft | none | D1-D5 (5) | 19 | 19 full scope, not in profile |
| 61 | [feature-61-full-platform-coverage.md](feature-61-full-platform-coverage.md) | `BPB-FULL-PLATFORM-COVERAGE` | `feature/61-full-platform-coverage` | Draft | none | D1-D5 (5) | 2 | 2 full scope, not in profile |
| 62 | [feature-62-institution-model.md](feature-62-institution-model.md) | `BPB-INSTITUTION-MODEL` | `feature/62-institution-model` | Draft | 09, 31, 37, 52 | D1-D5 (5) | 19 | 17 full scope, not in profile |
| 63 | [feature-63-lms-analytics-recognition.md](feature-63-lms-analytics-recognition.md) | `BPB-LMS-ANALYTICS-RECOGNITION` | `feature/63-lms-analytics-recognition` | Draft | 83 | D1-D5 (5) | 3 | 3 full scope, not in profile |
| 64 | [feature-64-lms-assignment-journey.md](feature-64-lms-assignment-journey.md) | `BPB-LMS-ASSIGNMENT-JOURNEY` | `feature/64-lms-assignment-journey` | Draft | none | D1-D5 (5) | 5 | 4 full scope, not in profile |
| 65 | [feature-65-lms-assignment-model.md](feature-65-lms-assignment-model.md) | `BPB-LMS-ASSIGNMENT-MODEL` | `feature/65-lms-assignment-model` | Draft | 15 | D1-D5 (5) | 7 | 7 full scope, not in profile |
| 66 | [feature-66-lms-content.md](feature-66-lms-content.md) | `BPB-LMS-CONTENT` | `feature/66-lms-content` | Draft | none | D1-D5 (5) | 9 | 9 full scope, not in profile |
| 67 | [feature-67-lms-discussion-unlocking.md](feature-67-lms-discussion-unlocking.md) | `BPB-LMS-DISCUSSION-UNLOCKING` | `feature/67-lms-discussion-unlocking` | Draft | none | D1-D5 (5) | 15 | 14 full scope, not in profile |
| 68 | [feature-68-lms-forum-model.md](feature-68-lms-forum-model.md) | `BPB-LMS-FORUM-MODEL` | `feature/68-lms-forum-model` | Draft | none | D1-D5 (5) | 3 | 3 full scope, not in profile |
| 69 | [feature-69-lms-offline-experience.md](feature-69-lms-offline-experience.md) | `BPB-LMS-OFFLINE-EXPERIENCE` | `feature/69-lms-offline-experience` | Draft | 26, 57 | D1-D5 (5) | 10 | 10 full scope, not in profile |
| 70 | [feature-70-lms-quiz-journey.md](feature-70-lms-quiz-journey.md) | `BPB-LMS-QUIZ-JOURNEY` | `feature/70-lms-quiz-journey` | Draft | 01 | D1-D5 (5) | 2 | 2 full scope, not in profile |
| 71 | [feature-71-lms-quiz-model.md](feature-71-lms-quiz-model.md) | `BPB-LMS-QUIZ-MODEL` | `feature/71-lms-quiz-model` | Draft | none | D1-D5 (5) | 8 | 8 full scope, not in profile |
| 72 | [feature-72-lms-video-provider.md](feature-72-lms-video-provider.md) | `BPB-LMS-VIDEO-PROVIDER` | `feature/72-lms-video-provider` | Draft | 56, 73 | D1-D5 (5) | 5 | 5 full scope, not in profile |
| 73 | [feature-73-provider-custody.md](feature-73-provider-custody.md) | `BPB-PROVIDER-CUSTODY` | `feature/73-provider-custody` | Draft | none (co-delivered with 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52) | D1-D5 (5) | 13 | 1 control prerequisite; 4 full scope, not in profile |
| 74 | [feature-74-provider-data-exchange.md](feature-74-provider-data-exchange.md) | `BPB-PROVIDER-DATA-EXCHANGE` | `feature/74-provider-data-exchange` | Draft | 08, 42, 83 | D1-D5 (5) | 3 | 1 control prerequisite; 2 full scope, not in profile |
| 75 | [feature-75-provider-money-messages-identity.md](feature-75-provider-money-messages-identity.md) | `BPB-PROVIDER-MONEY-MESSAGES-IDENTITY` | `feature/75-provider-money-messages-identity` | Draft | 05, 09, 19, 73 | D1-D5 (5) | 4 | 4 full scope, not in profile |
| 76 | [feature-76-provider-webhook-delivery.md](feature-76-provider-webhook-delivery.md) | `BPB-PROVIDER-WEBHOOK-DELIVERY` | `feature/76-provider-webhook-delivery` | Draft | 08 | D1-D5 (5) | 4 | 4 full scope, not in profile |
| 77 | [feature-77-research-supervision.md](feature-77-research-supervision.md) | `BPB-RESEARCH-SUPERVISION` | `feature/77-research-supervision` | Draft | none | D1-D5 (5) | 15 | 15 full scope, not in profile |
| 78 | [feature-78-security-audit.md](feature-78-security-audit.md) | `BPB-SECURITY-AUDIT` | `feature/78-security-audit` | Draft | 15, 37 | D1-D5 (5) | 2 | 1 list C (disabled) |
| 79 | [feature-79-security-content-headers.md](feature-79-security-content-headers.md) | `BPB-SECURITY-CONTENT-HEADERS` | `feature/79-security-content-headers` | Draft | none | D1-D5 (5) | 3 | 3 full scope, not in profile |
| 80 | [feature-80-security-keys-supply-chain.md](feature-80-security-keys-supply-chain.md) | `BPB-SECURITY-KEYS-SUPPLY-CHAIN` | `feature/80-security-keys-supply-chain` | Draft | 26 | D1-D5 (5) | 6 | 1 control prerequisite; 4 full scope, not in profile |
| 81 | [feature-81-security-operations-incidents.md](feature-81-security-operations-incidents.md) | `BPB-SECURITY-OPERATIONS-INCIDENTS` | `feature/81-security-operations-incidents` | Draft | none | D1-D5 (5) | 9 | 1 list B (owner-gated); 1 control prerequisite; 4 full scope, not in profile |
| 82 | [feature-82-security-principal-threat.md](feature-82-security-principal-threat.md) | `BPB-SECURITY-PRINCIPAL-THREAT` | `feature/82-security-principal-threat` | Draft | 05, 42 | D1-D5 (5) | 7 | 1 control prerequisite; 6 full scope, not in profile |
| 83 | [feature-83-security-privacy-telemetry.md](feature-83-security-privacy-telemetry.md) | `BPB-SECURITY-PRIVACY-TELEMETRY` | `feature/83-security-privacy-telemetry` | Draft | 08, 24, 42, 52 | D1-D5 (5) | 22 | 4 list B (owner-gated); 1 list C (disabled); 2 control prerequisite; 2 full scope, not in profile |
| 84 | [feature-84-tertiary-admission-progression.md](feature-84-tertiary-admission-progression.md) | `BPB-TERTIARY-ADMISSION-PROGRESSION` | `feature/84-tertiary-admission-progression` | Draft | 04, 05, 14, 22, 31 | D1-D5 (5) | 16 | 16 full scope, not in profile |
| 85 | [feature-85-tertiary-attendance-capture.md](feature-85-tertiary-attendance-capture.md) | `BPB-TERTIARY-ATTENDANCE-CAPTURE` | `feature/85-tertiary-attendance-capture` | Draft | 01, 31 | D1-D5 (5) | 10 | 10 full scope, not in profile |
| 86 | [feature-86-tertiary-attendance-decisions.md](feature-86-tertiary-attendance-decisions.md) | `BPB-TERTIARY-ATTENDANCE-DECISIONS` | `feature/86-tertiary-attendance-decisions` | Draft | 31, 52 | D1-D5 (5) | 10 | 10 full scope, not in profile |
| 87 | [feature-87-tertiary-examination.md](feature-87-tertiary-examination.md) | `BPB-TERTIARY-EXAMINATION` | `feature/87-tertiary-examination` | Draft | none | D1-D5 (5) | 22 | 21 full scope, not in profile |
| 88 | [feature-88-tertiary-registration.md](feature-88-tertiary-registration.md) | `BPB-TERTIARY-REGISTRATION` | `feature/88-tertiary-registration` | Draft | 01, 89 | D1-D5 (5) | 23 | 20 full scope, not in profile |
| 89 | [feature-89-tertiary-timetable.md](feature-89-tertiary-timetable.md) | `BPB-TERTIARY-TIMETABLE` | `feature/89-tertiary-timetable` | Draft | none | D1-D5 (5) | 15 | 4 list B (owner-gated); 3 full scope, not in profile |
| 90 | [feature-90-transcript-gpa.md](feature-90-transcript-gpa.md) | `BPB-TRANSCRIPT-GPA` | `feature/90-transcript-gpa` | Draft | 01, 15, 52, 83 | D1-D5 (5) | 14 | 14 full scope, not in profile |
| 91 | [feature-91-tvet-competency.md](feature-91-tvet-competency.md) | `BPB-TVET-COMPETENCY` | `feature/91-tvet-competency` | Draft | none | D1-D5 (5) | 8 | 8 full scope, not in profile |
| 92 | [feature-92-tvet-placement.md](feature-92-tvet-placement.md) | `BPB-TVET-PLACEMENT` | `feature/92-tvet-placement` | Draft | 57 | D1-D5 (5) | 9 | 8 full scope, not in profile |
| 93 | [feature-93-workflow-account-release-recovery.md](feature-93-workflow-account-release-recovery.md) | `BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY` | `feature/93-workflow-account-release-recovery` | Draft | 08, 18, 24, 81, 83 | D1-D5 (5) | 7 | 4 list C (disabled); 3 full scope, not in profile |
| 94 | [feature-94-workflow-contract.md](feature-94-workflow-contract.md) | `BPB-WORKFLOW-CONTRACT` | `feature/94-workflow-contract` | Draft | none | D1-D5 (5) | 3 | 3 full scope, not in profile |
| 95 | [feature-95-workflow-files-offline-jobs.md](feature-95-workflow-files-offline-jobs.md) | `BPB-WORKFLOW-FILES-OFFLINE-JOBS` | `feature/95-workflow-files-offline-jobs` | Draft | 15, 26, 52, 57 | D1-D5 (5) | 2 | 2 full scope, not in profile |
| 96 | [feature-96-workflow-identity-enrolment.md](feature-96-workflow-identity-enrolment.md) | `BPB-WORKFLOW-IDENTITY-ENROLMENT` | `feature/96-workflow-identity-enrolment` | Draft | 04, 05, 14, 21, 22, 31, 36 | D1-D5 (5) | 3 | 1 list A (proposed ENABLED); 1 full scope, not in profile |
| 97 | [feature-97-canonical-controls.md](feature-97-canonical-controls.md) | `CANONICAL-CONTROLS` | `feature/97-canonical-controls` | Draft | none | D1-D5 (5) | 1 | 1 control prerequisite |

## Implementation order

Derived from the cross-feature `requires` edges of `PRODUCT_DEVELOPMENT_TASKS.json` (strongly connected groups are delivered together, because each side needs the other's D3 before its own D4/D5). Features in the same wave have no edge between them and may run in parallel. Every wave also needs `GRAPH-SETUP` and `BLUEPRINT-SEMANTICS` proved first, and within a feature D1 comes before D2 to D5. The order is graph admissibility only: it is not a product priority, and the controlled first-school release is bounded by `FIRST_SCHOOL_PORTAL_V1` list A, not by this list.

1. **Wave 1:** 03 BPA-ACTIVITIES; 06 BPA-BOARDING; 07 BPA-CLINICAL; 10 BPA-COUNSELING; 13 BPA-DEPARTMENT-POLICY; 20 BPA-ICT-SUPPORT; 23 BPA-LIBRARY; [26 BPA-NATIVE-SESSION-CUSTODY, 35 BPA-SURFACE-CONTRACTS]; 33 BPA-SECURITY-OPERATIONS; 38 BPA-TRANSPORT; 43 BPA-WORK-AND-LEAVE; 44 BPB-ALUMNI-CONTRIBUTION-MODEL; 45 BPB-ALUMNI-DIRECTORY-MENTORSHIP; 46 BPB-ALUMNI-EVENT-MODEL; 47 BPB-ALUMNI-JOBS-COMMUNITY; 49 BPB-ALUMNI-OUTCOMES-INTERNATIONAL; 50 BPB-ALUMNI-PROFILE-CONSENT; 56 BPB-API-REPLAY; 57 BPB-API-SYNC; 58 BPB-ASSET-STOCK-JOURNEYS; 59 BPB-ASSET-STOCK-MODEL; 60 BPB-CONDUCT-DUE-PROCESS; 61 BPB-FULL-PLATFORM-COVERAGE; 64 BPB-LMS-ASSIGNMENT-JOURNEY; 66 BPB-LMS-CONTENT; 67 BPB-LMS-DISCUSSION-UNLOCKING; 68 BPB-LMS-FORUM-MODEL; 71 BPB-LMS-QUIZ-MODEL; 77 BPB-RESEARCH-SUPERVISION; 79 BPB-SECURITY-CONTENT-HEADERS; 81 BPB-SECURITY-OPERATIONS-INCIDENTS; 87 BPB-TERTIARY-EXAMINATION; 89 BPB-TERTIARY-TIMETABLE; 91 BPB-TVET-COMPETENCY; 94 BPB-WORKFLOW-CONTRACT; 97 CANONICAL-CONTROLS
2. **Wave 2:** 08 BPA-COHORT-PROFILES; 09 BPA-COMMUNICATION-MODERATION; 32 BPA-RECRUITMENT; 69 BPB-LMS-OFFLINE-EXPERIENCE; 80 BPB-SECURITY-KEYS-SUPPLY-CHAIN; 92 BPB-TVET-PLACEMENT
3. **Wave 3:** [01 BPA-ACADEMIC-PUBLICATION, 02 BPA-ACADEMIC-STRUCTURE, 05 BPA-AUTH-CEREMONIES, 14 BPA-DOMAIN-PERSISTENCE, 15 BPA-DURABLE-PROCESS, 18 BPA-FINANCE-ADJUSTMENTS, 19 BPA-FINANCE-COLLECTION, 21 BPA-IDENTITY-RELATIONSHIPS, 30 BPA-PRINCIPAL-CAPABILITIES, 31 BPA-RECORD-BOUNDARIES, 36 BPA-TENANCY-LIFECYCLE, 37 BPA-TENANT-ISOLATION, 39 BPA-TYPED-OFFLINE, 42 BPA-WEB-NATIVE-CREDENTIALS, 52 BPB-API-COHORT-EXPORT, 73 BPB-PROVIDER-CUSTODY]; 27 BPA-OFFLINE-BOUNDARIES; 76 BPB-PROVIDER-WEBHOOK-DELIVERY
4. **Wave 4:** 04 BPA-ADMISSIONS; 11 BPA-COUNTRY-PROFILES; 12 BPA-DEPARTMENT-ACCEPTANCE; 16 BPA-EMPLOYMENT-PROTECTED-DECISIONS; 17 BPA-EMPLOYMENT-RELATIONSHIPS; 22 BPA-LEARNER-MEMBERSHIP; 25 BPA-NATIVE-OFFLINE-JOURNEYS; 28 BPA-OFFLINE-RECOVERY; 29 BPA-PAYROLL; 34 BPA-SESSION-CUSTODY; 54 BPB-API-FILE-ISSUANCE; 55 BPB-API-PROVIDER-OBSERVABILITY; 62 BPB-INSTITUTION-MODEL; 65 BPB-LMS-ASSIGNMENT-MODEL; 70 BPB-LMS-QUIZ-JOURNEY; 72 BPB-LMS-VIDEO-PROVIDER; 75 BPB-PROVIDER-MONEY-MESSAGES-IDENTITY; 78 BPB-SECURITY-AUDIT; 82 BPB-SECURITY-PRINCIPAL-THREAT; 85 BPB-TERTIARY-ATTENDANCE-CAPTURE; 86 BPB-TERTIARY-ATTENDANCE-DECISIONS; 88 BPB-TERTIARY-REGISTRATION; 95 BPB-WORKFLOW-FILES-OFFLINE-JOBS
5. **Wave 5:** 24 BPA-LOCALE-POLICY; 40 BPA-UX-ACCESSIBILITY; 41 BPA-UX-JOURNEYS; 48 BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION; 51 BPB-API-AUTHORITY; 53 BPB-API-DTO-ERRORS; 84 BPB-TERTIARY-ADMISSION-PROGRESSION; 96 BPB-WORKFLOW-IDENTITY-ENROLMENT
6. **Wave 6:** 83 BPB-SECURITY-PRIVACY-TELEMETRY
7. **Wave 7:** 63 BPB-LMS-ANALYTICS-RECOGNITION; 74 BPB-PROVIDER-DATA-EXCHANGE; 90 BPB-TRANSCRIPT-GPA; 93 BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY

Bracketed groups are co-delivered clusters.

## Checker

```bash
# whole set (exit 0 means every feature passes)
python3 -B features/check_specs.py <repo-root>

# one or more features by BrightPath feature id
python3 -B features/check_specs.py <repo-root> CANONICAL-CONTROLS BPA-ADMISSIONS
```

The checker reads `docs/product/PRODUCT_DEVELOPMENT_TASKS.json` and fails when, for any feature: the spec file or `anchors/<ID>.json` is missing or duplicated; a header field (`Feature ID`, `BrightPath feature`, `Branch pattern`, `Status`, `Created`, `Input`, `Graph tasks`, `Depends on`) is empty; any of the ordered `## ` sections is missing or out of order; an anchor count differs from the task's `ac_map`; an anchor's requirement or acceptance id differs from the catalogue; an acceptance id is absent from the spec text; an anchor does not match the graph grammar, uses the wrong kind for D1 versus D2 to D5, or points at a file outside the task's write paths and `new_paths`. Do not edit `_TEMPLATE.md`, `check_specs.py` or `_examples/` when adding or changing a feature.

## Layout

```text
features/
  README.md          this file
  _TEMPLATE.md       section skeleton (do not edit)
  _examples/         OC SpecKit reference examples (do not edit)
  check_specs.py     conformance checker (do not edit)
  feature-NN-*.md    one specification per graph feature bucket
  anchors/<ID>.json  executable test anchors per graph task
```

