# Feature: API Authority: Inventory, BFF Transport and Credential Intake

**Feature ID:** 51
**BrightPath feature:** BPB-API-AUTHORITY
**Branch pattern:** `feature/51-api-authority`
**Status:** Draft
**Created:** 2026-10-09
**Input:** One honest HTTP inventory derived from NestJS/OpenAPI, portal business traffic only through the same-origin opaque-session BFF, and ambiguous or spoofed credentials rejected before any credential is chosen or any effect runs
**Graph tasks:** PRODUCT-D1-BPB-API-AUTHORITY (spec) · PRODUCT-D2..D5-BPB-API-AUTHORITY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-04](feature-04-admissions.md) `PRODUCT-D3-BPA-ADMISSIONS` (before this feature's D4/D5); [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-11](feature-11-country-profiles.md) `PRODUCT-D3-BPA-COUNTRY-PROFILES` (before this feature's D4/D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); [feature-39](feature-39-typed-offline.md) `PRODUCT-D3-BPA-TYPED-OFFLINE` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): ADR-005 session BFF and the existing `bff-*` intake helpers; ADR-006 school authorization scope; the LB-09/LB-11 operation catalogue (inventory is keyed by it once it exists)
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0380-001`, `BP-BLUEPRINT-0381-BFF-001`, `BP-BLUEPRINT-0383-001` and their acceptance criteria; BLUEPRINT.md section 14 introduction, 14.1 (including the ambiguity sentence) and 14.2; CLAUDE.md rules 3, 4, 8 and 10; ADR-005 decisions 1, 2, 5, 6, 7; ADR-007 (proposed); INV-AUTHZ-028; FIRST_SCHOOL_PORTAL_V1 section 4 (surface) and section 10 (BFF session switch D3-SESSION)

---

## User Stories

### US-51.1: The route inventory never overstates what is true
**As a** platform owner and independent reviewer  
**I want to** the HTTP inventory to come from NestJS and the generated OpenAPI document and to keep schema presence, handler behavior and release-completion evidence as three separate facts  
**So that** a route that merely appears in Swagger is never read as working, approved or released

**Priority:** P1  
**Independent test:** Add a Swagger-declared route whose handler violates its contract; the inventory lists the route and reports behavior evidence and release-completion evidence as not current  
**Acceptance scenarios:** see ### US-51.1 under Acceptance Criteria

### US-51.2: Portal business traffic uses the BFF only
**As a** school staff member using the portal  
**I want to** every business-data request to go through the same-origin versioned NestJS BFF with the opaque host-only HttpOnly cookie, and unsafe requests to carry a valid Origin, Fetch Metadata and session-bound CSRF value  
**So that** no browser script ever holds a provider token and a cross-site page cannot act on my behalf

**Priority:** P1  
**Independent test:** Perform one safe read and one unsafe write through the BFF; then mutate Origin, Fetch Metadata and CSRF on the write and observe denial before any effect; inspect browser storage and routes with credential canaries and find none  
**Acceptance scenarios:** see ### US-51.2 under Acceptance Criteria

### US-51.3: Ambiguous credentials fail closed
**As a** security reviewer  
**I want to** a request that presents more than one credential mode, a spoofed Origin or forwarded headers, or no CSRF value on an effectful BFF route to be rejected before a credential is selected and before any mutation  
**So that** confused-deputy and credential-substitution attacks have no path

**Priority:** P1  
**Independent test:** Send Cookie plus Bearer together, spoof Origin and Forwarded headers, and omit CSRF on an effectful BFF route; observe rejection with no principal derived and no row written  
**Acceptance scenarios:** see ### US-51.3 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0380-001): The HTTP inventory MUST be derived from the NestJS route and DTO model and the generated `backend/openapi.json`, with no second handwritten endpoint list; the generated document is the machine-readable inventory of checked-in routes and schemas (BLUEPRINT.md section 14 introduction).
- **FR-002** (BP-BLUEPRINT-0380-001): Each inventory entry MUST carry three independent facts: schema presence (from OpenAPI), behavior evidence (a passing, artifact-bound operation test) and release-completion evidence (the full outcome-to-recovery chain, Feature 55); the absence of the second or third MUST NOT be inferred from the first, and a handler that violates its declared contract MUST leave the latter two non-current.
- **FR-003** (BP-BLUEPRINT-0380-001): A route that is present in the code but absent from the signed release decision MUST be reported as denied by the release-admission boundary, never as available; missing or contradictory operation metadata fails closed (BLUEPRINT.md 14.2, INV-AUTHZ-028).
- **FR-004** (BP-BLUEPRINT-0381-BFF-001): Every portal and PWA business-data request MUST use the versioned same-origin `/api` NestJS BFF with the opaque host-only cookie `__Host-bp_session` (`Secure`, `HttpOnly`, `Path=/`, no `Domain`); the browser MUST receive no provider access or refresh token and MUST NOT call Supabase database, RPC, Edge Function, Realtime or general Storage APIs (CLAUDE.md rule 3).
- **FR-005** (BP-BLUEPRINT-0381-BFF-001): A cookie-authenticated unsafe request MUST present an exact allowed Origin, valid Fetch Metadata and a session-bound unpredictable CSRF value in the custom `x-bp-csrf` header; any missing or invalid signal MUST deny before the effect. A safe read MUST follow the safe-method transport policy defined by ADR-005 and MUST NOT require a browser Origin merely because it is same-origin.
- **FR-006** (BP-BLUEPRINT-0381-BFF-001): A request carrying both the portal cookie and an `Authorization: Bearer` credential MUST be rejected as ambiguous; the native Bearer path MUST remain intact for Flutter and explicitly authorized non-browser clients.
- **FR-007** (BP-BLUEPRINT-0381-BFF-001): Credential canaries (seeded fake tokens and cookies) MUST NOT appear in browser storage, service-worker caches, URLs, logs, error reports or response bodies of any route; session lifecycle (create, refresh, revoke, expiry) stays owned by the session features and is not re-specified here.
- **FR-008** (BP-BLUEPRINT-0383-001): Cookie plus Bearer presented together, a spoofed or mismatched `Origin`, spoofed `Forwarded`/`X-Forwarded-*`/`Host` values and an omitted CSRF value on an effectful BFF route MUST be rejected before credential selection and before any mutation; headers MUST be coherent and single-valued in both raw and parsed form.
- **FR-009** (BP-BLUEPRINT-0383-001): CORS, cookie scope and trusted origins MUST be bound to the exact deployed origin and profile configuration; wildcard-with-credentials, inferred origins (from Host or forwarded headers) and a cookie shared between unrelated `vercel.app` sites MUST NOT be accepted.
- **FR-010** (BP-BLUEPRINT-0383-001, supporting control derived from ADR-005 decision 7 and the existing intake guard; not wording of the requirement): The BFF intake guard MUST run before the global policy guards so that account suspension, forced password change, mandatory MFA and subscription revocation are enforced on the canonical principal before any business effect; an arbitrary principal-shaped object on the request MUST NOT be trusted.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0380-001`, `BP-BLUEPRINT-0381-BFF-001`, `BP-BLUEPRINT-0383-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- The current portal-persisted Supabase browser session is a documented transitional non-conformance and release blocker (CLAUDE.md rule 3, ADR-005 decision 9). This feature specifies the target; it does not claim the target is shipped. The BFF session switch is graph node D3-SESSION (FIRST_SCHOOL_PORTAL_V1 section 10, item 4).
- Session lifecycle (creation, refresh, rotation, revocation, idle and absolute expiry, MFA elevation) is owned by the session-custody features; this feature covers transport and credential intake only.
- The first-school profile is portal-only, so the native Bearer path is preserved by tests but not exercised by a released surface.
- The existing `bff-http-policy.helper`, `bff-request-intake.guard`, `bff-session-authenticator` and the `bff_sessions` family of tables are the implementation base; this feature adds the inventory separation and the missing adverse cases.
- Operation-level admission by signed release decision depends on ADR-007 (proposed, not accepted); until then `ReleaseAdmissionGuard` keeps product operations unreachable in deployed runtimes and no capability may claim `ENABLED`.

## Edge Cases

- Safe read with no Origin header and `Sec-Fetch-Site: same-origin`: permitted; the same request with a wrong Origin present: rejected.
- Unsafe request with a correct Origin but missing or stale CSRF: denied; with a correct CSRF but cross-site Fetch Metadata: denied.
- CSRF value valid for another session handle: denied (session-bound).
- Duplicate `Cookie`, duplicate `Origin` or a raw-vs-parsed header mismatch: denied.
- Unrelated cookies alongside the session cookie: ignored; a second `__Host-bp_session` value: denied.
- Bearer token with a valid cookie where the two identify different users: denied, not resolved to either.
- `X-Forwarded-Host` pointing at the attacker origin while the real Host is correct: the forwarded value never admits an origin.
- OPTIONS preflight from an unconfigured origin: no credentialed CORS headers returned.
- A swagger route present in `openapi.json` but removed from the controller graph (or vice versa): inventory reports the mismatch, not a silent merge.
- A route with `@Public()` metadata: still subject to release admission and provider authentication where applicable; public metadata is not release authority.

## Success Criteria

- **SC-001**: The inventory test fails if a route is reported as behavior-complete or release-complete solely because it appears in `openapi.json` (seeded violating route test).
- **SC-002**: 100% of cookie-authenticated unsafe routes in the enabled set deny when Origin, Fetch Metadata or CSRF is mutated one at a time, with zero rows written.
- **SC-003**: A request with Cookie plus Bearer is rejected with no principal derived in 100% of tested routes in the enabled set.
- **SC-004**: A credential-canary sweep over browser storage, caches, URLs, logs and response bodies for the enabled flows finds zero canaries.
- **SC-005**: Spoofed Origin, Host and Forwarded variants (at least 10) never admit an unconfigured origin.
- **SC-006**: Reverting any one control (Origin check, Fetch Metadata check, CSRF check, ambiguity rejection, inventory separation) fails at least one anchor (mutation proof).

---

## Data Ownership & Isolation

Credential intake decides who is calling; it must not itself widen what the caller can reach.

| Rule | Requirement |
|------|-------------|
| **Single canonical principal** | Either a BFF session or a native Bearer token yields one principal; the intake never merges two. Roles, tenant, school/leaf scope and organization scope are derived server-side (ADR-005 decision 7, ADR-006), never read from the client or from a cached role. |
| **Tenant and school predicates** | After intake, every query predicates tenant and the applicable school/resource inside the database call. Backend Prisma connects as service_role and bypasses RLS, so RLS cannot repair an unscoped query (CLAUDE.md rule 8). |
| **Revalidation per request** | Account status, tenant status, subscription, MFA, forced password change and revocation are rechecked on the canonical principal for each request; a cookie that was valid yesterday grants nothing today. |
| **Inventory visibility** | The inventory of routes is operator/reviewer data, not tenant data; it reveals no tenant record. Disabled routes answer with the profile-disabled outcome, not with their existence or contract. |
| **Denial logging** | Denials are logged without protected identifiers or payloads: request id, route template, reason code only. |
| **Cross-tenant references** | A BFF session belongs to one principal; a handle or CSRF value from another session is a denial indistinguishable from an absent one. |

---

## Key Entities

- **Route inventory entry**: operation (route template, method, DTOs) generated from NestJS/OpenAPI, with three evidence facts: `schema_present`, `behavior_evidence_current`, `release_evidence_current` (each boolean plus artifact binding).
- **BFF session**: server-side record keyed by a hash of the opaque handle, with encrypted provider material, generation and expiry (`bff_sessions`, `bff_session_principals`, `bff_session_handle_history`, `bff_session_events`).
- **Session cookie**: `__Host-bp_session`, Secure, HttpOnly, host-only.
- **CSRF value**: session-bound, derived, sent in `x-bp-csrf`; keyed, with retained old keys during rotation.
- **Allowed origin**: the exact configured https origin of the deployment.
- **Credential mode**: `BFF_COOKIE`, `NATIVE_BEARER`, `NONE`; `AMBIGUOUS` is a rejection state, not a mode.

---

## API Requirements

No new business endpoint. The contract applies to every route and to the generated artifacts.

| Concern | Requirement |
|---------|-------------|
| Inventory source | `backend/openapi.json` via `pnpm --filter backend swagger:export`; the freshness gate `openapi-freshness` fails PRs that change controllers or DTOs without regenerating it. |
| Inventory report | A generated report (script or test output, not a public route) listing route, method, DTO names and the three evidence facts; consumed by reviewers and by the release lane. |
| Safe requests | Same-origin `GET`/`HEAD`: cookie required for protected routes; Origin not required; wrong Origin present is rejected; `Cache-Control: private, no-store` on authenticated responses. |
| Unsafe requests | `POST`/`PUT`/`PATCH`/`DELETE`: exact Origin, Fetch Metadata and `x-bp-csrf` required; DTO validation follows Feature 53 and happens after intake. |
| Rejections | `401` for absent or invalid credentials, `403` for failed Origin/Fetch Metadata/CSRF/ambiguity; typed codes (for example `AUTH.CREDENTIAL.AMBIGUOUS`, `AUTH.CSRF.INVALID`, `AUTH.ORIGIN.INVALID`) registered with LB-11 (names OPEN); no detail that distinguishes which of several signals failed beyond the code. |
| Pagination | Not applicable to intake; the inventory report is paginated at most 100 entries per page when exposed through a tool. |
| Idempotency | Intake runs before the idempotency reservation (Feature 56); a rejected request reserves nothing. |
| Rate limits | Failed intake attempts count toward per-origin and per-session abuse budgets without locking out a victim identifier or a shared NAT (Feature 55). |
| Authorization predicate | Capability plus tenant and school/resource predicate after intake. |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI) only; native screens are unaffected in the portal-only profile.

- **No credential in the page**: no token in JavaScript-readable storage; sign-in and sign-out are driven by BFF endpoints; the app never reads the cookie.
- **Session-expired / denied states**: a 401 shows "Your session has ended. Sign in again." with focus moved to the dialog title; a 403 for CSRF/Origin shows a generic "This request could not be verified. Reload and try again." without naming the failing signal.
- **States**: loading, empty, error, offline (explicit offline message; nothing is saved locally and the generic offline mutation queue is disabled, FIRST_SCHOOL_PORTAL_V1 section 6), denied (route disabled by the profile) are distinct.
- **Reviewer inventory view** is a report, not a product screen; if surfaced for the operator it is a MUI table with keyboard navigation, sortable columns and status chips with text labels (not color alone), WCAG 2.2 AA.
- **Flutter** (post-launch): Bearer token held in request-lifetime memory only; the auth screens in the D4 write set render typed intake failures by code.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No new table is required. The existing BFF session family is used unchanged:

| Table | Role |
|-------|------|
| `bff_sessions` (column contract owned by feature 42, BPA-WEB-NATIVE-CREDENTIALS; summarised here) | Keyed hash of the opaque handle, encrypted provider material, generation, expiry, status |
| `bff_session_principals` | Principal binding for a session |
| `bff_session_handle_history` | Rotated handle hashes to reject replay of a retired handle |
| `bff_session_events` | Append-only lifecycle events (contract owned by feature 42) |
| `bff_login_attempts` | Attempt accounting for abuse controls (contract owned by feature 42) |

Requirements: RLS enabled on all (backend-only, browser roles have no grants); plaintext handle never stored; migrations only through `supabase/migrations/YYYYMMDDHHMMSS_description.sql`; generated Supabase types are not hand-edited. The inventory report is generated, not stored. If route-evidence facts are persisted later, the table is a global control-plane class and needs a closed catalogue class and independent authorization review (CLAUDE.md rule 5).

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| CSRF / cross-site request forgery | Exact Origin, Fetch Metadata, session-bound `x-bp-csrf` on every unsafe cookie request |
| Confused deputy (cookie plus Bearer) | Reject ambiguity before credential selection |
| Origin/Host/Forwarded spoofing | Configured exact origin only; Host and forwarded headers never admit an origin |
| Token theft by script (XSS) | No provider token in the browser; HttpOnly host-only cookie; CSP |
| Session fixation / replay of a retired handle | Handle rotation with history; compare-and-swap lifecycle |
| Cross-site cookie sharing on `vercel.app` | `__Host-` prefix, no Domain, same-origin `/api` rewrite ahead of the SPA fallback |
| Inventory used as proof of readiness | Three separate evidence facts; completion needs the whole chain |
| Public-route metadata mistaken for release authority | Release admission denies product operations in deployed runtimes unless an exact decision admits them |

- **PII / secret classes**: session cookies, CSRF values and encrypted provider material are secret-bearing; they never reach logs, Sentry, URLs or caches. Opaque ids only in logs.
- **Audit events**: `auth.intake.denied` (reason code, route template, no values), `auth.credential.ambiguous`, `auth.csrf.denied`.
- **Offline**: online-only. The portal offline mutation queue and stale service worker must be disabled before activation because they replay headers with a provider Bearer token (FIRST_SCHOOL_PORTAL_V1 section 6, census LB-18); that removal is owned by the portal offline features and is recorded as a blocker here.

---

## Non-Functional Requirements

| Dimension | Requirement |
|-----------|-------------|
| Latency | Intake (cookie lookup, CSRF check, canonical principal) adds at most 20 ms p95 on a warm instance; Origin/Fetch Metadata/CSRF checks are in-memory. Provisional until LB-33 measurement. |
| Data budget | No additional payload: the CSRF value is a header; no extra round trip for the cookie. The inventory report is a build/CI artifact, not a runtime cost. |
| Scale | V1: 150 staff accounts, up to 1,500 learners; session table growth bounded by active sessions and the retained handle-history window; cleanup of expired sessions in bounded batches. |
| Availability, RPO, RTO | If the session store is unavailable, protected routes fail closed (no principal) while public health routes stay up; session records are covered by the backup and restore plan (LB-32), and a restore must not resurrect revoked sessions. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Failure messages are keys plus safe text; no locale assumption in intake. |
| Accessibility | Session-ended and denied states are announced and keyboard reachable (WCAG 2.2 AA). |
| Data retention | Session events and handle history follow the retention schedule in LB-08 (OPEN); secrets are deleted on revocation and expiry. |

---

## Observability & Operations

| Concern | Requirement |
|---------|-------------|
| Logs | Request id, route template, credential mode, outcome and reason code only; never cookies, tokens, CSRF values, Origin values from attackers beyond a bounded flag, or IPs (LB-26 drops the client IP). |
| Metrics | `auth_intake_denied_total` by reason code and route class; `ambiguous_credential_total`; session-store latency and error rate. Bounded cardinality, no user label. |
| Alerts | Page when CSRF/Origin/Fetch-Metadata denials exceed 5 percent of unsafe cookie requests over 10 minutes with at least 20 denials (probable misconfiguration, typically within an hour of a deploy); page on session-store error rate above 1 percent over 5 minutes; page on any credential-canary detection in logs, error reports or caches (zero tolerance). Thresholds are provisional until LB-33 staging measurement and OWNER-OPS-001 alert ownership confirm them. |
| SLO impact | Intake errors count against availability of protected routes; target set from staging measurement (LB-33). |
| Audit | See Security. |
| Runbook | "Mass 403 after deploy": check configured origin value, rewrite order, cookie attributes and key rotation overlap; rollback is a revert of the config change. "Suspected token exposure": revoke sessions, rotate keys with the overlap procedure. |
| Support tooling | Operator can revoke sessions for a tenant; no tool reads a cookie or token value. |
| Verification evidence | Mutation proofs per control, HTTP-level tests that compose the real guard chain, canary sweep logs, and the canonical backend verification receipt bound to the exact tree. |

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss | Client error | Explicit offline state; nothing saved locally | Retry is a fresh intake | Retry online |
| Provider (Supabase Auth) outage | Provider validation fails | Protected routes fail closed with "service unavailable", not a partial session | No effect ran | Retry after recovery |
| Session store unavailable | Store error | Fail closed, no principal | No effect ran | Restore store; sessions re-verified |
| Duplicate request | Same CSRF and handle | Normal processing; idempotency (Feature 56) governs effects | Per Feature 56 | None |
| Concurrent refresh | Compare-and-swap loses | One refresh wins; the other re-reads | Handle history rejects the retired handle | Client reloads |
| Lost response on login/logout | Timeout | Session state re-read on next request | Terminal states cannot be resurrected | Sign in again |
| Revoked access mid-flow | Per-request revalidation | Next request denied | Effect-time recheck (Feature 56) | Re-authenticate if permitted |
| Origin configuration drift | Mass Origin denials | Generic 403 | None | Fix configuration; runbook |
| Key rotation mishap | CSRF derivation failures | 403 on unsafe requests | None | Restore overlap with retained old key |
| Swagger/controller mismatch | Inventory test | CI failure, not a user effect | None | Regenerate or fix route |

---

## Rollout, Migration & Feature Flags

| Topic | Requirement |
|-------|-------------|
| Release-profile gating | Control prerequisites (`BP-BLUEPRINT-0380-001`, `-0381-BFF-001`, `-0383-001`) referenced by every list-A row; the BFF session switch (D3-SESSION) is a profile precondition. Not enabled by landing this feature; FIRST_SCHOOL_PORTAL_V1 stays DRAFT. |
| Migration order | (1) ship the BFF endpoints and intake guard behind the existing release-admission boundary; (2) move portal login/refresh/logout to the BFF; (3) disable and purge the browser Supabase session, the generic offline queue and the stale service worker; (4) remove the Bearer fallback for browsers. Each step is expand-first and reversible until step 3. |
| Data import | None; existing browser sessions are invalidated at cutover and users sign in again. |
| Flags and kill switch | No flag may re-enable the browser token path in production. The kill switch is release admission (deny all product operations) and session revocation for a tenant. |
| Order of landing | D2 nonactivating policy input, D3 intake and inventory primitives, D4 joined portal journey, D5 adverse-case acceptance with canary sweep. |
| Rollback | Revert the guard or configuration change; sessions created under the new scheme remain valid or are revoked by the operator; no data migration to undo. Rolling back to the browser token path is not permitted in production. |
| Cutover | Vercel routing places the `/api` rewrite ahead of the SPA fallback and preserves response cookies; verified in staging (LB-30) before production (LB-31). |

---

## Dependencies, Risks & Open Questions

**Upstream.** ADR-005, ADR-006, session-custody and auth-ceremony features, the generation lane (OpenAPI freshness), LB-16 (ceremonies), LB-18 (online-only portal), `GRAPH-SETUP`, `BLUEPRINT-SEMANTICS`.

**Downstream.** [Feature 53](feature-53-api-dto-errors.md), [Feature 56](feature-56-api-replay.md), [Feature 55](feature-55-api-provider-observability.md), and every module feature (they rely on a canonical principal).

**Owner decisions.** OWNER-IDENTITY-001 (MFA and ceremonies), LB-10 (release trust), LB-09 (catalogue), LB-12 (profile-driven discovery), LB-06 (independent subset review). None is owner-signed yet.

| # | Risk | Mitigation |
|---|------|------------|
| R-1 | The browser Supabase session survives into production | Release blocker (ADR-005 decision 9); acceptance includes the canary sweep and purge proof |
| R-2 | Inventory is read as readiness | Three-fact entry; completion requires Feature 55 chain |
| R-3 | Origin misconfiguration locks all staff out at cutover | Staging rehearsal (LB-30/LB-31), runbook, revert path |
| R-4 | Header normalisation differences between Vercel and local tests | HTTP-level tests with raw headers; staging smoke test |
| R-5 | Native Bearer path regresses while focusing on the portal | Preserved-native-intake test stays in the suite |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Final typed code names (LB-11). (2) **OPEN O-51-1:** SameSite policy value for the session cookie (ADR-005 "explicitly reviewed", owner: security owner, before D3-SESSION). Recommended default: keep `SameSite=Lax`, which is what `BFF_SESSION_STORAGE_SPEC.md` names as the implementation candidate and what `bff-http-policy.helper.ts` emits today, with Origin + Fetch Metadata + `x-bp-csrf` still mandatory on every unsafe request (SameSite is defence in depth, never the CSRF control); a D3 unit case asserts the exact issued and cleared `Set-Cookie` attributes (`__Host-` prefix, `Path=/`, `Secure`, `HttpOnly`, `SameSite=Lax`, no `Domain`) so a silent change fails. (3) Whether the inventory report is a tool output or an operator-visible page (OWNER-OPS-001). (4) PATH-GAP for portal and Flutter test files (graph catalogue reconciliation).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-11** (DECIDED). Error/identifier registry freeze and final typed code names (25 Q1, 41 c, 51 Q1, 54 Q2, 55 Q3, 56 Q2, 94 Q2). **Decided value:** Freeze the LB-11 registry skeleton at TRUST-R1 (2026-10-30) for list A operations: one registry in backend/src/common/errors/error-codes.ts, DOMAIN.CATEGORY.SPECIFIC names, statuses only from ERROR_STATUS_MAP, VALIDATION.FIELD_REQUIRED and VALIDATION.FIELD_INVALID reused, each entry with retryability and a reconcile instruction. Every SCREAMING_SNAKE or two-part code in a feature spec is a working label that feature 53 registers in that form when the operation is admitted; WORKFLOW.* codes (94) join the same registry, not a second one. Envelope field names follow API_DESIGN_SPEC identifiers (catalogue_operation_id, intent_id, request_id, idempotency_key, effect_id). Generated TypeScript and Dart projections are the only client source.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-IDENTITY-001-SAMESITE** (DECIDED). SameSite policy for the __Host-bp_session cookie (O-51-1, 42 Q a; ADR-005 requires an explicitly reviewed value). **Decided value:** SameSite=Lax. Issued cookie exactly: __Host-bp_session=<handle>; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=<n>; Expires=<date>, with no Domain attribute; the clearing cookie mirrors it with Max-Age=0. SameSite is defence in depth only: Origin allowlist, Fetch Metadata and x-bp-csrf stay mandatory on every unsafe request, and cookie-plus-Bearer requests are denied. A D3 unit case asserts the exact issued and cleared Set-Cookie strings so any silent change fails. Strict is rejected because the emailed recovery, setup and invitation links are top-level cross-site return navigations that must carry an existing session where one exists; None is rejected outright.
- **O-51-3** (DECIDED). Is the route inventory report a tool output or an operator-visible page? **Decided value:** A tool output: a CI/release artifact with digest, listed in release evidence; no operator page.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

| Layer | What this feature requires |
|-------|----------------------------|
| Unit | `BffHttpPolicy` (origin, fetch mode, single-valued headers, CSRF derivation and rotation, cookie issue/clear), inventory fact separation, credential-mode classifier (`BFF_COOKIE`, `NATIVE_BEARER`, `NONE`, ambiguous). |
| Integration (real PostgreSQL) | HTTP-level composition of the real guard chain: intake before global guards; suspension, forced password change, mandatory MFA and subscription revocation enforced on the cookie principal; `bff_sessions` family behavior. |
| Contract (OpenAPI / generated clients) | `backend/openapi.json` fresh; inventory report generated from it matches the controller graph; Cookie/Bearer security schemes documented. |
| End-to-end (Playwright) | Portal sign-in then one safe read and one unsafe write through `/api`; a seeded canary token is absent from `localStorage`, `sessionStorage`, IndexedDB, Cache Storage, service-worker registrations, URLs and response bodies. Not anchorable in the graph today (PATH-GAP), so it is NOT left to a manual check: a new Playwright spec `apps/portal/e2e/bff-credential-canary.spec.ts` (new file, outside the anchors until the catalogue reconciliation declares the path) is authored in D4, run against the staging artifact (LB-30) and its run log retained as RELEASE-READY evidence; RELEASE-READY is not claimed without that log. |
| Device (Flutter integration) | Native Bearer intake unchanged. Not anchorable (PATH-GAP); native profile disabled. |
| Load / performance | Intake p95 under 20 ms warm (provisional until LB-33); session-store lookup indexed. |
| Security | CSRF/Origin/Fetch-Metadata mutation matrix, cookie plus Bearer, spoofed Host/Forwarded, header duplication, retired-handle replay, cross-session CSRF value. |
| Mutation proof | Remove each of Origin check, Fetch Metadata check, CSRF check, ambiguity rejection and inventory fact separation; each removal must fail an anchor; restore and watch pass. |

**Gates that must pass:** `pnpm --filter backend test` with coverage 99/99/99/81, `tsc --noEmit`, lint 0/0, god-file caps (backend services at most 200 lines, controllers at most 150), `openapi-freshness`, `bash scripts/ci-local-gates.sh`, semgrep ratchet, canonical battery (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`). Portal checks `pnpm --filter @brightpath/portal test` once portal test paths exist; remember the portal `typecheck` gate is known to check zero files (solution tsconfig), so use `tsc -b` evidence rather than citing that gate.

---

## DevSecOps & Supply Chain

| STRIDE | Threat and control |
|--------|--------------------|
| Spoofing | Opaque handle hashed server-side; Origin exact; Host/Forwarded never trusted. |
| Tampering | Session-bound CSRF; handle rotation with history; compare-and-swap lifecycle. |
| Repudiation | `bff_session_events` append-only; intake denials audited with reason codes. |
| Information disclosure | No provider token in the browser; `Cache-Control: private, no-store`; no credential in URLs/logs/Sentry. |
| Denial of service | Intake denials cheap and before expensive work; abuse budgets without victim lockout (Feature 55). |
| Elevation of privilege | One canonical principal; revalidation each request; ambiguity rejected; role cache not trusted. |

**OWASP mapping.** API Top 10: API2 Broken Authentication, API5 Broken Function Level Authorization, API8 Security Misconfiguration (CORS, cookie scope), API9 Improper Inventory Management (the inventory requirement). ASVS V3 (session management), V4 (access control), V13.

**SAST/DAST/semgrep.** Rules: no `Access-Control-Allow-Origin: *` with credentials; no use of `req.headers.host`/`x-forwarded-host` to build an allowed-origin decision; no `localStorage`/`sessionStorage` write of a token in `apps/portal`; browser Supabase client use for business data (existing invariant). Count never above `.semgrep-baseline`. DAST: CSRF and CORS probes in staging (LB-34).

**Secrets.** Session-encryption and CSRF keys live only in Vercel's secret store, versioned with overlap rotation; never logged. **Dependencies.** No new dependency expected; any cookie/crypto library change needs licence and CVE review. **SBOM / signed release.** Inventory report is bound to the artifact digest; ADR-007 signed decision is the admission authority (proposed). **Least privilege.** Browser roles have no grants on `bff_*` tables; service_role access only in the backend session store.

---

## Code Quality & Consistency

- **Layering.** `bff-request-intake.guard` -> `bff-session-authenticator` -> `bff-http-policy.helper` / `bff-session-crypto.helper` -> `bff-session.store`; controllers stay thin; inventory report is a script/test, not a controller.
- **Error envelope.** Typed intake codes via `DomainException`; the generic `ForbiddenException('Web session request refused')` is replaced by registered codes when LB-11 exists, without changing the HTTP status.
- **Reuse.** Existing: `auth/bff-*` helpers, `auth/guard-precedence.spec.ts`, `common/guards/release-admission.guard.ts`, `common/controller-contract-invariants.spec.ts`, `scripts/check-openapi-freshness.mjs`, `scripts/check-openapi-response-schemas.mjs`.
- **Naming.** `bff-` prefix for web-session helpers, `passkey-` for passkey ones; specs beside units.
- **File-size caps.** Services at most 200 lines, controllers at most 150; the `auth` module is large, so new logic goes to new helpers.
- **Generated code.** OpenAPI and client projections only via pinned scripts.
- **Consistency with siblings.** Mirrors error style of [Feature 53](feature-53-api-dto-errors.md) and replay/identifier vocabulary of [Feature 56](feature-56-api-replay.md).

---

## UX Content, Design System & Accessibility

- **Components.** Portal (MUI v7): `Dialog` for "Your session has ended", `Alert` for denied/unverified requests; native: Material 3 dialog; no custom auth widgets in the portal beyond MUI.
- **Information architecture.** Session-ended and denied states always route to a single sign-in route; deep links to disabled modules show a "not available" page, not a broken screen (profile-driven discovery, LB-12).
- **Copy.** "Your session has ended. Sign in again." / "This request could not be verified. Reload the page and try again." Never name which signal failed; never show tokens or ids.
- **Localisation and RTL.** Keyed copy, English only in V1.
- **Responsive and low bandwidth.** No extra round trip for CSRF (value delivered with the session); sign-in screen is lightweight for 3G.
- **WCAG 2.2 AA checks.** Dialog focus trap and return focus, `role="alertdialog"` where appropriate, keyboard-only sign-in, contrast at least 4.5:1, targets at least 24 CSS px / 48dp. Tested with axe and manual screen-reader pass; automated UI anchors wait on PATH-GAP.

---

## Compliance & Data Governance

| Topic | Position |
|-------|----------|
| Data classes and minimisation | Session records are a secret-bearing class (opaque handle hash, encrypted provider credentials) under ADR-005; no personal data beyond opaque ids is added by the inventory. |
| Lawful basis and consent | Authentication is necessary to provide the service; cookie is strictly necessary (no consent banner for it); counsel to confirm in LB-08. |
| Retention and deletion | Sessions deleted on revoke/expiry; `bff_session_events` retention per LB-08 (OPEN); backups must not resurrect revoked sessions (LB-32). |
| Subject access / export | Session metadata is excluded from rights exports except what counsel requires (OPEN). |
| Cross-border transfer | Supabase Auth region and Vercel region per LB-28/LB-08; no new transfer. |
| Processor obligations | Supabase and Vercel as processors; key custody in Vercel secret store. |
| Audit trail | Intake denials and lifecycle events, append-only, redacted. |
| Links | LB-08, LB-26, LB-28, LB-32, OWNER-IDENTITY-001. |

---

## Documentation & Support

- **API documentation.** Swagger security schemes for cookie and Bearer, CSRF header, safe/unsafe request rules, typed intake codes; `docs/architecture/specs/SECURITY_SPEC.md` and `ROUTE_CLASSIFICATION.md` updated if routes move.
- **Guides.** "How the portal talks to the API" developer note (BFF, CSRF, never call Supabase from the browser); inventory report how-to for reviewers.
- **Runbooks.** "Mass 403 after deploy", "Suspected token exposure", key-rotation overlap procedure.
- **Release notes.** Note that all staff sign in again at cutover.
- **Training and support.** Support script for "I keep being signed out" and "request could not be verified".

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature: 14 introduction (`BP-CAND-0380`, span `BP-SPAN-0598`, line 3016), 14.1 (`BP-CAND-0381`, span `BP-SPAN-0600`, line 3027, plus the ambiguity sentence `BP-CAND-0383`, span `BP-SPAN-0604`, line 3048) and 14.2 (release envelope, ADR-007 not accepted). All three candidates are `ACCEPTED`; the requirements are `APPROVED_REQUIREMENT` under `FULL_SCOPE_PROPOSAL_UNAPPROVED` with all twelve profile cells `PENDING`. The requirement `BP-BLUEPRINT-0381-BFF-001` is the reconciled form of candidate 0381 (BFF wording replaced the earlier token wording; see Resolution 2).

| # | Blueprint statement | Counter-evidence or conflicting source | Resolution |
|---|---------------------|----------------------------------------|------------|
| 1 | "The NestJS DTO/controller model and generated `backend/openapi.json` are the machine-readable inventory ... do not by themselves prove handler behavior, product approval, release admission or live deployment" | None; consistent with INV-AUTHZ-028 and ADR-007 | RESOLVED by FR-001..FR-003 |
| 2 | Earlier Blueprint/architecture wording that portal calls use `@brightpath/shared/api` with provider tokens | CLAUDE.md rule 3 and ADR-005 now require the opaque BFF cookie; the current portal-persisted Supabase browser session is a documented non-conformance | RESOLVED in favor of ADR-005 (the requirement id carries the `-BFF-` form); the live non-conformance is an OPEN release blocker, decision D3-SESSION / LB-16 |
| 3 | "reject ambiguous ... cookie/CORS/trusted origins bound to exact deployment configuration" | `bff-http-policy.helper.spec.ts` already proves exact-origin binding, forwarded-header non-use and ambiguity rejection for the ordinary policy; ceremonies (login/OAuth) have a separate policy | RESOLVED for ordinary requests; ceremony policy is Out of Scope |
| 4 | Blueprint 14.1 allows Flutter to call NestJS with a short-lived Bearer token held in request-lifetime memory | Native profile is disabled until threat model/ADR approve the at-rest representation (CLAUDE.md rule 3) | OPEN, decision: native ADR (BPA native session custody); native intake is only preserved, not released |
| 5 | Safe reads: "safe reads follow its safe-method transport policy without inventing a mandatory browser Origin" | `bff-http-policy.helper.spec.ts` "rejects wrong Origin on reads too" | RESOLVED: a wrong Origin that is present is rejected (neighbouring existing case, also exercised by the D4 and D5 mutation cases); an absent Origin on a same-origin safe read is permitted (D3 anchor, existing case "admits same-origin GET without Origin or CSRF"); the unsafe-write denials are anchored at D4 and D5 |
| 6 | Inventory "completion" requires requirement, AC, decision, implementation, independent evidence, production signal and recovery (14.11) | Controller 200 responses are not completion | RESOLVED by FR-002; the chain itself is Feature 55 |
| 7 | PATH-GAP: D4 lists seven Flutter auth screens but declares no Dart test file | Graph grammar needs a declared path | OPEN, owner: graph catalogue reconciliation; native rendering is verified manually and is outside the portal-only profile |

No contradiction with owner decisions of 2026-10-07 or FIRST_SCHOOL_PORTAL_V1 (portal-only, ADR-005 BFF session, browser Supabase session a release blocker). Neighbouring existing cases: `bff-http-policy.helper.spec.ts` (origin, fetch mode, forwarded headers, single-valued headers, cookie issue/clear), `bff-request-intake.http.spec.ts` (composition before global guards, MFA, suspension, subscription revocation, native Bearer preserved), `guard-precedence.spec.ts`, `controller-contract-invariants.spec.ts`.

---

## Acceptance Criteria (Gherkin)

### US-51.1 — The route inventory never overstates what is true

#### Scenario: Swagger-declared route with a violating handler (BP-BLUEPRINT-0380-AC-001; requirement BP-BLUEPRINT-0380-001)
*   **Given** the generated OpenAPI document lists a route
*   **And** its handler violates the declared contract
*   **When** I generate the HTTP inventory
*   **Then** the inventory reports the route as schema-present
*   **And** behavior evidence is not current for it
*   **And** release-completion evidence is not current for it
*   **And** no field of the entry implies the route works or is released

### US-51.2 — Portal business traffic uses the BFF only

#### Scenario: Safe read and unsafe write succeed only through their ADR-005 contracts (BP-BLUEPRINT-0381-BFF-AC-001; requirement BP-BLUEPRINT-0381-BFF-001)
*   **Given** I am signed in through the BFF with the opaque host-only cookie
*   **And** a permitted safe read and a permitted unsafe write exist
*   **When** I perform the safe read and the unsafe write with correct signals
*   **And** I mutate the unsafe request Origin, Fetch Metadata or CSRF one at a time
*   **And** I send both the cookie and a Bearer credential
*   **And** I send a same-origin safe read without a browser Origin
*   **Then** the read and write succeed under their respective contracts
*   **And** each mutated unsafe request is denied before any effect
*   **And** the ambiguous cookie-plus-Bearer request is rejected
*   **And** the same-origin safe read without Origin remains permitted
*   **And** a credential-canary inspection of browser state and routes finds no provider token

### US-51.3 — Ambiguous credentials fail closed

#### Scenario: Cookie plus Bearer, spoofed Origin or Forwarded headers and missing CSRF (BP-BLUEPRINT-0383-AC-001; requirement BP-BLUEPRINT-0383-001)
*   **Given** an effectful BFF route and a valid session
*   **When** I present Cookie and Bearer together
*   **And** I spoof Origin and Forwarded headers
*   **And** I omit the CSRF value
*   **Then** each request is rejected before any credential is selected
*   **And** no principal is derived and no mutation occurs
*   **And** the configured exact origin is never replaced by a header-inferred one

---

## Test Coverage Map

One row per ac_map entry of every graph task. Anchors are the graph grammar; the same list is in `features/anchors/BPB-API-AUTHORITY.json`. D1 is a specification task and uses only `SPEC-CASE requirement-trace`. D2 and D5 use the new files `backend/src/common/graph-api-authority-policy-helper.spec.ts` and `backend/src/common/graph-api-authority-acceptance.spec.ts`; D3 and D4 use files declared in their write paths. Portal and Flutter UI files in the D4 write paths declare no test file, so no UI-level anchor can be assigned (see Out of Scope and Blueprint Reconciliation, item PATH-GAP).

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Swagger-declared route with a violating handler | D1 | `BP-BLUEPRINT-0380-001` | `BP-BLUEPRINT-0380-AC-001` | `SPEC-CASE requirement-trace` |
| Safe read and unsafe write succeed only through their ADR-005 contracts | D1 | `BP-BLUEPRINT-0381-BFF-001` | `BP-BLUEPRINT-0381-BFF-AC-001` | `SPEC-CASE requirement-trace` |
| Cookie plus Bearer, spoofed Origin or Forwarded headers and missing CSRF | D1 | `BP-BLUEPRINT-0383-001` | `BP-BLUEPRINT-0383-AC-001` | `SPEC-CASE requirement-trace` |
| Swagger-declared route with a violating handler | D2 | `BP-BLUEPRINT-0380-001` | `BP-BLUEPRINT-0380-AC-001` | `JEST-CASE backend/src/common/graph-api-authority-policy-helper.spec.ts::BPB-API-AUTHORITY policy input BP-BLUEPRINT-0380-AC-001 keeps schema presence, behavior evidence and release-completion evidence as three separate facts` |
| Safe read and unsafe write succeed only through their ADR-005 contracts | D2 | `BP-BLUEPRINT-0381-BFF-001` | `BP-BLUEPRINT-0381-BFF-AC-001` | `JEST-CASE backend/src/common/graph-api-authority-policy-helper.spec.ts::BPB-API-AUTHORITY policy input BP-BLUEPRINT-0381-BFF-AC-001 requires an exact origin, fetch metadata and CSRF policy for unsafe cookie requests and a safe-read policy without a mandatory Origin` |
| Cookie plus Bearer, spoofed Origin or Forwarded headers and missing CSRF | D2 | `BP-BLUEPRINT-0383-001` | `BP-BLUEPRINT-0383-AC-001` | `JEST-CASE backend/src/common/graph-api-authority-policy-helper.spec.ts::BPB-API-AUTHORITY policy input BP-BLUEPRINT-0383-AC-001 rejects ambiguous credential modes and header-inferred origins in the intake policy` |
| Swagger-declared route with a violating handler | D3 | `BP-BLUEPRINT-0380-001` | `BP-BLUEPRINT-0380-AC-001` | `JEST-CASE backend/src/common/controller-contract-invariants.spec.ts::BPB-API-AUTHORITY primitive BP-BLUEPRINT-0380-AC-001 reports a swagger-declared route with a violating handler without making behavior or release evidence current` |
| Safe read and unsafe write succeed only through their ADR-005 contracts | D3 | `BP-BLUEPRINT-0381-BFF-001` | `BP-BLUEPRINT-0381-BFF-AC-001` | `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::ADR-005 ordinary BFF HTTP policy admits same-origin GET without Origin or CSRF` |
| Cookie plus Bearer, spoofed Origin or Forwarded headers and missing CSRF | D3 | `BP-BLUEPRINT-0383-001` | `BP-BLUEPRINT-0383-AC-001` | `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::ADR-005 ordinary BFF HTTP policy does not use Host or forwarded headers to admit an unconfigured origin` |
| Swagger-declared route with a violating handler | D4 | `BP-BLUEPRINT-0380-001` | `BP-BLUEPRINT-0380-AC-001` | `JEST-CASE backend/src/common/guards/release-admission.guard.spec.ts::BPB-API-AUTHORITY journey BP-BLUEPRINT-0380-AC-001 a route present in the inventory but not admitted stays denied and is never reported as available` |
| Safe read and unsafe write succeed only through their ADR-005 contracts | D4 | `BP-BLUEPRINT-0381-BFF-001` | `BP-BLUEPRINT-0381-BFF-AC-001` | `JEST-CASE backend/src/auth/bff-request-intake.http.spec.ts::BFF request intake composed before global policy guards over HTTP admits a valid mutation through controller authentication` |
| Cookie plus Bearer, spoofed Origin or Forwarded headers and missing CSRF | D4 | `BP-BLUEPRINT-0383-001` | `BP-BLUEPRINT-0383-AC-001` | `JEST-CASE backend/src/auth/bff-request-intake.http.spec.ts::BPB-API-AUTHORITY journey BP-BLUEPRINT-0383-AC-001 rejects cookie plus bearer, spoofed origin and forwarded headers and a missing CSRF value before credential selection and mutation` |
| Swagger-declared route with a violating handler | D5 | `BP-BLUEPRINT-0380-001` | `BP-BLUEPRINT-0380-AC-001` | `JEST-CASE backend/src/common/graph-api-authority-acceptance.spec.ts::BPB-API-AUTHORITY acceptance BP-BLUEPRINT-0380-AC-001 an inventory entry cannot become behavior-complete or release-complete from schema presence alone` |
| Safe read and unsafe write succeed only through their ADR-005 contracts | D5 | `BP-BLUEPRINT-0381-BFF-001` | `BP-BLUEPRINT-0381-BFF-AC-001` | `JEST-CASE backend/src/common/graph-api-authority-acceptance.spec.ts::BPB-API-AUTHORITY acceptance BP-BLUEPRINT-0381-BFF-AC-001 mutated Origin, Fetch Metadata and CSRF deny unsafe writes before effect and canaries are absent from browser state` |
| Cookie plus Bearer, spoofed Origin or Forwarded headers and missing CSRF | D5 | `BP-BLUEPRINT-0383-001` | `BP-BLUEPRINT-0383-AC-001` | `JEST-CASE backend/src/common/graph-api-authority-acceptance.spec.ts::BPB-API-AUTHORITY acceptance BP-BLUEPRINT-0383-AC-001 cookie plus bearer, spoofed headers and omitted CSRF are rejected before any principal or mutation` |

**Existing cases reused (verified present in the live repository when this spec was written):**

- D3: `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::ADR-005 ordinary BFF HTTP policy admits same-origin GET without Origin or CSRF`
- D3: `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::ADR-005 ordinary BFF HTTP policy does not use Host or forwarded headers to admit an unconfigured origin`
- D4: `JEST-CASE backend/src/auth/bff-request-intake.http.spec.ts::BFF request intake composed before global policy guards over HTTP admits a valid mutation through controller authentication`

All other anchors are new cases to be written; the existing neighbours that cover part of the behavior are cited in the Blueprint Reconciliation section.

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 51 from @features/feature-51-api-authority.md on branch `feature/51-api-authority`.

Work layer by layer in graph order: D2 policy-input boundary (nonactivating), D3 server primitives, D4 joined journey, D5 acceptance. Do not start a phase before its predecessor evidence exists.
Map every Gherkin scenario to its anchors in the Test Coverage Map and in features/anchors/BPB-API-AUTHORITY.json; every anchor must exist and pass in its canonical check. Reuse the existing cases listed there.
Respect CLAUDE.md: tenant plus school/resource predicates inside the query, DTO validation, OpenAPI regeneration, MUI on web, Flutter native, no direct Supabase calls from clients, no new feature activation without a signed release profile.

Do not implement behavior not in this spec. Anything marked OPEN stays denied or disabled until its decision id is answered.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-API-AUTHORITY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] every FR (FR-001 to FR-010) is satisfied and every Success Criterion (SC-001 to SC-006) is met, with retained evidence
- [ ] mutation proof (revert, watch fail, restore, watch pass) is retained for each control named in the Success Criteria
- [ ] every OPEN item has a recorded decision id or stays denied/disabled; nothing here is claimed ENABLED or released
- [ ] credential-canary sweep over browser storage, caches, URLs, logs and response bodies is clean, and the browser Supabase session, generic offline queue and stale service worker are shown removed before any activation

---

## Out of Scope

- Session lifecycle: creation, refresh, rotation, revocation, idle/absolute expiry and MFA elevation — session-custody and auth-ceremony features (`BPA-SESSION-CUSTODY`, `BPA-AUTH-CEREMONIES`).
- Login, OAuth and recovery ceremony HTTP policy — auth-ceremony features.
- Native Flutter credential custody and the at-rest provider-session representation — `BPA-NATIVE-SESSION-CUSTODY` and `BPA-WEB-NATIVE-CREDENTIALS`.
- DTO validation and typed failures — [Feature 53](feature-53-api-dto-errors.md).
- Idempotency and replay — [Feature 56](feature-56-api-replay.md).
- Abuse budgets, provider callbacks and the outcome-to-recovery evidence chain — [Feature 55](feature-55-api-provider-observability.md).
- Disabling the portal offline queue and the stale service worker — portal offline features (census LB-18).
- Operation catalogue, signed release decisions and ADR-007 acceptance.
- Portal and Flutter test files (PATH-GAP) and any activation or release claim.
- Session lifecycle detail in [Feature 34 — Session Custody](feature-34-session-custody.md) and native credential custody in [Feature 26](feature-26-native-session-custody.md); client contract and release artifacts in [Feature 35 — Surface Contracts](feature-35-surface-contracts.md).

---

## Release Status

| Row / control | Status |
|---------------|--------|
| `BP-BLUEPRINT-0380-001`, `BP-BLUEPRINT-0381-BFF-001`, `BP-BLUEPRINT-0383-001` (control prerequisites) | Referenced by every list-A row of FIRST_SCHOOL_PORTAL_V1; not enabled rows. All twelve profile cells `PENDING`; wait on LB-06 and owner approval. |
| BFF session switch (D3-SESSION) and ceremonies (LB-16) | Profile precondition; waiting on the session features and owner receipts. |
| Browser Supabase session removal, offline queue and service-worker removal (LB-18) | Release blockers recorded; owned elsewhere. |
| Native Bearer intake | Preserved by tests; native release is post-launch and its profile stays disabled. |
| ADR-007 signed release authority | Proposed, not accepted; no `ENABLED` claim is possible before it. |

**Activation blockers from the register (generated).** 3 of the 3 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only when all three parts below hold on the exact artifact; this document alone produces none of them.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Requirement text is `BP-BLUEPRINT-0380-001`, `BP-BLUEPRINT-0381-BFF-001` (the reconciled BFF form) and `BP-BLUEPRINT-0383-001`; BLUEPRINT.md 14 introduction, 14.1 and 14.2 spans are quoted; ADR-005 decisions 1, 2, 5, 6, 7 are the normative transport source.
- It agrees with CLAUDE.md rule 3, FIRST_SCHOOL_PORTAL_V1 section 4 (portal only, ADR-005 BFF session, browser Supabase session a release blocker) and the owner direction D3.6; it claims the target, not shipment.
- The starting point was checked against code and tests: `bff-http-policy.helper`, `bff-request-intake.guard`, `bff-session-authenticator`, `bff-request-intake.http.spec.ts` and the `bff_*` tables exist.

Evidence that would prove it wrong (falsifiers):

- A Swagger-declared route that the inventory reports as behavior-complete falsifies FR-002.
- Any unsafe cookie request that succeeds with a mutated Origin, Fetch Metadata or CSRF value, or any cookie-plus-Bearer request that derives a principal, falsifies FR-005 to FR-008.
- A provider token found in browser storage, caches, URLs or logs falsifies FR-004 and FR-007.
- A wildcard-with-credentials CORS response or a header-inferred origin falsifies FR-009.

### 2. Implementation conformance

Chain per requirement (requirement, acceptance criterion, decision, implementation boundary, independent evidence, production signal, recovery control). Signal, recovery and verification wording is taken from the graph plan for `PRODUCT-D1-BPB-API-AUTHORITY`:

- **Production signal (plan):** operation_admission_denied and credential_mode_rejected counts with operation ID and safe reason only
- **Recovery control (plan):** Disable the affected operation; retain attempted artifact/profile identity; repair trust/configuration and replay current admission before restoring traffic.
- **Verification recipe (plan):** Inventory every route and deny an unpublished, ambiguous-credential, wrong-origin or disabled operation before handler/effect while permitted bootstrap health/identity remains bounded.

| Requirement | Acceptance criteria | Decision | Implementation boundary | Independent evidence |
|-------------|---------------------|----------|-------------------------|----------------------|
| `BP-BLUEPRINT-0380-001` | `BP-BLUEPRINT-0380-AC-001` | `DECISION::BP-BLUEPRINT-0380-001` | `backend/src/auth/**` and `backend/src/common/**`; `apps/flutter/lib/features/auth/screens/**` (typed intake failures) | `backend/src/common/graph-api-authority-acceptance.spec.ts`; D2 `backend/src/common/graph-api-authority-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0381-BFF-001` | `BP-BLUEPRINT-0381-BFF-AC-001` | `DECISION::BP-BLUEPRINT-0381-BFF-001` | `backend/src/auth/**` and `backend/src/common/**`; `apps/flutter/lib/features/auth/screens/**` (typed intake failures) | `backend/src/common/graph-api-authority-acceptance.spec.ts`; D2 `backend/src/common/graph-api-authority-policy-helper.spec.ts`; D3/D4 cases above |
| `BP-BLUEPRINT-0383-001` | `BP-BLUEPRINT-0383-AC-001` | `DECISION::BP-BLUEPRINT-0383-001` | `backend/src/auth/**` and `backend/src/common/**`; `apps/flutter/lib/features/auth/screens/**` (typed intake failures) | `backend/src/common/graph-api-authority-acceptance.spec.ts`; D2 `backend/src/common/graph-api-authority-policy-helper.spec.ts`; D3/D4 cases above |

**Detect, contain, reverse.**

- **Detect.** `auth_intake_denied_total` by reason code, `ambiguous_credential_total`, session-store latency and errors, canary scan of logs; inventory test in CI; OpenAPI freshness gate.
- **Contain.** Release admission denies product operations; session revocation per tenant; the browser token path may not be re-enabled in production.
- **Reverse.** Revert the guard or configuration change; sessions created under the new scheme stay valid or are revoked by the operator; key rotation uses the overlap procedure.

### 3. Completion path

| State | What makes it true for this feature |
|-------|-------------------------------------|
| IMPLEMENTED | Every D2 to D5 anchor in `features/anchors/BPB-API-AUTHORITY.json` is written and the code has landed through short-lived `feature/51-*` branches into `dev` by pull request; D2 first, then D3, D4 and D5, each from current `dev`. |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: backend battery run then check (Docker daemon verified first), coverage gate 99/99/99/81, `tsc --noEmit`, lint, OpenAPI freshness, the semgrep ratchet, and the retained revert-fail-restore-pass mutation log for each guard named in the Success Criteria. |
| CODE-CONVERGED | The frozen zero anchor plus two qualifying fresh-process exact repeats against the unchanged, content-addressed anchor are valid (MASTERPIECE_WORKFLOW); the sweep counter proves this state only. |
| RELEASE-READY | Exact artifact deployed to staging with the `/api` rewrite ahead of the SPA fallback and cookies preserved (LB-30), BFF session switch (D3-SESSION) done, browser Supabase session, offline queue and stale service worker removed (LB-18), canary sweep clean, cutover rehearsed (LB-31), ADR-007 accepted. |
| PRODUCTION-COMPLETE | Reached with the list-A rows once they are actually enabled (today proposed ENABLED in a draft, unapproved profile): production artifact deployed, intake denial rates and session-store health normal through the observation window, no canary detections, staff sign-in succeeded at cutover, and follow-ups are owned. |

**Owned follow-ups and FIXED-NOT-LIVE.** Nothing here may be called FIXED-NOT-LIVE without a named owner action:

- BFF session switch D3-SESSION and ceremonies (LB-16): session features, owner receipts PROFILE-R1/R2.
- SameSite policy value for the session cookie: security owner (ADR-005 "explicitly reviewed").
- Browser session, offline queue and service-worker removal (LB-18): portal offline features; FIXED-NOT-LIVE until done.
- Vercel routing and domain (LB-28, LB-29) and staging (LB-30): owner actions with dates in the owner-decisions record.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
