# Feature: Full-Platform Coverage Honesty

**Feature ID:** 61
**BrightPath feature:** BPB-FULL-PLATFORM-COVERAGE
**Branch pattern:** `feature/61-full-platform-coverage`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Keep the whole African education roadmap (54 countries, pre-primary to postgraduate, TVET) accounted for and refuse every availability or completion claim that a pilot profile cannot prove, so unfinished families stay visibly open instead of silently dropped.
**Graph tasks:** PRODUCT-D1-BPB-FULL-PLATFORM-COVERAGE (spec) · PRODUCT-D2..D5-BPB-FULL-PLATFORM-COVERAGE (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 62 — Institution Model](feature-62-institution-model.md) (institution taxonomy and ADR-006 leaf rule the census counts against); the signed release-profile and operation-catalogue work under ADR-007 (LB-09, owned outside this feature) decides what is enabled
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0766-001`, `BP-BLUEPRINT-0767-001`; BLUEPRINT.md section 26.5; `CLAUDE.md` Product Vision and rule 7; ADR-006, ADR-007; `SHIPPING_SCOPE_DECISION.md`; `FIRST_SCHOOL_PORTAL_V1.md` sections 1 and 3; owner decisions LB-04, LB-05 (2026-10-07)

---

## User Stories

### US-61.1: Unfinished families stay counted
**As a** platform engineering lead reconciling the roadmap  
**I want to** move an unfinished capability family to a later tranche or keep its runtime disabled without removing it from the reconciliation  
**So that** no outstanding outcome or evidence disappears because a pilot is green

**Priority:** P1  
**Independent test:** Mark one family LATER_TRANCHE in the register fixture; the reconciliation count of unmapped required outcomes still includes it, its routes refuse, and the gate stays OPEN  
**Acceptance scenarios:** see ### US-61.1 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0766-001

### US-61.2: Pilot green never closes the full census
**As a** platform operator or release reviewer  
**I want to** see TVET, postgraduate and every country as required census cells even while a small pilot passes  
**So that** a pilot result cannot be read as full-platform completion or as support for a country or institution type

**Priority:** P1  
**Independent test:** Evaluate a census fixture that omits TVET, postgraduate or one country next to a fully green pilot profile; the completion gate returns OPEN with the missing cells named  
**Acceptance scenarios:** see ### US-61.2 under Acceptance Criteria  
**Requirements:** BP-BLUEPRINT-0767-001

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0766-001): The reconciliation register (`BLUEPRINT_RECONCILIATION.json`, `PRODUCT_REQUIREMENT_REGISTER.csv`) MUST keep every roadmap family as an individually addressable row whose state is exactly one of `EVIDENCED`, `ENABLED_IN_PROFILE`, `DISABLED_RUNTIME` or `LATER_TRANCHE`; moving a family to `LATER_TRANCHE` or `DISABLED_RUNTIME` MUST NOT delete the row, its source spans or its outstanding outcome and evidence. The state is recorded in the census fixture read by the helper, never by hand-editing register cells: a change to `PRODUCT_REQUIREMENT_REGISTER.csv` or `BLUEPRINT_RECONCILIATION.json` goes only through the governed graph rebind.
- **FR-002** (BP-BLUEPRINT-0766-001): The policy helper (`backend/src/common/graph-full-platform-coverage-policy-helper.ts`) MUST be a pure, deterministic function from (register rows, active profile rows) to `{ gate, openReasons[], counts }` where `counts` includes `unmapped_required_outcome` and `missing_country_institution_evidence`, the two signals named by the source candidates BP-CAND-0766 and BP-CAND-0767.
- **FR-003** (BP-BLUEPRINT-0766-001): A family whose state is not `EVIDENCED` or `ENABLED_IN_PROFILE` MUST have no reachable success path: its routes, navigation entries and jobs are absent or answer a denial at the server, and knowing a URL does not bypass that (`BP-RELEASE-AC-001`). The institution-level controllers in `backend/src/institution/` MUST refuse a level (pre-primary, primary, junior secondary, secondary) that the active profile has not admitted. FR-009 is the one provisional exception. PROVISIONAL (ledger BM-238, owner confirms before main): a tertiary controller whose routes are typed catalogue bindings (the governed TVET record controllers) MAY run this family check as its first guard instead of in the route middleware; the global release containment then answers first, and the check still refuses before authentication and any domain read.
- **FR-004** (BP-BLUEPRINT-0766-001): No document, endpoint response, marketing text or UI label MAY state that a family, institution type, country, language or provider is available unless the active approved profile enables that exact row; a roadmap mention is a census cell, never an availability claim.
- **FR-005** (BP-BLUEPRINT-0767-001): The full census MUST enumerate, as required cells, every named institution type (pre-primary, primary, junior secondary, secondary, college, polytechnic, TVET, university, postgraduate) crossed with all 54 African countries and each capability family; omitting any type, family or country from the census input MUST fail the census check naming the missing cells.
- **FR-006** (BP-BLUEPRINT-0767-001): The full-platform completion gate and a profile gate MUST be two separate evaluations. A profile result (for example `FIRST_SCHOOL_PORTAL_V1`, one school, one country) MUST NOT satisfy, reduce or close the full-platform gate; the gate is `CLOSED` only when every required cell has retained evidence.
- **FR-007** (BP-BLUEPRINT-0766-001, BP-BLUEPRINT-0767-001): Any coverage read exposed by the backend MUST be platform-operator only, tenant-data-free and derived server-side; it MUST NOT accept a caller-chosen profile, tenant or country and MUST NOT include school content, learner data or secrets.
- **FR-008** (BP-BLUEPRINT-0766-001, BP-BLUEPRINT-0767-001): Named countries, languages, curricula, regulators and providers in discovery documents MUST be treated as candidates (`CLAUDE.md` rule 7); the helper counts them as census cells and never as activation defaults.
- **FR-009** (BP-BLUEPRINT-0766-001; PROVISIONAL: supervisor ruling 2026-12-23, owner confirms before main; ledger row BM-036): the family `BP-TERTIARY`, while its register state is `LATER_TRANCHE`, MUST be admitted at the route family check (`/university/*`, `/tvet/*`, `/tertiary/*`) in a runtime that is not release-restricted, so that each route's own guards decide. A runtime is not release-restricted only when `NODE_ENV` is exactly `development` or `test`, `VERCEL` is not `1` and `VERCEL_ENV` is not set (`isReleaseRestrictedRuntime`). A missing or unknown `NODE_ENV`, `NODE_ENV=production` and either Vercel marker MUST keep the refusal, until the owner signs a full-platform profile and the family state allows it. The exception admits no other family, changes no register state and lifts no `DISABLED_RUNTIME` family. Two consequences, stated plainly: a compiled image started with `NODE_ENV=development` counts as not release-restricted, so self-host staging opens the tertiary routes (`deploy/selfhost/docker-compose.staging.yml`), which is the intent of the ruling; and signing a full-platform profile alone will not admit `BP-TERTIARY` in a release-restricted runtime, because its state in `backend/src/common/full-platform-coverage-register.ts` must also change.

#### Proposed full-platform release profile clauses (not approved, not registered)

These clauses govern one unsigned document. Their ids are proposals: none is registered, none is an approval, and none enables a row. The proofs are in `backend/src/common/full-platform-release-profile.repo-contract.test.ts`.

- **PROPOSED-F61-FP-01** (BP-BLUEPRINT-0767-001): The full-platform release profile proposal MUST be one document, `docs/evidence/proposals/full-platform-v1-proposal-DRAFT.md`, that says it is a DRAFT, PROVISIONAL and unapproved proposal for the owner, is not a release profile, has activation state `NOT_LISTED`, records signature `NONE` and assigns no `catalogue_operation_id`.
- **PROPOSED-F61-FP-02** (BP-BLUEPRINT-0766-001): Its row table MUST carry every `PRODUCT_REQUIREMENT_REGISTER.csv` row whose id starts with `BP-SAAS-`, `BP-TENANT-` or `BP-PAYMENT-`, and every further row its terms depend on, exactly once, with a draft state of `PROPOSED` or `NOT_ADDRESSED`. A row a term names MUST be in that table as `PROPOSED`. No row is enabled.
- **PROPOSED-F61-FP-03** (BP-BLUEPRINT-0766-001): Every trial and payment term MUST cite a source defined in the proposal, and every source MUST state its authority. An order nobody signed MUST be recorded as a direction, not a signature.
- **PROPOSED-F61-FP-04** (BP-BLUEPRINT-0766-001): Where a term differs from an owner-ratified decision or a feature clause, the proposal MUST list an owner question naming both sides, and each row the question names MUST cite it.
- **PROPOSED-F61-FP-05** (BP-BLUEPRINT-0766-001): Every repository path the proposal cites as existing code MUST exist at the same revision. Code on an unmerged branch MUST NOT be cited as existing.
- **PROPOSED-F61-FP-06** (BP-BLUEPRINT-0766-001): The proposal MUST pass the FR-004 availability-claim scan with no enabled term.
- **PROPOSED-F61-FP-07** (BP-BLUEPRINT-0766-001): The proposal MUST partition the whole register: every `PRODUCT_REQUIREMENT_REGISTER.csv` row its row table does not list MUST be given the default state `NOT_ADDRESSED`, stated in the proposal, so that it stays disabled and no register row is left without a state.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0766-001`, `BP-BLUEPRINT-0767-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The register and the signed profile manifest (ADR-007) remain the only authority for what is enabled; this feature adds no new authority source and does not approve any profile.
- Per ADR-006 and `INV-AUTHZ-028` the runtime envelope is still OPEN, so `ReleaseAdmissionGuard` currently answers 503 `RELEASE_AUTHORITY_UNAVAILABLE` for every product route on Vercel/production; coverage reads are therefore verified in development and test runtimes only until the envelope exists.
- The census input (country list, institution-type list, capability-family list) is a versioned repository artifact reviewed with the register; this feature does not invent a country or regulator fact.
- The 767 reconciled Blueprint candidates are all `ACCEPTED` future specifications; none is marked implemented, so every family starts as `LATER_TRANCHE` or `DISABLED_RUNTIME` unless a retained evidence row says otherwise.

---

## Edge Cases

- A family is `ENABLED_IN_PROFILE` for the pilot country but has no evidence for any other country: the gate stays `OPEN` and names the other country cells.
- The same cell appears twice in the census input (duplicate row): the helper reports one cell and one `duplicate_census_cell` reason; it never counts it twice toward closure.
- A register row is deleted instead of re-stated as `LATER_TRANCHE`: the register-vs-Blueprint trace check fails (`SPEC-CASE requirement-trace`).
- The active profile lists a family the register does not know: the helper rejects the profile row (`unknown_family`) and enables nothing.
- An institution request arrives for a level that the active profile disables (for example a pre-primary stats read in the school-only profile): the server answers a denial with the `RELEASE`/`PROFILE` error code, not an empty 200 that looks like zero data.
- A country is spelled or coded differently in two inputs: the census uses the canonical country code set; an unmatched code is a failure, not a new country.

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor in `features/anchors/BPB-FULL-PLATFORM-COVERAGE.json` for each of D1..D5 (10 anchors).
- **SC-002**: A census fixture with TVET, postgraduate or any single country removed always evaluates to `gate = OPEN` with the removed cells listed, while the same fixture's pilot profile evaluates green.
- **SC-003**: Moving any family to `LATER_TRANCHE` or `DISABLED_RUNTIME` changes `unmapped_required_outcome` by zero (the family stays counted) and the family has zero reachable success paths in an exhaustive route probe of a release-restricted runtime (FR-009).
- **SC-004**: No generated document, OpenAPI description or UI string produced by this feature contains an availability claim for a row the active profile does not enable.

---

## Data Ownership & Isolation

The full-platform view is a control-plane concern, not a school view.

| Rule | Requirement |
|------|-------------|
| **Scope class** | Coverage reads are a closed-catalogue, platform-operator-only control-plane class (CLAUDE.md rule 5 and 8). They carry no `tenant_id` because they hold no tenant data; they MUST NOT be reachable with a tenant, school or group-root grant. |
| **Server-derived** | The active profile, country set and family set come from the signed manifest and the register on the server. A request cannot choose them (`ADR-007` section 6). |
| **School data** | Institution-level routes (`/institution/...`) keep their existing tenant plus school/resource predicates; this feature only adds a profile-admission check in front of them and never widens an existing predicate. |
| **Denial logging** | A refused level or coverage read logs the denial class and operation id, not the requested identifiers or payload. |
| **Delegation ceiling** | No grant can enable a family; enablement only arrives through the signed profile (`INV-AUTHZ-028`). A school administrator cannot flip a level on. |

---

## Key Entities

- **Capability family**: an independently activatable outcome group (for example `BP-ACADEMIC-*`, `BP-TERTIARY-*`, `BP-OFFLINE-*`) with a state in the register.
- **Census cell**: one (institution type, country, capability family) triple that full-platform completion requires evidence for.
- **Coverage gate**: the pure verdict `OPEN` or `CLOSED` with `openReasons[]`; separate from any profile verdict.
- **Profile row**: a row enabled by an approved release profile (`FIRST_SCHOOL_PORTAL_V1` is a draft with 46 list-A rows).
- **Evidence record**: retained proof (anchor run, owner receipt, review) that closes a cell; absent evidence never defaults to closed.

---

## API Requirements

No new business endpoint is required for closure. The two operations below are proposed read-only control-plane operations; their `catalogue_operation_id` values are assigned by the release-authority lane (LB-09), not by this spec. They are routed under `/platform/*` (platform admin, `CLAUDE.md` route ownership) even though their handlers may live in the declared `backend/src/institution` write paths (`institution-stats`), because they hold no tenant data and must not be reachable with a tenant or school grant.

| Method | Path | DTO / response | Errors | Notes |
|--------|------|----------------|--------|-------|
| `GET` | `/platform/coverage/census` | query `limit<=100`, `cursor`; response `{ gate: 'OPEN' or 'CLOSED', counts: { unmapped_required_outcome, missing_country_institution_evidence, required_cells, evidenced_cells }, openReasons: string[], page: { next } }` | `401`, `403` (not platform operator), `503` while `ReleaseAdmissionGuard` is closed | Read-only, idempotent, rate limited, platform-operator predicate only |
| `GET` | `/platform/coverage/families/:familyId` | response `{ familyId, state, outstandingOutcome, evidenceRefs[] }` | `401`, `403`, `404` | `familyId` is validated against the register enum; unknown ids are `404`, never a created row |

Cross-cutting API rules: every list is paginated (max 100); responses are DTO-validated and documented in `backend/openapi.json`; the existing per-level institution routes (`/institution/pre-primary/*`, `/institution/primary/*`, `/institution/junior-secondary/*`, `/institution/secondary/*`) keep their DTOs and add a profile-admission refusal with a stable error code. No endpoint accepts a profile id, tenant id or country as a trusted input.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

No new end-user screen. The portal shows nothing for a family that the active profile has not enabled (navigation is derived from the profile, LB-12), so there is no "coming soon" tile that reads as availability.

- **Platform operator view (portal, MUI, `/platform/*`)**: an optional read-only table of the census gate with loading skeleton, empty state ("No census loaded"), error alert, and a denied state for non-operators. Accessible table semantics (WCAG 2.2 AA); the gate value is conveyed by text, not colour alone. Not part of `FIRST_SCHOOL_PORTAL_V1`.
- **Native apps**: none. No offline portion: the census is online-only operator data.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No new table and no migration. The register (`PRODUCT_REQUIREMENT_REGISTER.csv`), the reconciliation ledger and the signed manifest are repository/manifest artifacts, not tenant data.

If a later decision stores census evidence in the database, that table needs an explicit closed catalogue class, server-derived scope and an independently reviewed authorization contract before it exists (CLAUDE.md rule 5); it is deliberately not designed here.

---

## Security, Privacy & Offline

- **Threats**: (1) a pilot-green result presented as full coverage (claim inflation); (2) a family silently deleted from the register; (3) a caller-chosen profile id enabling a disabled family; (4) a hidden route staying reachable after its family is marked disabled.
- **PII classes**: none. The coverage data holds no learner, guardian or staff data.
- **Audit events**: `coverage.census.read` and `coverage.gate.evaluated` (operation id, result, counts only); a profile or register change is audited through the existing release/audit lane.
- **Telemetry signals** (from the source candidates): `unmapped_required_outcome` and `missing_country_institution_evidence` counts. Recovery: reopen the earliest missing requirement or policy node, preserve full scope and withhold unsupported availability and completion claims.
- **Offline**: online-only operator read. No queue, no cache of the gate beyond a normal HTTP response; a stale gate must never be shown as current (response carries `evaluatedAt`).

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| **Performance** | `GET /platform/coverage/census` p95 under 300 ms server time for a full census page (100 rows) on the production tier; the helper is a pure function over at most a few thousand cells and completes in under 50 ms in a Jest run. |
| **Payload / data budget** | Pages are capped at 100 rows (about 30 KB gzipped). The operator view loads one page at a time; no client-side download of the whole census. Phone budgets do not apply (operator desktop surface). |
| **Scale** | Required cells: 9 institution types x 54 countries x the capability-family list (hundreds of families) is bounded in the low hundreds of thousands of cells; evaluated by counting per family and per country rather than materialising every cell in the request path. |
| **Availability / RPO / RTO** | The census is derived from repository artifacts, so the census is recomputable from git (no data-loss window of its own) and a failed read has no effect on any school journey. The operation is non-critical: it may be unavailable without affecting attendance, grades or finance. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| **Localisation** | Operator-facing English only; country names are canonical country codes plus English display names. No school-facing locale. |
| **Accessibility** | WCAG 2.2 AA on the operator table; gate state by text and icon-with-label. |
| **Retention** | No tenant data. Evaluation results are not persisted; the register history is git history. |

---

## Observability & Operations

- **Logs**: structured, redacted. `coverage.census.read` with `{ operationId, actorRole, resultGate, pageSize }`; never the requested ids beyond the family id, never tenant data.
- **Metrics**: gauges `coverage_unmapped_required_outcome`, `coverage_missing_country_institution_evidence`, `coverage_required_cells`, `coverage_evidenced_cells`; counter `coverage_profile_admission_denied_total{level}` for refused institution-level requests.
- **Alerts**: a drop in `coverage_required_cells` between two register versions pages the engineering lead (a silently shrinking census is the failure this feature exists to catch). An increase in `profile_admission_denied` for a level the profile enables is a configuration alert.
- **SLO impact**: none on school journeys; the read operation has a best-effort 99 percent monthly target.
- **Audit events**: `coverage.gate.evaluated` and any register change; the profile and manifest changes use the release-authority audit lane.
- **Runbook entry**: "Coverage gate unexpectedly CLOSED/OPEN" in `docs/LAUNCH_RUNBOOK.md`: re-run the helper against the previous register commit, diff `counts`, and reopen the earliest missing requirement node.
- **Support tooling**: platform operators use the read-only census view; support staff have no access.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Register row deleted by mistake | `SPEC-CASE requirement-trace` and the `required_cells` drop alert | Release reviewer sees a failed trace | Restore the row from git; the family returns as `LATER_TRANCHE`, never silently `EVIDENCED` |
| Pilot profile mis-cited as full coverage | Marketing pages and metadata: the existing mechanical check gate `[21]` under `INV-TRUTH-028` (provider, price, country, curriculum, institution-type and dated-teaser vocabulary against the draft profile ceiling). Docs, OpenAPI descriptions and portal strings are not covered by gate `[21]`; D5 adds an acceptance case that scans `backend/openapi.json` descriptions and the generated coverage responses for the same vocabulary, and any wider CI check is added as a semgrep rule under a cited clause (no gate without a clause, gate `[41]`) | Build fails with the offending string | Replace the string with the allowed release claim of the profile |
| Duplicate request for the same census page | Idempotent read | Same page returned | None needed (pure read) |
| Concurrent register edit during evaluation | Evaluation stamps the register digest | Response carries `registerDigest`; a mismatch with the next read is shown as stale | Re-read; gate is recomputed from the new digest |
| `ReleaseAdmissionGuard` closed (503) | HTTP 503 `RELEASE_AUTHORITY_UNAVAILABLE` | Operator sees an explicit "release authority not available" state | Wait for the signed envelope; nothing is cached or faked |
| Revoked operator access mid-session | Next call fails the platform-operator predicate | `403`, table cleared | Re-authenticate through the BFF; no cached census remains |
| Partial write / provider outage | Not applicable (no write, no provider) | None | None |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: the read operations are not in list A of `FIRST_SCHOOL_PORTAL_V1`; they stay absent from the profile until the owner enables them. The profile-admission refusal for institution levels is the only behaviour change visible to existing routes, and it is fail-closed (an unlisted level is refused).
- **Migration order**: none (no schema change). Code order: D2 helper, then D3 service checks, then D4 controller admission, then D5 acceptance.
- **Data import**: the census input is authored once from the reviewed country and institution-type lists; there is no import from an existing system.
- **Flag / kill-switch**: the admission check reads the signed profile, not an environment flag. There is deliberately no environment switch that can enable a route (`ReleaseAdmissionGuard` rule). The only safe rollback is to remove the profile row.
- **Rollback**: revert the controller admission commit; the helper stays harmless because nothing calls it at runtime until D4.

---

## Dependencies, Risks & Open Questions

| Risk | Mitigation |
|------|------------|
| Census becomes a marketing artifact that overstates reach | Only the helper's `ENABLED_IN_PROFILE`/`EVIDENCED` rows may feed any public string; marketing claims are mechanically checked by gate `[21]` (`INV-TRUTH-028`); other surfaces by the D5 vocabulary scan and review |
| The institution-type or country list is incomplete (no canonical list yet) | OPEN question below; the helper treats a missing list as a failure |
| Counting every cell makes the gate permanently OPEN and discourages use | Intentional: the gate reports progress by counts, not by a boolean alone |
| Overlap with Feature 62 on taxonomy | Taxonomy is owned by Feature 62; this feature only counts against it |

**Upstream / downstream**: upstream ADR-006 (leaf rule), ADR-007 (signed profile); downstream every per-family feature, which must register its family row here.

**Open questions**
1. Canonical list of the 54 country codes and per-country regulator facts - owner decision LB-04-FACTS / LB-08 (owner; no due date set in the 2026-10-07 record).
2. Are polytechnic and college distinct census types or sub-types of university/TVET? - Feature 62 taxonomy decision (engineering lead, before D2 starts).
3. Where is census evidence stored once evidence exists (repo vs table)? - needs a closed catalogue class decision (post-launch).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **STRUCT-CLOSED-CLASS** (DECIDED). Approve feature 14's closed catalogue class vocabulary for tables without tenant_id, and classify the control-plane tables proposed by features 35, 40 (ux_evidence_records), 61 (census evidence), 69 (lms_measurement_evidence) and 79 (three header/CSP tables). **Decided value:** Approve exactly three closed classes: PLATFORM_CATALOGUE (global reference data, read-only to tenants), PROVISIONING (tenant creation/activation control records, operator-only) and CONTROL_PLANE (release, evidence and security-operation records, release-tooling or operator write role only, no tenant route). Every such table must declare its class in the migration header and in docs/database-schema.md, name an owner, carry server-derived scope, enable RLS with deny-by-default for tenant roles, and pass an independent authorization review before its first migration; omission of tenant_id without a declared class fails review. Classifications: ux_evidence_records CONTROL_PLANE (release-tooling write only); lms_measurement_evidence CONTROL_PLANE; feature 79 tables CONTROL_PLANE; feature 35 uses signed files for the first profile (no table); feature 61 census evidence stays in the repository as content-addressed files until a later profile needs a table.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-61-1** (DECIDED). Canonical list of the 54 African country codes and per-country regulator facts. **Decided value:** The census uses ISO 3166-1 alpha-2 codes for the 54 UN member states in Africa as versioned PLATFORM_CATALOGUE data (entities outside that list are added only by a recorded decision); regulator facts are entered per country only as reviewed data with a source document reference, none seeded. A missing list fails the census helper.
- **O-61-3** (DECIDED). Where is census evidence stored? **Decided value:** In the repository as content-addressed files until a profile needs runtime lookup (then a CONTROL_PLANE table).
- **O-62-1** (DECIDED). Canonical institution type list; polytechnic/college types or sub-types (61 Q2, 62 Q1). **Decided value:** Closed, versioned enum PRE_PRIMARY, PRIMARY, SECONDARY, COLLEGE, POLYTECHNIC, TVET, UNIVERSITY stored as taxonomy data with an optional free-text local label; COLLEGE and POLYTECHNIC are distinct types; never read by authorization code.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Anchor mix for this feature: JEST-CASE x8, SPEC-CASE x2.

| Layer | Plan for this feature |
|---|---|
| Unit (Jest, mocked Prisma) | Pure policy helper (`graph-full-platform-coverage-policy-helper.spec.ts`): table-driven census fixtures (missing TVET, missing postgraduate, one country removed, duplicate cell, unknown family, family moved to `LATER_TRANCHE`); determinism and idempotence; property test that removing any required cell never lowers `unmapped_required_outcome` or closes the gate. |
| Integration (real PostgreSQL via the canonical Docker battery) | Institution controllers booted with a profile fixture: a non-admitted level answers the typed denial; an admitted level is unchanged. Uses the canonical Docker battery with the real database only for the existing per-level tenant predicates. |
| Contract (OpenAPI + generated TypeScript/Dart clients) | OpenAPI diff for the two read operations and for the new refusal code on `/institution/*`; generated TypeScript/Dart projections regenerated and a freshness check; the DTO rejects any `profileId`, `tenantId` or `country` input. |
| End-to-end (Playwright, portal) | Not applicable in the first-school release (no end-user screen). The optional operator table gets one Playwright check (gate text visible, keyboard reachable) when it is built. |
| Device (Flutter integration_test) | Not applicable: no native surface and no offline portion. |
| Load / performance (k6) | k6 read of 100-row census pages at 20 rps for 5 minutes: p95 under 300 ms, zero 5xx; evaluation memory flat. |

**Security and isolation negative cases (each is a required test):**

- Non-operator roles (school admin, group-root admin without leaf grant, teacher) get `403` on both coverage operations.
- A request carrying `profileId=PILOT` or a country query cannot change the evaluated profile or census.
- A level that the active profile disables answers the denial for every method (GET, POST, PATCH, DELETE) of that level's controllers, including documented-but-undeclared routes.
- Denial and census logs contain no tenant or learner identifiers.

**Mutation proofs (revert, watch fail, restore, watch pass):**

- Remove the `missing country` branch from the helper and watch the 0767 anchors fail; restore and watch them pass.
- Make the helper treat `LATER_TRANCHE` as closed and watch the 0766 anchors fail; restore.
- Remove the profile-admission check from one institution controller and watch the D4 anchor fail; restore.

Standard gates for every task of this feature: `docker info` first (a dead daemon makes a run exit 0 with an empty log), then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only); god-file caps (backend services <= 200 lines, controllers <= 150, portal source <= 300, Flutter lib <= 200; specs exempt, extract `-helper.ts` files instead); `backend/openapi.json` freshness (`cd backend && npm run swagger:export`) and regenerated TypeScript/Dart projections; semgrep invariants ratchet (`scripts/semgrep-invariants-ratchet.sh`, finding count may not exceed `.semgrep-baseline`); portal `pnpm --filter @brightpath/portal test`; Flutter `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true`. Every guard is proven by a mutation proof (revert the guard, watch the anchor fail, restore, watch it pass) and recorded in `scripts/masterpiece/state.json` with the clause id (`spec_clauses`).

---

## DevSecOps & Supply Chain

**STRIDE per operation group**

| Threat | Scenario | Control |
|---|---|---|
| Spoofing | A caller pretends to be a platform operator to read the census | Operator predicate from the verified principal; no header-based role |
| Tampering | A register row is edited to hide an open family | Register is reviewed in git; CI trace check; digest returned by the read |
| Repudiation | Nobody can say who changed the active profile | Profile and register changes are audited by the release lane; reads log operation id |
| Information disclosure | Coverage read leaks tenant or learner data | Operation holds no tenant data by design; response-shape test |
| Denial of service | Large census page scraping | Page size <= 100; platform-operator rate class |
| Elevation of privilege | A school admin enables a disabled level by sending a profile id | Profile is server-derived from the signed manifest; no caller input |

**OWASP API Top 10 / ASVS mapping**

- API1 Broken object level authorization: `familyId` is validated against the register enum, unknown id is `404`.
- API5 Broken function level authorization: operator-only predicate on both operations.
- API3 Broken object property level authorization: DTO whitelist strips unknown properties.
- API9 Improper inventory management: new operations appear in `openapi.json` and the route classification file.

- OWASP API Top 10 mapping for this feature is given per row; ASVS V4 (access control), V5 (validation), V7 (error handling and logging) and V13 (API) are the controlling chapters.

**SAST / DAST / semgrep:** Add one semgrep rule to `.claude/semgrep/brightpath-invariants.yml` flagging an institution-level controller without the profile-admission decorator; the ratchet baseline must not grow.

**Secrets:** No secret is read or written by this feature; the signed manifest public keys are configuration owned by the release lane (ADR-007).

**Dependencies and SBOM:** No new runtime dependency. If a country list package were proposed it needs licence, maintenance and CVE review and a lockfile entry; the default is a reviewed JSON fixture. SBOM unchanged.

**Least privilege:** Read-only operations use the existing service role through Prisma only if a store is added later; today they read repository artifacts and use no database privilege.

---

## Code Quality & Consistency

**Layering.** controller (decorators, DTOs, guards) -> service (orchestration) -> pure helper (`graph-full-platform-coverage-policy-helper.ts`); the helper has no I/O and no framework import.

**Reuse (named modules).**

- `backend/src/common/guards/release-admission.guard.ts` (fail-closed production boundary; coverage reads inherit it)
- `backend/src/common/decorators/release-authority-probe.decorator.ts` pattern for marking a route's operation family
- `backend/src/institution/services/institution-stats.service.ts` for per-level reads
- `docs/architecture/BLUEPRINT_RECONCILIATION.json` as the source register

**Naming and errors.** Error envelope with a registered code (`RELEASE_AUTHORITY_UNAVAILABLE`, new `PROFILE.LEVEL.NOT_ADMITTED`); family ids exactly as in the register; file names `kebab-case`; no abbreviations of country codes.

**File-size caps.** Services <= 200 lines, controllers <= 150: extract the admission decision into a `-guard.ts`/`-helper.ts` file rather than growing `institution-stats.service.ts`.

**Generated code.** `backend/openapi.json` and both client projections are regenerated only through the pinned scripts; `apps/portal/src/integrations/supabase/*` untouched.

**Sibling consistency.** Same denial vocabulary as Feature 62 (taxonomy denials) and the release-authority features; a family id is spelled once, in the register.

---

## UX Content, Design System & Accessibility

**Design system.** MUI v7 theme tokens only (no Tailwind); the operator table uses `Table`, `Chip` with label text, `Alert` for states; no native surface.

**Information architecture.** Optional route under `/platform/coverage` (platform admin); nothing in school navigation. Deep links to a disabled level answer the denied screen.

**Copy and microcopy (plain language, say what to do).**

| Situation | Text |
|---|---|
| Gate open | Full-platform coverage is open. {count} required cells have no evidence yet. |
| Level not available | This level is not available in your school's release. |
| Error | We could not load the census. Try again, or contact the platform team if it keeps failing. |
| Empty | No census loaded. Ask an engineer to load the reviewed register. |

**Localisation / RTL readiness.** English first; strings are keys; no RTL layout assumption but logical CSS properties are used so RTL can be added.

**Responsive and low-bandwidth.** Operator desktop only; one 100-row page per request; no images.

**WCAG 2.2 AA checks and how they are tested.**

| Check | How tested |
|---|---|
| Keyboard: table, filters and pagination reachable and operable | Vitest + testing-library tab-order test; Playwright keyboard run |
| Screen reader: gate state announced as text | Axe check plus manual NVDA pass on the table |
| Contrast >= 4.5:1; state not by colour alone | Axe color-contrast rule in Playwright |
| Touch targets >= 24 CSS px (desktop) | Visual regression snapshot |

---

## Compliance & Data Governance

**Data classes and minimisation.**

| Class | Examples in this feature | Minimisation rule |
|---|---|---|
| Operational metadata | family ids, state, counts, register digest | No personal data is collected |
| Audit facts | actor role, operation id, result | Role and operation only; no names in logs |

**Lawful basis and consent.** No personal data is processed; no consent is needed. Any later census evidence containing personal data needs the LB-08 legal matrix first.

**Retention and deletion.** Register history is git history (retained); evaluation results are not stored; audit facts follow the audit retention (LB-08).

**Subject access / export.** No data subject data, so access/export requests do not apply to this feature.

**Cross-border transfer.** None: no data leaves the platform; the census is not sent to a provider.

**Processors.** No processor handles the census beyond the platform's hosting (LB-28 Vercel/Supabase).

**Audit trail.** Audit facts for coverage reads and gate evaluations; register changes via the release lane.

All values that need a legal or policy decision are tracked in owner decision LB-08 (legal matrix) and are not invented here.

---

## Documentation & Support

- Swagger descriptions for both coverage operations and the new refusal code, with an example of an OPEN gate.
- `docs/architecture/ROUTE_CLASSIFICATION.md` rows for the coverage routes and the level-admission rule.
- Release-claim wording guide in `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` linked from the census explanation: "Controlled first-school release (portal)" only.
- `docs/LAUNCH_RUNBOOK.md` entry for "coverage gate unexpectedly CLOSED/OPEN".
- Admin note for platform operators: what OPEN means and why a green pilot is not completion; no school-facing training needed.
- Support route: engineering lead; no support-desk script.

---

## Blueprint Reconciliation

The two unnumbered closing paragraphs of BLUEPRINT.md (lines 7643 and 7648; they follow the last numbered heading, 26.5 "African Context", which is the source label the register carries for them) state that the roadmap chapters preserve intended breadth and neither establish current implementation coverage nor authorize a release claim (candidates BP-CAND-0766 and BP-CAND-0767). Both are reconciled as `ACCEPTED` future specifications with decisions `DECISION::BP-BLUEPRINT-0766-001` and `DECISION::BP-BLUEPRINT-0767-001`. The 12 `BP_GLOBAL_AC_*` profile cells of both rows remain `PENDING` in the register; this feature supplies no value for them.

| Requirement | Kind | Candidate(s) | BLUEPRINT.md source | Disposition |
|---|---|---|---|---|
| `BP-BLUEPRINT-0766-001` | control prerequisite | BP-CAND-0766 | L7643 26.5 African Context | DECISION::BP-BLUEPRINT-0766-001 / APPROVED_REQUIREMENT (future specification) |
| `BP-BLUEPRINT-0767-001` | control prerequisite | BP-CAND-0767 | L7648 26.5 African Context | DECISION::BP-BLUEPRINT-0767-001 / APPROVED_REQUIREMENT (future specification) |

**Contradictions and resolutions**

| # | Blueprint statement | Contradicts | Resolution |
|---|---------------------|-------------|------------|
| 1 | Product vision spans pre-primary through postgraduate, TVET, polytechnic and college contexts (BLUEPRINT.md line 7648). | `FIRST_SCHOOL_PORTAL_V1.md` section 1: one primary or secondary day school; pre-primary, university, college, polytechnic and TVET are out of the profile. | Not a conflict of authority: vision is the census target, the profile is the enabled subset. Both are kept; the profile may never be cited as coverage (this feature). |
| 2 | "Each institution-specific capability is activated only after requirement, authorization, data, offline, operational and recovery evidence is complete." | `CLAUDE.md` Product Vision claims reach across all 54 countries. | Resolved: CLAUDE.md states reach is an objective, not a claim of support. The helper encodes that wording. |
| 3 | Roadmap breadth is preserved. | Owner decision LB-18 / OWNER-FILE-001 / OWNER-COMMS-001 disable offline, files and messaging for release 1. | Resolved: those rows are `DISABLED_RUNTIME`, still counted in the census and still open for full coverage. |
| 4 | No stated country census list in BLUEPRINT.md. | The shipping scope says all 54 countries. | OPEN: the canonical country list and per-country regulator facts are not supplied. Decision id: `LB-04-FACTS` (country and jurisdiction of the first school) plus the legal matrix in `LB-08`; until an owner decision names the census list the helper reads it from a reviewed fixture and refuses a closed gate. |

---

## Acceptance Criteria (Gherkin)

### US-61.1 — Unfinished families stay counted

#### Scenario: Unfinished family moved to a later tranche stays accounted for
*Acceptance criteria:* BP-BLUEPRINT-0766-AC-001

*   **Given** the family `university registration` has no retained evidence and the active profile `FIRST_SCHOOL_PORTAL_V1` does not enable it
*   **And** the register holds its row with outstanding outcome and evidence
*   **When** the family is moved to `LATER_TRANCHE` (or its runtime is kept `DISABLED_RUNTIME`)
*   **And** the reconciliation and completion evaluation runs again
*   **Then** `unmapped_required_outcome` still counts the family and its source spans
*   **And** every route, navigation entry and job of the family is absent or denied at the server
*   **And** the completion gate remains `OPEN` and no availability claim names the family

*Anchor scope:* the D2 and D5 anchors prove the register and gate arithmetic (the family stays counted, the gate stays `OPEN`). The D3 and D4 anchors in the `institution-stats` service and controller specs prove only the runtime half, namely that a level the active profile has not admitted is refused at the server with no reachable success path.

---

### US-61.2 — Pilot green never closes the full census

#### Scenario: Census omitting TVET, postgraduate or a country keeps the gate open
*Acceptance criteria:* BP-BLUEPRINT-0767-AC-001

*   **Given** a small pilot profile (one school, one country) evaluates fully green
*   **And** the full census input is missing one of TVET, postgraduate or a single country
*   **When** the full-platform completion gate is evaluated against that census
*   **Then** `gate` is `OPEN` and `openReasons` names each missing type or country cell
*   **And** `missing_country_institution_evidence` is greater than zero
*   **And** the green pilot result does not change the full-platform gate

---

---

## Test Coverage Map

This map has 10 rows: each of the 2 PRODUCT_SPEC acceptance-criterion entries (ac_map) appears once per graph task D1..D5, exactly matching `features/anchors/BPB-FULL-PLATFORM-COVERAGE.json`. D1 rows are `SPEC-CASE requirement-trace` (specification task). D2 rows are policy-helper cases, D3 rows are service/domain cases, D4 rows are controller/DTO or surface cases, D5 rows are acceptance cases. "Case status" says whether the named case already exists in the live repository ("existing case") or must be written ("new case, declared file" = added to an already declared spec file; "new case, new file" = the file itself is new and listed under `new_paths`). No test in the live repository was found that fully proves a criterion unless a row says "existing case".

| Scenario | Task | Requirement | AC | Executable anchor | Case status |
|----------|------|-------------|----|-------------------|-------------|
| Unfinished family moved to a later tranche stays accounted for | D1 | `BP-BLUEPRINT-0766-001` | `BP-BLUEPRINT-0766-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Census omitting TVET, postgraduate or a country keeps the gate open | D1 | `BP-BLUEPRINT-0767-001` | `BP-BLUEPRINT-0767-AC-001` | `SPEC-CASE requirement-trace` | spec trace |
| Unfinished family moved to a later tranche stays accounted for | D2 | `BP-BLUEPRINT-0766-001` | `BP-BLUEPRINT-0766-AC-001` | `JEST-CASE backend/src/common/graph-full-platform-coverage-policy-helper.spec.ts::graph full-platform-coverage policy BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for` | new case, new file |
| Census omitting TVET, postgraduate or a country keeps the gate open | D2 | `BP-BLUEPRINT-0767-001` | `BP-BLUEPRINT-0767-AC-001` | `JEST-CASE backend/src/common/graph-full-platform-coverage-policy-helper.spec.ts::graph full-platform-coverage policy BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open` | new case, new file |
| Unfinished family moved to a later tranche stays accounted for | D3 | `BP-BLUEPRINT-0766-001` | `BP-BLUEPRINT-0766-AC-001` | `JEST-CASE backend/src/institution/services/institution-stats.service.spec.ts::BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for` | new case, declared file |
| Census omitting TVET, postgraduate or a country keeps the gate open | D3 | `BP-BLUEPRINT-0767-001` | `BP-BLUEPRINT-0767-AC-001` | `JEST-CASE backend/src/institution/services/institution-stats.service.spec.ts::BP-BLUEPRINT-0767-001 BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open` | new case, declared file |
| Unfinished family moved to a later tranche stays accounted for | D4 | `BP-BLUEPRINT-0766-001` | `BP-BLUEPRINT-0766-AC-001` | `JEST-CASE backend/src/institution/institution-stats.controller.spec.ts::BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for` | new case, declared file |
| Census omitting TVET, postgraduate or a country keeps the gate open | D4 | `BP-BLUEPRINT-0767-001` | `BP-BLUEPRINT-0767-AC-001` | `JEST-CASE backend/src/institution/institution-stats.controller.spec.ts::BP-BLUEPRINT-0767-001 BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open` | new case, declared file |
| Unfinished family moved to a later tranche stays accounted for | D5 | `BP-BLUEPRINT-0766-001` | `BP-BLUEPRINT-0766-AC-001` | `JEST-CASE backend/src/common/graph-full-platform-coverage-acceptance.spec.ts::graph full-platform-coverage acceptance BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for` | new case, new file |
| Census omitting TVET, postgraduate or a country keeps the gate open | D5 | `BP-BLUEPRINT-0767-001` | `BP-BLUEPRINT-0767-AC-001` | `JEST-CASE backend/src/common/graph-full-platform-coverage-acceptance.spec.ts::graph full-platform-coverage acceptance BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open` | new case, new file |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 61 (BPB-FULL-PLATFORM-COVERAGE) from @features/feature-61-full-platform-coverage.md on branch `feature/61-full-platform-coverage`.

Scope: the policy helper in backend/src/common, profile-admission refusal in the four institution-level controllers, and the read-only census operations. Do not add tables. Do not edit docs/product/PRODUCT_SPEC.md semantics; D1 only records trace.

Map every Gherkin scenario in the Test Coverage Map to its anchor in features/anchors/BPB-FULL-PLATFORM-COVERAGE.json; a case marked "new" is written in the named declared file (or the listed new path) with exactly the anchor case name.
Order: DTOs and policy helpers (D2) -> services (D3) -> controller admission and the optional operator view (D4) -> acceptance cases (D5). There is no migration and no Prisma schema change in this feature; if one appears, stop: it needs a closed catalogue class decision first.
Run the canonical backend verification (docker info first, then `node scripts/canonical-backend-verification.mjs run` and `check`), regenerate backend/openapi.json plus the TypeScript and Dart projections through the pinned scripts, and update the living reference docs named in this file.
Do not implement behavior that is not in this spec. A disabled row must have no reachable success path in the active release profile.
```

**Reference updates for this feature:** `docs/architecture/BLUEPRINT_RECONCILIATION.md` (state column), `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`, `docs/architecture/ROUTE_CLASSIFICATION.md` (coverage routes), `backend/openapi.json`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-FULL-PLATFORM-COVERAGE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` or the surface recipe for D2-D5)
- [ ] no migration or Prisma schema change exists for this feature (none is designed); `backend/openapi.json` and generated TypeScript/Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (cross-tenant, cross-school, cross-resource, stale-grant, group-root-without-leaf)
- [ ] UX states (loading, empty, error, offline/online-only, denied) and accessibility verified on the surfaces this feature touches; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated and no surface claims a row the active profile has not enabled
- [ ] a census input with one removed type or country is proven to leave the gate OPEN by a mutation proof (revert, watch fail, restore, watch pass)
- [ ] no route of a non-admitted level answers 200 under the school-only profile (exhaustive route probe over the institution controllers)

---

## Out of Scope

- Implementing any university, TVET, polytechnic, college or postgraduate capability: owned by [Feature 62 — Institution Model](feature-62-institution-model.md) and the per-family features.
- Approving a release profile, signing a manifest or enabling a row: ADR-007 / release-authority features and the owner (LB-05, LB-06).
- Country legal matrices, regulator facts and provider commitments: owner decision LB-08 and `OWNER-PROVIDER-001`.
- A database-backed census store or a public coverage page: not designed; any such table needs its own catalogue class decision.
- Marketing copy about reach: the marketing site follows the allowed release claim in `FIRST_SCHOOL_PORTAL_V1.md` and is out of this feature.

---

## Release Status

| Row | Profile state |
|-----|---------------|
| `BP-BLUEPRINT-0766-001`, `BP-BLUEPRINT-0767-001` (control prerequisites) | Not enabled operations. They are *referenced controls* of the draft `FIRST_SCHOOL_PORTAL_V1` (it is portal-only, one school, one country, 46 list-A rows). They gate the claim wording rather than provide a user journey. |
| Coverage read operations (proposed) | Not in list A; operator-only, post-launch. Today everything answers 503 in production through `ReleaseAdmissionGuard` until the ADR-007 envelope exists. |
| Waiting on owner decisions | Canonical country census list (LB-04-FACTS, LB-08); per-profile cells `BP_GLOBAL_AC_001..012` (still `PENDING`). |
| Post-launch | Census evidence storage, per-country evidence rows, the operator census view. |

**Activation blockers from the register (generated).** 2 of the 2 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature:

**1. Specification integrity** - evidence that this spec is the correct, current, complete-enough expression of the intended outcome, and what would prove it wrong.

- PRODUCT_SPEC `BP-BLUEPRINT-0766-001` and `0767-001` derive from BLUEPRINT.md section 26.5 (lines 7643 and 7648) and `SHIPPING_SCOPE_DECISION.md` states the target is all 54 countries and all named institution types without claiming availability; the two statements agree and are reconciled as `ACCEPTED` future specifications.
- Observed reality: `FIRST_SCHOOL_PORTAL_V1` enables 46 rows for one school and `ReleaseAdmissionGuard` returns 503 for all product routes in production, so a coverage claim today would be false; this spec encodes that fact as a gate rather than prose.
- Owner decisions LB-04/LB-05 (2026-10-07, made under delegation, not yet owner-signed) fix the first cohort to one school; none of them widens coverage.

*Falsifiers (any of these returns the work to the earliest affected phase and repairs the clause before code is made green):*

- A register family is found that is neither counted nor listed as LATER_TRANCHE/DISABLED_RUNTIME.
- The owner supplies a canonical census list (types, countries) different from the fixture the helper reads.
- A profile is approved that enables a level the register still lists as unevidenced without evidence rows.
- A product claim (marketing, UI, API description) names a country or institution type that no enabled row supports.

**2. Implementation conformance** - requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-BLUEPRINT-0766-001` | `BP-BLUEPRINT-0766-AC-001` | DECISION::BP-BLUEPRINT-0766-001 | PRODUCT-D2..D5-BPB-FULL-PLATFORM-COVERAGE | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | unmapped_required_outcome and missing_country_institution_evidence counts | Reopen the earliest missing requirement or policy node, preserve full scope and withhold unsupported availability and completion claims. |
| `BP-BLUEPRINT-0767-001` | `BP-BLUEPRINT-0767-AC-001` | DECISION::BP-BLUEPRINT-0767-001 | PRODUCT-D2..D5-BPB-FULL-PLATFORM-COVERAGE | D5 acceptance anchors (plus D2-D4 layer anchors) in the Test Coverage Map | unmapped_required_outcome and missing_country_institution_evidence counts | Reopen the earliest missing requirement or policy node, preserve full scope and withhold unsupported availability and completion claims. |

*Detect:* `SPEC-CASE requirement-trace` on the register, the D2 helper cases, and the alert on shrinking `required_cells`.

*Contain:* The profile-admission refusal on institution levels is fail-closed; the signed profile row is the only switch; there is no environment bypass.

*Reverse:* Revert the controller admission change; restore deleted register rows from git; no data to roll back.

**3. Completion path**

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Helper, admission refusals and read operations merged with the 10 anchors written in their named files. |
| VERIFIED | All 10 anchors pass in the canonical check with mutation proofs recorded, and the route probe shows no reachable non-admitted level. |
| CODE-CONVERGED | The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (Masterpiece loop rule) with no open finding on these clauses. |
| RELEASE-READY | The release profile that carries the control rows is owner-approved after the independent subset review (LB-06) and the signed manifest lists the admission rule. |
| PRODUCTION-COMPLETE | The gate has been observed OPEN in production for a full observation window with the correct counts, and no public claim exceeded the enabled rows. |

*Critical journeys and SLO signals:* Critical journey: an operator reads the census and every non-admitted level refuses; signals are `unmapped_required_outcome`, `missing_country_institution_evidence`, `coverage_required_cells` and `profile_admission_denied_total`.

*Observation window:* the owner-decided 28-day observation window of the first-school release (S3 to S3+28, with paper dual-running and the exit review; OWNER_DECISIONS_2026-10-07), or a longer window if a later release profile names one; this spec does not set its own window.

*Owned follow-ups:* Canonical country census list; census evidence storage decision; operator view (post-launch). Owner: engineering lead, with the product owner for the list.

*FIXED-NOT-LIVE rule:* nothing in this feature may be reported fixed-but-not-live without a named owner action; the owner actions are: the owner supplies the canonical country and institution-type list (LB-04-FACTS/LB-08) and signs the release-profile receipts (PROFILE-R1/R2).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
