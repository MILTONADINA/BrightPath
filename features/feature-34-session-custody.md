# Feature: Session Custody and Credential Policy

**Feature ID:** 34  
**BrightPath feature:** BPA-SESSION-CUSTODY
**Branch pattern:** `feature/34-session-custody`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Prove that native session-custody proposals stay proposals until their ADR/threat-model evidence exists, that every security parameter is a versioned approved policy rather than an inherited example, and that legacy password/factor columns are inventoried and removed or quarantined without ever copying a secret into evidence  
**Graph tasks:** PRODUCT-D1-BPA-SESSION-CUSTODY (spec) · PRODUCT-D2..D5-BPA-SESSION-CUSTODY (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-36](feature-36-tenancy-lifecycle.md) `PRODUCT-D3-BPA-TENANCY-LIFECYCLE` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 35 — Surface Contracts](feature-35-surface-contracts.md) (artifact and client-contract identity that custody evidence binds to)
**Related:** PRODUCT_SPEC BP-BLUEPRINT-0153-001, BP-BLUEPRINT-0156-001, BP-LEGACY-CREDENTIAL-RETIREMENT-001; [ADR-005](../docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md); ADR-007 (A7 credential channel); SECURITY_SPEC 1.3, 1.6, 2.2; `docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md`; owner decisions OPS-KEYS-001, D3-SESSION-NAT-BUDGETS, LB-06-F17, OWNER-IDENTITY-001; release profile FIRST_SCHOOL_PORTAL_V1 section 4 and 6

---

## User Stories

### US-34.1: Native custody proposals cannot masquerade as accepted policy
**As a** platform security owner  
**I want** any trace, receipt or profile row that claims an accepted native credential-storage design to fail verification while the INV-SEC-022 clause, the threat model and the ADR evidence are absent  
**So that** a proposed refresh-only store cannot be shipped, advertised or relied upon as if it had been reviewed, and the one-authority/no-duplicate-store boundary holds whatever is proposed

**Priority:** P1  
**Independent test:** Feed the custody verifier a trace that marks refresh-only storage `accepted` with no ADR evidence; it fails, and a trace that merely proposes the design passes as a proposal  
**Acceptance scenarios:** see ### US-34.1 under Acceptance Criteria

### US-34.2: Security parameters are versioned, approved policy
**As a** platform security owner  
**I want** every configured algorithm, token/session lifetime and abuse limit to be compared with an exact approved provider/security profile version at activation  
**So that** an unbound constant, a stale example or a provider feature the project does not actually have can never reach activation evidence

**Priority:** P1  
**Independent test:** Run the parameter comparison against a configuration with one unbound lifetime and one unsupported provider feature; both are reported and activation evidence is refused  
**Acceptance scenarios:** see ### US-34.2 under Acceptance Criteria

### US-34.3: Legacy credential columns are retired without exposing secrets
**As a** platform operator  
**I want** a redacted inventory of the legacy password/factor columns (presence, ACL, value counts) and a rehearsed removal or quarantine with restore and generated-contract refresh  
**So that** dormant secret-bearing fields stop being an unreviewed attack surface and no secret value is ever copied into a receipt, log or fixture

**Priority:** P1  
**Independent test:** Run the inventory against a fixture schema holding canary values; the receipt contains counts and ACL facts but none of the canaries  
**Acceptance scenarios:** see ### US-34.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0153-001): A trace, receipt, profile row or generated artifact that states a native credential-custody design (including refresh-only storage) is accepted MUST fail verification while the `INV-SEC-022` clause, its threat-model decision and the ADR evidence do not exist; the same design stated as a proposal MUST pass as a proposal.
- **FR-002** (BP-BLUEPRINT-0153-001): Regardless of any custody proposal, exactly one session authority MUST own provider credentials on a surface and no second store (SharedPreferences, SQLite, logs, crash reports, analytics, URLs, queued mutation bodies, browser storage) may hold them; a request carrying both the portal cookie and a Bearer credential MUST be rejected as ambiguous.
- **FR-003** (BP-BLUEPRINT-0153-001): The native release profile and every Bearer-class operation MUST stay disabled until the custody decision is accepted and proved; in FIRST_SCHOOL_PORTAL_V1 each user operation names the BFF_SESSION credential channel only (ADR-007-A7).
- **FR-004** (BP-BLUEPRINT-0156-001): Every algorithm, lifetime (access, refresh, idle, absolute, reauthentication freshness, ceremony), key-rotation window and abuse limit MUST be read from versioned configuration bound to one approved provider/security profile version; no inherited example value may be compiled in as an implicit default. The provisional BFF web-session values decided in OPS-KEYS-001 (idle 3600 s, absolute 43200 s, login 300 s, refresh 30 s, provider timeout 10000 ms, calibrated on staging, lengthened only by a recorded decision) are the first approved profile entries; they are configuration, not constants in code.
  - Not yet representable (2026-12-23): a drafted security profile cannot carry an algorithm. The closed catalogue has no textual setting and a draft stores whole numbers only (feature 33, FR-031). Nothing here claims that an algorithm is read from a drafted profile; a textual setting gets its own typed column, by migration, when it exists.
- **FR-005** (BP-BLUEPRINT-0156-001): Activation evidence MUST compare the effective configuration with the exact approved profile and MUST fail on any unbound constant, any value outside the approved set, and any provider feature the hosted project has not been shown to support.
- **FR-006** (BP-BLUEPRINT-0156-001): Login and ceremony budgets MUST be keyed per submitted identifier with a coarse per-address ceiling and be settable by environment variable without code change (D3-SESSION-NAT-BUDGETS); no control may depend on the client address until the staging measurement is recorded. Planning values until the LB-34 run: 5 attempts per 15 minutes per submitted identifier, a coarse per-address ceiling of 60 per minute and a global login ceiling of 300 per minute; transition routes (current, csrf, refresh, logout) stay keyed on the cookie principal and are not address-limited; ceremony routes get the same per-identifier plus coarse per-address shape (J-C22).
- **FR-007** (BP-LEGACY-CREDENTIAL-RETIREMENT-001): A redacted inventory MUST record, for the nullable legacy `public.users.password_hash` and `public.users.two_factor_secret` columns and any equivalent factor field, only column presence, ACL/policy state and non-null value counts, together with a threat assessment of which principals and roles can reach the columns; it MUST NOT contain a secret value, hash, prefix or sample.
- **FR-008** (BP-LEGACY-CREDENTIAL-RETIREMENT-001): An approved migration MUST remove or explicitly quarantine those columns (revoked privileges, no generated-client projection) and MUST be rehearsed with restore/forward-recovery, preservation evidence and a regenerated Prisma/TypeScript/Dart contract before identity or MFA activation.
- **FR-009** (BP-LEGACY-CREDENTIAL-RETIREMENT-001): No backend reader or writer may exist for the retired fields; a test MUST fail if a non-test source file selects them or if a generated type re-exposes them.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0153-001`, `BP-BLUEPRINT-0156-001`, `BP-LEGACY-CREDENTIAL-RETIREMENT-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The graph catalogue binds exactly these three control requirements to this feature; sign-in, refresh, revocation and session-list behavior are owned by the identity features (BP-SESSION-CREATE-001, BP-SESSION-REFRESH-001, BP-SESSION-REVOKE-001, BP-SESSION-LIST-001) and are consumed here, not re-specified.
- FIRST_SCHOOL_PORTAL_V1 is portal-only (ADR-005 BFF cookie); native custody is therefore a verified-disabled boundary for launch, not a shipped capability. The three requirements still apply because they prevent a proposal or example from being treated as policy.
- INV-SEC-022 is a proposed NEW-CLAUSE and does not yet exist in `PLATFORM_INVARIANTS_SPEC.md`; SPECIFY writes it before or with the fix that first enforces it (INV-VERIFY-013).
- Whether the live provider project still holds values in the legacy columns is unknown from source alone; the inventory is the first deliverable, and every later decision depends on its result.

## Edge Cases

- Evidence files that quote a secret by accident: the receipt writer MUST reject (not redact-and-continue) any field whose shape matches a token, hash or secret canary.
- A trace that omits the custody field entirely: treated as "no claim", never as accepted.
- Cookie and Bearer both present: 401 ambiguous-credential, no business effect, no partial session.
- Provider feature present in the dashboard but untested in the project (for example a refresh-token reuse window): unsupported until evidenced.
- Restore of a backup taken before the removal: the quarantine ACL and generated contracts must be re-applied by the restore runbook, not assumed.
- A parameter changed through an environment variable at runtime: the effective value is re-compared to the approved profile at the next readiness check; drift fails readiness, not the request.

## Success Criteria

- **SC-001**: Every AC row of the three requirements has a passing anchor in all four implementation tasks (D2-D5), verified by the canonical backend battery.
- **SC-002**: A planted canary secret appears in zero retained receipts, logs, test snapshots and generated contracts across the inventory and rehearsal runs.
- **SC-003**: Reverting each enforcement boundary (missing-evidence check, single-authority check, profile comparison, receipt secret filter, column removal) makes its focused test fail; restoring it passes (mutation proof, INV-VERIFY).
- **SC-004**: Activation evidence for the launch artifact lists the approved profile version and shows zero unbound constants.

---

## Data Ownership & Isolation

Custody and policy evidence is control-plane data; it carries no tenant business data.

| Rule | Requirement |
|------|-------------|
| **Authority scope** | Policy-version records and custody verdicts are platform-level, closed-catalogue control-plane artifacts (CLAUDE.md rule 5 and 8); they are never caller-selected and never tenant-keyed. |
| **Credential authority** | One session authority per surface: the BFF for portal/PWA, the single native session authority for Flutter (disabled until accepted). Roles, tenants and cached claims never grant authority (ADR-005 item 7). |
| **Evidence access** | Inventories and rehearsal receipts are readable only by platform operators; school roles have no path to them. |
| **Secret handling** | Values never leave the database host process that counts them; only counts, presence flags and ACL facts cross into evidence. |
| **Implementation** | A single helper in `backend/src/common/graph-session-custody-policy-helper.ts` (non-activating) exposes the verdict functions; controllers and tests call it, they do not duplicate comparison logic. |

---

## Key Entities

- **Custody claim**: a statement in a trace/profile/receipt that a credential design is `PROPOSED` or `ACCEPTED`, with the evidence ids it cites.
- **Security profile version**: the approved, versioned set of algorithms, lifetimes and abuse limits for one provider project and environment.
- **Parameter binding**: one configured value paired with the profile entry that approves it (or the absence of one).
- **Legacy credential inventory**: redacted facts about a legacy column: presence, privilege grants, non-null count, last rehearsal id.
- **Quarantine/removal rehearsal receipt**: ordered, replayable record of backup, removal, restore and contract refresh with digests but no secret value.

---

## API Requirements

Custody and parameter verification are build/readiness-time and operator-run controls, not tenant HTTP surfaces. No new public or tenant-callable route is introduced by this feature.

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `GET` | `/platform/system/health` (existing, `PlatformSystemController`, `@Roles(UserRole.PLATFORM_ADMIN)`) | Platform operator only | Adds a `custody` block: `accepted=false`, the profile version matched and the count of unbound constants; never a value. The public probes `GET /health` and `GET /health/detailed` (unauthenticated monitoring, `ReleaseAuthorityProbe`) MUST NOT gain any custody, parameter or legacy-column field; a test asserts their response keys are unchanged |
| *(script)* | `scripts/` verifier run by `ci-local-gates.sh` | CI | Fails the build on a custody claim without evidence or a parameter without a binding |
| *(runbook)* | operator-run inventory + rehearsal | Platform operator | Produces the redacted legacy-credential inventory and rehearsal receipt |

Existing BFF routes (`/auth/session/*`) keep their ADR-005 contracts and are only read by the tests of this feature. Any readiness field added is documented in `backend/openapi.json` (CI gate `openapi-freshness`); errors use the typed error envelope, lists (none here) are bounded to 100. Operator reads are rate limited with the platform defaults; no mutation endpoint exists, so no idempotency key is introduced. A non-operator call returns 403 with the typed envelope and writes one authorization-denial log line carrying the route template, the denial reason code and a request id only (no principal, tenant, school or parameter value; INV-SEC-005, CLAUDE.md rule 8).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

No end-user screen. The only surface is the operator readiness output and the rehearsal receipt (text/JSON).

- **Loading / empty / error / denied**: the readiness view shows "custody evidence not evaluated", "no unbound constants", the typed failure list, and a 403 for non-operators.
- **Native (Flutter)**: no native screen is added; the native release profile stays disabled. If the owner later accepts a custody design, its screens and recovery paths are specified in a successor feature file.
- **Accessibility**: any operator-facing text is plain, non-colour-only and screen-reader readable, because it may be read in a terminal or a CI summary.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No new tenant table. Control-plane additions, all via `supabase/migrations/` with RLS enabled and a closed catalogue class (no tenant_id, server-derived scope, independently reviewed authorization):

- `security_profile_versions` (id, profile_id, version, parameters jsonb, evidence_max_age_seconds integer NOT NULL, approved_by, approved_at, supersedes) - append-only; UNIQUE (profile_id, version); `parameters` is validated against a closed JSON schema of named keys (unknown key = rejected, BP-JSON-EXTENSION-BOUNDARY-001).
- `custody_evidence_receipts` (id, run_id uuid NOT NULL, claim, status, evidence_ids, evidence_digest, created_at) - append-only; UNIQUE (claim, evidence_digest) and UNIQUE (run_id) so a replayed or concurrent run converges on one row; no secret-shaped column.
- Both tables: RLS enabled with no policy for `anon`/`authenticated` (deny-all to client roles); written only by the backend operator path; an UPDATE/DELETE trigger raises (append-only enforced in the database, not only in code).

Legacy credential retirement migration (reversible, rehearsed):
| Step | Rule |
|------|------|
| Inventory | Read-only count/ACL query; result stored as numbers and booleans. |
| Quarantine | `REVOKE` all privileges from client roles on `public.users.password_hash` and `public.users.two_factor_secret`; optionally move to a restricted schema. |
| Removal | `ALTER TABLE ... DROP COLUMN` only after a verified backup and a green rehearsal; down-migration restores column shape (no values) from the quarantine copy. |
| Contracts | Regenerate Prisma, both generated TypeScript projections that currently expose the fields (`apps/portal/src/integrations/supabase/types.ts` and `apps/portal/src/types/database.types.ts`; generated, never hand-edited) and the Dart SDK in the same change. |

---

## Security, Privacy & Offline

**Threats**: relabelling a proposal as policy; duplicate credential stores; cookie-plus-Bearer confusion; stolen or guessed example constants; secrets leaking through evidence; a restore that silently re-exposes legacy columns.

**PII/secret classes**: provider refresh material (secret-bearing, ADR-005 class), legacy password hashes and factor secrets (secret-bearing, retired), evidence receipts (counts only).

**Audit events**: custody verdict computed (claim, verdict, evidence ids), parameter comparison (profile version, unbound count), inventory run, quarantine/removal rehearsal and execution - each with actor, time and receipt digest, none with a value.

**Offline**: online-only. No part of this feature runs on a device or queues intent. The native offline identity model that a refresh-only design would require (offline identity lease, network recovery) is explicitly part of the missing evidence, not of this feature.

**Abuse limits**: login and ceremony budgets are per submitted identifier plus a coarse per-address ceiling and a global ceiling, configurable by environment variable; planning values (5 per 15 minutes per identifier, 60 per minute per address, 300 per minute global) are replaced by the LB-34 staging measurement. BFF ceremony budgets are the decided AUTH-CEREMONY-LIFETIMES values (AMENDED 2026-10-07), not configuration choices: recovery link 1800 s, setup link 259200 s (equal to the 72 h invitation expiry), `BFF_CEREMONY_ISSUE_LIMIT` 3 per account and purpose per 3600 s, `BFF_CEREMONY_CLAIM_ATTEMPTS` 3, and verification 3 per 900 s; staging may move them only within the bounds that decision names (recovery up to 3600 s, claim attempts up to 5, never setup above the invitation expiry, never verification above 5 per 15 minutes).

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Verdict and parameter-comparison functions are pure and run inside the existing readiness budget: p95 under 50 ms server time, no network call. The inventory and rehearsal are operator-run and have no user-facing latency budget. |
| Bundle / device | No portal bundle, Flutter binary or device cost: nothing in this feature ships to a client. Measured on the named 2-3 GB Android phone: unchanged baseline (a regression check, not a new budget). |
| Scale | Control-plane tables hold tens of rows (profile versions, receipts); no per-tenant or per-school scaling dimension. |
| Availability / RPO / RTO | Readiness degrades to "custody unverified" without taking the API down; an unavailable evidence store fails activation closed, never open. RPO/RTO of the control-plane tables follows the platform backup policy (OWNER-OPS-001: 24 h RPO, 4 h RTO for the first release). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Operator text is English only (profile section 7); evidence values are locale-free ISO dates and integers. |
| Accessibility | Operator output is plain text/JSON readable by a screen reader; no colour-only status. |
| Retention | Receipts are append-only and retained for the life of the release evidence; they hold no personal data, so no erasure path is needed. Legacy credential values are never retained by this feature. |

---

## Observability & Operations

- **Signals**: `custody_claim_verdict_total{verdict}`, `security_parameter_unbound_total`, `legacy_credential_columns_present` (gauge, 0/1 per column), `custody_evidence_receipt_age_seconds`. Labels carry no tenant, school or principal identifiers.
- **Logs**: structured, redacted; secret-shaped substrings are dropped by the secret-pattern redaction helper (new work specified in feature 20; `common/pii-mask.util.ts` masks phone numbers only) and their drop is counted, never echoed.
- **Alerts / SLO**: page the owner when `security_parameter_unbound_total > 0` in a production-candidate artifact, when a receipt older than the approved profile's `evidence_max_age_seconds` backs an activation (a profile without that field refuses activation), or when the legacy columns are present after the retirement migration is recorded applied.
- **Audit events**: as listed in Security; written transactionally with the verdict they describe (BP-AUDIT-ATOMICITY-001).
- **Runbook entries**: "custody verdict failed", "unbound constant", "legacy column reappeared after restore"; each names the owner action and the rollback.
- **Support tooling**: the redacted inventory command and the receipt verifier; no tool prints a value.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Evidence store unavailable during activation | readiness check error | Activation refused with "custody unverified" | Retry the same verdict; no partial activation (fails closed) |
| Lost response from the inventory run | receipt id absent | Operator sees no receipt | Re-run is idempotent per run id; counts are recomputed, nothing is appended twice |
| Partial removal (column dropped, contracts stale) | contract freshness gate and `openapi-freshness` fail | Build blocked | Regenerate contracts; if the rehearsal receipt is missing, restore from the verified backup and redo |
| Duplicate or concurrent verdict computation | unique (claim, evidence digest) key | Single verdict row | Second writer reads the first |
| Revoked operator mid-run | live authority recheck at each step | Run stops at the next boundary | Already-written rows stay; a different authorized operator resumes |
| Provider outage or hosted-feature mismatch | parameter comparison reports an unsupported feature | Activation refused | Fix the profile or the provider setting, re-run |
| Restore re-introduces legacy columns | gauge `legacy_credential_columns_present` | Alert | Re-apply the quarantine migration; the restore runbook includes it as a mandatory step |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating**: nothing here enables a user operation. The verdict and comparison become blocking gates for any manifest that names a credential channel or a session parameter.
- **Migration order (expand/contract)**: (1) create append-only control-plane tables; (2) run the redacted inventory on the target project; (3) rehearse quarantine on a restored copy; (4) apply quarantine (revoke privileges); (5) after one release with zero readers, drop the columns; (6) regenerate contracts in the same change. Each step has a down-migration or a restore from the verified backup.
- **Data import**: none. Legacy values are never migrated anywhere.
- **Flag / kill switch**: the verifier ships in report-only mode until the first approved profile version exists, then blocking; the switch is a single readiness setting that cannot be turned off for a production-candidate artifact.
- **Rollback**: roll back the verifier to report-only and re-apply the previous profile version; never roll back by re-granting privileges on the legacy columns.
- **No live Supabase** is touched until dev and testing are complete (owner policy 2026-09-29).

---

## Dependencies, Risks & Open Questions

**Upstream**: Feature 35 (artifact and client-contract identity); ADR-005 BFF session implementation; ADR-007 operation catalogue (credential channel per operation). **Downstream**: any later native profile (needs the accepted custody ADR), identity/MFA activation (needs the retirement receipt).

| Risk | Mitigation |
|------|-----------|
| A "proposal" document is quoted as policy in a release claim | The verdict is machine-checked at gate time, not prose-checked |
| Receipts leak a secret through a debugging aid | Receipt writer refuses secret-shaped fields; canary test and mutation proof |
| Hosted provider differs from documentation | Every provider feature must carry evidence; unsupported features fail activation |
| Dropping columns breaks an unknown reader | Quarantine first, one release with zero readers, then removal; source scan test |

**Open questions**
1. Do the live legacy columns hold values? Owner: platform operator (redacted inventory), due before identity activation in staging (about 2026-11-28 stage); blocked on creating the staging project.
2. Final approved algorithms and provider-feature support per profile version; lifetimes and budgets are already decided as provisional values (OPS-KEYS-001, D3-SESSION-NAT-BUDGETS) and are frozen from the LB-34 measurements. Owner: technical owner; due with the staging load run.
3. Whether the later native profile uses refresh-only custody. Owner: owner decision after the independent threat-model review; not before the native profile is scheduled (post-launch).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-IDENTITY-001-SAMESITE** (DECIDED). SameSite policy for the __Host-bp_session cookie (O-51-1, 42 Q a; ADR-005 requires an explicitly reviewed value). **Decided value:** SameSite=Lax. Issued cookie exactly: __Host-bp_session=<handle>; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=<n>; Expires=<date>, with no Domain attribute; the clearing cookie mirrors it with Max-Age=0. SameSite is defence in depth only: Origin allowlist, Fetch Metadata and x-bp-csrf stay mandatory on every unsafe request, and cookie-plus-Bearer requests are denied. A D3 unit case asserts the exact issued and cleared Set-Cookie strings so any silent change fails. Strict is rejected because the emailed recovery, setup and invitation links are top-level cross-site return navigations that must carry an existing session where one exists; None is rejected outright.
- **OWNER-IDENTITY-001-NATIVE-CUSTODY** (DECIDED). Approved at-rest native session representation and whether a native profile uses refresh-only custody (26 Q1, 34 Q3, 42 Q b). **Decided value:** No native profile until an accepted threat-model ADR (proposed INV-SEC-022) under owner decision OWNER-NATIVE-SECURITY-001 (queued DEFERRED, see STRUCT-PROPOSED-IDS) chooses the representation; native stays disabled and Bearer to enabled operations stays denied (ADR-007-A7). Default for that ADR to evaluate first: refresh-only custody in one platform-backed secure adapter (Keystore/Keychain), no persisted access token, access tokens in memory only, exposed only to the authenticated NestJS transport. Owner and independent security reviewer decide when the native profile is scheduled (post-launch).
- **O-34-1** (DECIDED). Do the live legacy credential columns hold values? **Decided value:** LANE-OPS runs the redacted inventory query locally on the restored 2026-09-11 dump and attaches the rows as evidence; on the new staging and production projects the run returns zero rows and is still receipted. Any row found locally is an owner data fact for the LB-31 quarantine.
- **O-34-2** (DECIDED-PENDING-EVIDENCE). Final approved algorithms, lifetimes and budgets per profile version (34 Q2, 42 Q c). **Decided value:** Starting values are OPS-KEYS-001 (idle 3600 s, absolute 43200 s, login attempt 300 s, refresh attempt 30 s, provider timeout 10000 ms) and AUTH-CEREMONY-LIFETIMES; they may be shortened any time and lengthened only by a recorded decision after the staging load run; final values frozen in the release receipt. Evidence that changes it: staging load run showing login 429s or refresh failures above 1 percent.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Canonical gates every task of this feature must pass (identical for all features):**
- Backend: `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run`, and immediately before reporting `... check`; coverage floor 99/99/99/81 (lines/statements/functions/branches).
- Local CI mirror: `bash scripts/ci-local-gates.sh` (tsc is a gate because ts-jest is transpile-only; semgrep ratchet gate 8 may never exceed `.semgrep-baseline`; god-file caps; `openapi-freshness`; gate [41] requires every gate to be cited by a spec clause).
- Portal: `pnpm --filter @brightpath/portal test` (Vitest) and Playwright for browser journeys; Flutter: `FLUTTER_SUPPRESS_ANALYTICS=true flutter test` in `apps/flutter` plus `integration_test` device cases on the named low-end Android phone.
- Mutation proof (INV-VERIFY): for each enforcement boundary revert it, watch the focused anchor fail, restore it, watch it pass; the proof is recorded through the registered check, with full logs kept.
- Every anchor in the Test Coverage Map is written RED first; no anchor is renamed; a test that always passes (assertion-free) fails the assertion-free ratchet.

**Feature-specific pyramid**
- Unit: custody verdict function, profile-comparison function, receipt secret filter (canary rejection), legacy-column source scan.
- Integration (real PostgreSQL): inventory query returns presence/ACL/counts only; quarantine migration revokes client-role access; restore re-applies it.
- Contract: regenerated Prisma/TypeScript/Dart projections no longer expose `password_hash`/`two_factor_secret`; `openapi-freshness` green.
- End-to-end (Playwright): after login, browser storage and service-worker caches contain no token-shaped canary (AUTH-WEB-AC-001); cookie-plus-Bearer rejected.
- Device (Flutter): a single secure-store adapter holds credentials; no second store (guards the proposal, never enables native).
- Security: seeded token canary in logs/telemetry, replayed handle, ambiguous credential request.
- Mutation targets: missing-evidence check, single-authority check, profile comparison, receipt filter, column removal.

---

## DevSecOps & Supply Chain

**Baseline for every feature:** backend Prisma runs as `service_role` and bypasses RLS, so every tenant/school/resource-scoped query carries explicit predicates (RLS is the independent second layer). Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; new invariant checks are added there, not as one-off scripts. No secret appears in code, fixtures, logs or receipts; keys rotate through the secret store. A new dependency needs a licence check (`scripts/check-production-licenses.mjs`), a frozen lockfile, an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`) and a CVE policy decision. No Edge Function is deployed in the first profile (J-C16). Service roles are least privilege.

**STRIDE:** Spoofing - provider subject binding unchanged; Tampering - append-only evidence and migration receipts; Repudiation - audited verdicts; Information disclosure - the central risk: secrets in evidence, handled by refusal not redaction; Denial of service - budgets keyed per identifier so one account guess cannot lock a school; Elevation - cookie plus Bearer ambiguity denied.
**ASVS/API Top 10:** ASVS V2/V3 (authentication and session management), V8 (data protection); API2 (broken authentication), API8 (security misconfiguration - unbound constants).
**SAST/semgrep:** add a rule failing any non-test read of `password_hash`/`two_factor_secret`; keep the existing token-in-storage rules.
**Secrets:** the encrypted BFF refresh material key is held in the Vercel secret store with an overlap rotation rehearsed; no value in evidence. **Dependencies:** none new.

---

## Code Quality & Consistency

**Baseline for every feature:** controller -> service -> helper layering; class-validator DTOs on every endpoint; typed error envelope with registered error codes; god-file caps (backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200; specs exempt) met by extracting `-helper.ts`/`-guard.ts` files; generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, OpenAPI clients) are never hand-edited; all schema changes through `supabase/migrations/YYYYMMDDHHMMSS_description.sql` with RLS enabled.

**Reuse (name them):** `bff-session-crypto.helper.ts`, `bff-session.store.ts`, `bff-http-policy.helper.ts`, `bff-session-lifecycle.helper.ts`, `session-tracking.helper.ts`, `applied-schema` fallbacks; new logic goes into `common/graph-session-custody-policy-helper.ts` (D2) and is called from the existing auth guards without growing them past the caps. Error codes come from the registered envelope (`AUTH_*`). Consistent with the sibling control features (34, 35, 39): verdict functions are pure and non-activating.

---

## UX Content, Design System & Accessibility

No end-user UI. Operator and developer messages: plain language and actionable ("Custody claim rejected: no accepted INV-SEC-022 evidence. Mark it PROPOSED or attach the ADR."). Where a user does see session failures (portal re-login prompts, native re-authentication), copy follows UX_SPEC section 3 error recovery: say what happened, preserve entered work and give one next step; no account-existence hints on pre-authentication errors. Accessibility of those prompts is covered by Feature 40.

---

## Compliance & Data Governance

- **Data classes:** provider refresh material and legacy hashes/factor secrets are secret-bearing; evidence receipts hold counts only.
- **Minimisation:** retire the legacy fields entirely; keep no copy.
- **Lawful basis:** security of processing; no new personal data is collected.
- **Retention/deletion:** retired columns are removed; backups keep the pre-removal state only for the platform backup window and the restore runbook re-applies quarantine.
- **Subject access:** not applicable (no personal data stored by the controls).
- **Cross-border:** the identity provider and database host follow LB-28/LB-08 subprocessor decisions.
- **Audit trail:** custody verdicts and retirement steps (see Security).

---

## Documentation & Support

**Baseline for every feature:** Swagger decorators on every endpoint and `backend/openapi.json` regenerated with `npm run swagger:export` (CI gate `openapi-freshness`); the living reference documents named under "Reference updates" are changed in the same pull request; the owner-facing runbook entries listed in Observability & Operations exist before the feature is marked done.

Swagger for any readiness fields; operator runbook "Redacted legacy credential inventory and quarantine rehearsal"; security note "Custody claims: proposal vs accepted" for reviewers; update `docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md` status line when evidence changes; release note: "native session custody is not enabled in this release".

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: BP-CAND-0153 (section 4.4 "Native and authorized non-browser sessions", lines 1072-1085, the `NEW-CLAUSE` spec-gap disposition at lines 1115-1131, and section 4.9, lines 1339-1353), BP-CAND-0156 (section 4.10, security parameters, lines 1378-1383) and BP-CAND-0144 (section 4.7 legacy credential columns, lines 1255-1272). All three candidates are `ACCEPTED` in `BLUEPRINT_RECONCILIATION.json` and bound to `PRODUCT-D3-BPA-SESSION-CUSTODY`.

| # | BLUEPRINT.md says | PRODUCT_SPEC / decision / profile says | Resolution |
|---|-------------------|----------------------------------------|------------|
| 1 | Flutter persists only refresh authority and holds the access token in memory (INV-SEC-022 target) | The same Blueprint labels this "proposed, not an accepted contract"; NATIVE_SESSION_CUSTODY_REVIEW shows SDK recovery breaks if access tokens are merely stripped; CLAUDE.md rule 3 says the exact at-rest representation is a pending ADR | **Resolved**: treated as a proposal; BP-BLUEPRINT-0153 forbids accepted status. Native stays disabled (profile section 4; ADR-007-A7). |
| 2 | Blueprint refers to `public.users.password_hash` / `two_factor_secret` | Prisma exposes them on model `public_users` (`@@map("users")`); no non-test reader/writer found in the 2026-09-04 audit | **Resolved**: same columns; inventory targets the table name, tests target the model name. |
| 3 | Concrete lifetimes and budgets appear as examples in section 4 | Section 4.10 says examples cannot override current provider behavior; D3-SESSION-NAT-BUDGETS sets only planning values | **Resolved**: examples are not policy (BP-BLUEPRINT-0156). Provisional values are decided in the 2026-10-07 owner-decision record (lifetimes in OPS-KEYS-001, budgets in D3-SESSION-NAT-BUDGETS amended by J-C12/J-C22), with the owner's ratification receipt still pending; the final frozen values stay **OPEN** until the LB-34 staging run is recorded in the release receipt. |
| 4 | Browser stores a Supabase session today | ADR-005 item 9: documented non-conformance and release blocker | **Resolved by reference**: owned by the BFF session feature; this feature only asserts it is never described as accepted. |
| 5 | Whether live legacy columns hold data | Unknown | **OPEN**: owner/provider action, redacted inventory against the live project (blocked by the Supabase policy: no live Supabase until dev and testing are complete). |
| 6 | Hosted Supabase refresh-token reuse window and rotation behavior | Needs provider evidence | **OPEN**: LB-31 staging cutover evidence. |

---

## Acceptance Criteria (Gherkin)

### US-34.1 — Native custody proposals cannot masquerade as accepted policy

#### Scenario: BP-BLUEPRINT-0153-AC-001 — refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence
*Requirement BP-BLUEPRINT-0153-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0153-AC-001.*  
*   **Given** a trace that claims refresh-only native storage is accepted
*   **And** the INV-SEC-022 clause, threat model and ADR evidence are absent
*   **When** the custody verifier evaluates the trace together with the cookie-plus-Bearer, duplicate-store and single-authority checks
*   **Then** verification fails with the missing-evidence reason and no profile or SDK row is marked enabled
*   **And** one credential authority and zero duplicate stores remain enforced, and the same design stated only as a proposal still passes as a proposal

---

### US-34.2 — Security parameters are versioned, approved policy

#### Scenario: BP-BLUEPRINT-0156-AC-001 — configured parameters must equal the approved security profile
*Requirement BP-BLUEPRINT-0156-001; PRODUCT_SPEC criterion BP-BLUEPRINT-0156-AC-001.*  
*   **Given** a configured set of algorithms, lifetimes and abuse limits
*   **And** an approved provider/security profile version
*   **When** the activation comparison runs, including one unbound constant and one provider feature the project does not support
*   **Then** each unbound constant and unsupported feature is listed and activation evidence is refused
*   **And** a fully bound configuration passes and records the profile version it matched

---

### US-34.3 — Legacy credential columns are retired without exposing secrets

#### Scenario: BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 — redacted inventory, rehearsed removal and restore, no secret in receipts
*Requirement BP-LEGACY-CREDENTIAL-RETIREMENT-001; PRODUCT_SPEC criterion BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001.*  
*   **Given** legacy password/factor columns that may hold values
*   **And** a canary secret planted in a fixture schema
*   **When** the redacted inventory is retained and the approved removal or quarantine is rehearsed with restore and contract refresh
*   **Then** the receipt holds column presence, ACL and value counts only and none of the canary text
*   **And** restore returns the pre-rehearsal state, the regenerated contracts no longer project the fields, and no non-test code reads them

---

## Test Coverage Map

Rows follow `features/anchors/BPA-SESSION-CUSTODY.json` exactly: one row per `ac_map` entry of each graph task. "existing" marks a case already present in the live repository whose full name is quoted verbatim and covers the criterion's core (extend it where the criterion adds sub-cases); "new" marks a case the owning task must add RED-first under the quoted full name (describe + test title).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-34.1 BP-BLUEPRINT-0153-AC-001 — refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence (spec) | D1 | BP-BLUEPRINT-0153-001 | BP-BLUEPRINT-0153-AC-001 | `SPEC-CASE requirement-trace` |
| US-34.2 BP-BLUEPRINT-0156-AC-001 — configured parameters must equal the approved security profile (spec) | D1 | BP-BLUEPRINT-0156-001 | BP-BLUEPRINT-0156-AC-001 | `SPEC-CASE requirement-trace` |
| US-34.3 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 — redacted inventory, rehearsed removal and restore, no secret in receipts (spec) | D1 | BP-LEGACY-CREDENTIAL-RETIREMENT-001 | BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 | `SPEC-CASE requirement-trace` |
| US-34.1 BP-BLUEPRINT-0153-AC-001 — refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence (new) | D2 | BP-BLUEPRINT-0153-001 | BP-BLUEPRINT-0153-AC-001 | `JEST-CASE backend/src/common/graph-session-custody-policy-helper.spec.ts::BPA-SESSION-CUSTODY D2 BP-BLUEPRINT-0153-AC-001: refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence` |
| US-34.2 BP-BLUEPRINT-0156-AC-001 — configured parameters must equal the approved security profile (new) | D2 | BP-BLUEPRINT-0156-001 | BP-BLUEPRINT-0156-AC-001 | `JEST-CASE backend/src/common/graph-session-custody-policy-helper.spec.ts::BPA-SESSION-CUSTODY D2 BP-BLUEPRINT-0156-AC-001: configured parameters must equal the approved security profile` |
| US-34.3 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 — redacted inventory, rehearsed removal and restore, no secret in receipts (new) | D2 | BP-LEGACY-CREDENTIAL-RETIREMENT-001 | BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 | `JEST-CASE backend/src/common/graph-session-custody-policy-helper.spec.ts::BPA-SESSION-CUSTODY D2 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts` |
| US-34.1 BP-BLUEPRINT-0153-AC-001 — refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence (new) | D3 | BP-BLUEPRINT-0153-001 | BP-BLUEPRINT-0153-AC-001 | `JEST-CASE backend/src/auth/bff-session-authenticator.spec.ts::BPA-SESSION-CUSTODY D3 BP-BLUEPRINT-0153-AC-001: cookie plus Bearer is rejected as ambiguous and one credential authority holds whatever custody is proposed` |
| US-34.2 BP-BLUEPRINT-0156-AC-001 — configured parameters must equal the approved security profile (new) | D3 | BP-BLUEPRINT-0156-001 | BP-BLUEPRINT-0156-AC-001 | `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::BPA-SESSION-CUSTODY D3 BP-BLUEPRINT-0156-AC-001: configured parameters must equal the approved security profile` |
| US-34.3 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 — redacted inventory, rehearsed removal and restore, no secret in receipts (new) | D3 | BP-LEGACY-CREDENTIAL-RETIREMENT-001 | BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 | `JEST-CASE backend/src/auth/applied-schema-fallback.spec.ts::BPA-SESSION-CUSTODY D3 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts` |
| US-34.1 BP-BLUEPRINT-0153-AC-001 — refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence (new) | D4 | BP-BLUEPRINT-0153-001 | BP-BLUEPRINT-0153-AC-001 | `JEST-CASE backend/src/auth/auth-session.controller.spec.ts::BPA-SESSION-CUSTODY D4 BP-BLUEPRINT-0153-AC-001: auth session routes accept exactly one credential channel and keep no second credential store, whatever custody is proposed` |
| US-34.2 BP-BLUEPRINT-0156-AC-001 — configured parameters must equal the approved security profile (new) | D4 | BP-BLUEPRINT-0156-001 | BP-BLUEPRINT-0156-AC-001 | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::BPA-SESSION-CUSTODY D4 BP-BLUEPRINT-0156-AC-001: configured parameters must equal the approved security profile` |
| US-34.3 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 — redacted inventory, rehearsed removal and restore, no secret in receipts (new) | D4 | BP-LEGACY-CREDENTIAL-RETIREMENT-001 | BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-SESSION-CUSTODY D4 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts` |
| US-34.1 BP-BLUEPRINT-0153-AC-001 — refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence (new) | D5 | BP-BLUEPRINT-0153-001 | BP-BLUEPRINT-0153-AC-001 | `JEST-CASE backend/src/common/graph-session-custody-acceptance.spec.ts::BPA-SESSION-CUSTODY D5 BP-BLUEPRINT-0153-AC-001: refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence` |
| US-34.2 BP-BLUEPRINT-0156-AC-001 — configured parameters must equal the approved security profile (new) | D5 | BP-BLUEPRINT-0156-001 | BP-BLUEPRINT-0156-AC-001 | `JEST-CASE backend/src/common/graph-session-custody-acceptance.spec.ts::BPA-SESSION-CUSTODY D5 BP-BLUEPRINT-0156-AC-001: configured parameters must equal the approved security profile` |
| US-34.3 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 — redacted inventory, rehearsed removal and restore, no secret in receipts (new) | D5 | BP-LEGACY-CREDENTIAL-RETIREMENT-001 | BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 | `JEST-CASE backend/src/common/graph-session-custody-acceptance.spec.ts::BPA-SESSION-CUSTODY D5 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts` |

**Anchor scope notes.** Rule for every feature in this batch: an anchor case proves the facet of its criterion that lives at the surface of its spec file, and is written RED first under its quoted full name with assertions on that facet only; the facets it cannot reach are carried by the D2 policy-helper case (pure verdict), a D3 script, Dart or Vitest case, or a Definition of Done item, never by a vacuous or renamed backend case. Here: D2 proves the pure verdict, comparison and receipt-filter functions; the D3/D4 anchors for BP-BLUEPRINT-0153-AC-001 prove the single-authority facet (cookie plus Bearer rejected as ambiguous, no second credential store) at the authenticator and the auth-session routes, while the accepted-versus-proposed claim check is D2/D5 plus the gate script; the BP-BLUEPRINT-0156-AC-001 anchors prove that the effective BFF HTTP policy and session-lifecycle parameters equal the approved profile entries; the BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001 anchors prove that auth code and the schema-fallback paths run with the retired columns absent or revoked and never select them. The live inventory, the rehearsal on a restored copy and the generated-contract diff (Prisma, both TypeScript projections, Dart) are operator runbook and script evidence listed in Definition of Done, not Jest cases.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 34 (Session Custody and Credential Policy) from @features/feature-34-session-custody.md on branch `feature/34-session-custody`.

Work the graph tasks in order: PRODUCT-D2-BPA-SESSION-CUSTODY (policy-input and target-contract boundary, non-activating), then D3 (the server or client
trust/data primitive), D4 (the joined journey across admitted surfaces), D5 (adverse, mutation and mixed-version acceptance). D1 is this
specification and creates no approval. For every task, take its ac_map rows from the Test Coverage Map; write each quoted anchor case RED
first, then the minimum code that turns it green, and never rename an anchor.
Layer order: migration (supabase/migrations only) -> backend DTO/service/guard (NestJS, class-validator, Swagger) -> regenerate OpenAPI and
both client projections -> portal (MUI v7 only) -> native (Flutter Material 3/Cupertino, no WebView) where the feature lists a native screen.
Every query predicates tenant plus the applicable school/resource scope on the backend path; client guards are presentation only.
Honour the profile: FIRST_SCHOOL_PORTAL_V1 is portal-only and online-only; a row that profile does not enable ships disabled and denied at the
server, and no route, navigation item or SDK operation advertises it.
Run the canonical verification (docker info first, then node scripts/canonical-backend-verification.mjs run, then check) and bash scripts/ci-local-gates.sh.
Do not implement behavior that is not in this spec. Where this spec says OPEN, stop and record the owning decision instead of choosing.
```

**Reference updates for this feature:** `docs/architecture/specs/SECURITY_SPEC.md`, `docs/architecture/specs/BFF_SESSION_STORAGE_SPEC.md`, `docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md`, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (INV-SEC-022 NEW-CLAUSE, only if SPECIFY lands it), `docs/product/PRODUCT_SPEC.md`

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-SESSION-CUSTODY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] INV-SEC-022 NEW-CLAUSE written (or explicitly kept UNENFORCED within the ratchet) in the same commit as the first enforcing check
- [ ] receipt secret filter proven by a canary that is refused, not redacted
- [ ] all 9 functional requirements (FR-001..FR-009) and all Success Criteria (SC-001..SC-004) satisfied
- [ ] Test Coverage Map complete: 3 requirement/criterion rows x 5 graph tasks = 15 anchors, none renamed

---

## Out of Scope

- Sign-in, refresh, revocation, session list and elevation behavior (identity features; BP-SESSION-*).
- The native session authority implementation and its secure-storage adapter (separate feature; native release profile stays disabled).
- Certificate pinning and forced-update policy (disabled until their own ADRs are accepted, CLAUDE.md quick reference).
- BFF cookie, CSRF and origin policy implementation (ADR-005 feature); only referenced here as the single authority.
- Contract and artifact identity (see [Feature 35](feature-35-surface-contracts.md)).
- Operation catalogue and trust-root controls (see [Feature 39](feature-39-typed-offline.md)).
- The full native session-custody design and durable cross-cutting controls (see [Feature 26 — Native Session Custody and Durable Cross-Cutting Controls](feature-26-native-session-custody.md)); this feature only guards the proposal-versus-accepted boundary and the parameter and legacy-column controls.
- API credential intake and BFF transport (see [Feature 51 — API Authority](feature-51-api-authority.md)).
- Keys, secrets, transport trust and supply-chain integrity (see [Feature 80 — Keys, Secrets, Transport Trust and Supply-Chain Integrity](feature-80-security-keys-supply-chain.md)).
- Identity, principal binding and invitations (see [Feature 21 — Identity, Principal Binding, Invitations and Learner Relationships](feature-21-identity-relationships.md)).

---

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Note |
|-----|------------------------|------|
| BP-BLUEPRINT-0153-001 (control) | Not listed as a row; applies as a boundary: native is N/A for launch (ADR-007-A7, native N/A receipt) | Waiting on: owner custody decision and INV-SEC-022 for any later native profile |
| BP-BLUEPRINT-0156-001 (control) | Applies to the BFF parameters used by list A rows 5-9 (sign-in, refresh, revoke) | Waiting on: LB-34 staging calibration of budgets |
| BP-LEGACY-CREDENTIAL-RETIREMENT-001 (control) | Required before identity activation in staging and production (OWNER-IDENTITY-001, Blueprint 4.7) | Waiting on: redacted live inventory (no live Supabase until dev/testing complete) |
| Native Bearer custody for Flutter | Post-launch | Separate feature; ADR needed |

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows the release profile enables and only through the evidence below; everything else stays honestly disabled.

1. **Specification integrity.** Evidence: the three PRODUCT_SPEC controls, ADR-005 acceptance criteria AUTH-WEB-AC-001..010, `docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md`, BLUEPRINT.md 4.4/4.7/4.10 and the Prisma schema showing the legacy columns. The spec is correct only while INV-SEC-022 stays a proposal and the live inventory has not contradicted the source audit.
   - *Falsifiers (evidence that would prove this spec wrong):*
     - A redacted live inventory showing the legacy columns hold values that something still reads (the quarantine-first, remove-later order would then need a data-owner step).
     - Provider evidence that a lifetime or feature the profile assumes is not configurable on the hosted project.
     - An accepted custody ADR that stores more than refresh authority (the single-authority rule would need restating, not the proposal-vs-accepted rule).
     - A canary secret appearing in any retained receipt (the receipt filter would be proven inadequate).

2. **Implementation conformance.** The traced chain for every row is requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control:
   - Requirement and criterion: the 3 rows of the Test Coverage Map (D1 `SPEC-CASE requirement-trace` binds each to PRODUCT_SPEC).
   - Decision: the owner decisions and ADRs named in Related and in Blueprint Reconciliation; OPEN items name their owning packet.
   - Implementation boundary: `backend/src/auth/` (BFF session helpers, guards, strategy), `backend/src/common/graph-session-custody-policy-helper.ts`, a verifier under `scripts/`, control-plane migrations and the retirement migration, regenerated contracts, and (for the single-authority proof) `apps/flutter/lib/core/auth/`.
   - Independent evidence: the four implementation tasks' anchors (policy helper D2, primitive D3, journey D4, acceptance with mutation and mixed-version cases D5), the canonical backend battery and the mutation proof (revert, fail, restore, pass).
   - Production signal: `custody_claim_verdict_total`, `security_parameter_unbound_total`, `legacy_credential_columns_present`, receipt age; BFF session metrics from ADR-005 AUTH-WEB-AC-009 (rotation, replay, revocation lag).
   - Detect, contain, reverse: Verifier returns to report-only through a reviewed change; re-apply quarantine after any restore; rollback never re-grants privileges on the legacy columns; the native profile remains disabled as the containment for custody.

3. **Completion path.** Critical journeys: portal sign-in/refresh/logout with no script-readable credential; operator inventory and rehearsal. SLO signals: zero unbound constants, zero legacy columns present after the retirement receipt. Observation window: with the controlled release (28 days from go-live). Owned follow-ups: live inventory (blocked on staging project), LB-34 budget calibration, native custody ADR (post-launch).
   - IMPLEMENTED: every anchor exists and passes in its canonical check; VERIFIED: independent run of the canonical battery with mutation proofs; CODE-CONVERGED: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (MASTERPIECE_WORKFLOW); RELEASE-READY and PRODUCTION-COMPLETE: only through the profile receipts, the observation window and the named owner actions - never inferred from tests.
   - Nothing here may be reported FIXED-NOT-LIVE without a named owner action; the owner-action items are listed in Release Status and in Dependencies, Risks & Open Questions.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
