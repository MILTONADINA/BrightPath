# Feature: Principal Authority and Threat Model per Journey

**Feature ID:** 82
**BrightPath feature:** BPB-SECURITY-PRINCIPAL-THREAT
**Branch pattern:** `feature/82-security-principal-threat`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Make security a per-journey lifecycle contract: every enabled journey inventories its assets, actors, subjects and threats before it is admitted, every trust boundary denies on its own, and authority is always the current principal, tenant, school, resource, purpose and entitlement evaluated by NestJS, never a role rank, cached claim, local biometric, valid TLS or signed URL, and never a wildcard for public, provider or support access.
**Graph tasks:** PRODUCT-D1-BPB-SECURITY-PRINCIPAL-THREAT (spec) · PRODUCT-D2..D5-BPB-SECURITY-PRINCIPAL-THREAT (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): Feature 81 (device-risk rule and release-blocking verdict) and feature 83 (telemetry field inventory) are consumed; the credential ceremonies and session custody are owned by the auth lanes named in the graph prerequisites below. Graph prerequisites (other feature lanes): `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`.
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0416-001` to `0421-001`, `BP-NATIVE-LOCAL-AUTH-001`, `BP-NATIVE-SECURITY-AC-001`; BLUEPRINT.md sections 15, 15.1, 15.2, 15.3; SECURITY_SPEC sections 1.3, 1.6, 2.1 to 2.6; ADR-005 (web session BFF), ADR-006 (school authorization scope), ADR-007 (release authority); INV-AUTHZ-001, INV-AUTHZ-011, INV-AUTHZ-016, INV-AUTHZ-017, INV-AUTHZ-022, INV-AUTHZ-028, INV-SEC-004, INV-SEC-011, INV-SEC-012; owner decisions OWNER-IDENTITY-001, LB-06-K11, LB-10 (trust) of 2026-10-07; release profile FIRST_SCHOOL_PORTAL_V1 sections 3 and 4

---

## User Stories

### US-82.1: Security is a per-journey lifecycle contract, not a document status
**As a** release steward admitting a journey  
**I want to** each enabled journey to carry its own asset, actor, subject and threat inventory and specification review before implementation is admitted  
**So that** an approved security heading or checklist never confers capability or release readiness

**Priority:** P1  
**Independent test:** Mark a security draft heading approved with no journey evidence, and add a journey handling health data on a shared device with no inventory; admission refuses both and names the absent custody and disclosure threats  
**Acceptance scenarios:** see ### US-82.1 under Acceptance Criteria

### US-82.2: Every trust boundary denies on its own
**As a** security reviewer  
**I want to** each boundary (client to NestJS, NestJS to database/storage/auth, NestJS to provider, build to artifact, operator to production, device to next principal) to enforce its own check  
**So that** valid TLS, a passing RLS policy or a valid signed URL never stands in for authorizing the current principal and resource

**Priority:** P1  
**Independent test:** Present a valid transport, a row policy that would pass and a valid signed URL while acting as the wrong current principal or resource; NestJS denies and the denial is audited without leaking the resource  
**Acceptance scenarios:** see ### US-82.2 under Acceptance Criteria

### US-82.3: A local biometric gesture is never server MFA or elevation
**As a** staff member with a fresh local unlock  
**I want to** sensitive backend operations to demand a current server-side elevation regardless of my device unlock  
**So that** unlocking a local cache with my fingerprint cannot be replayed as a server proof

**Priority:** P1  
**Independent test:** Perform a valid local biometric unlock with an expired server elevation and call an elevated operation; the backend denies with the typed re-authentication requirement  
**Acceptance scenarios:** see ### US-82.3 under Acceptance Criteria

### US-82.4: NestJS authorizes from live principal, tenant, school, resource, purpose and entitlement
**As a** school administrator revoking a grant  
**I want to** revocation of an exact leaf or resource grant to take effect on the next request even if a rank or navigation entry is still cached  
**So that** no cached admin rank, client route or client-supplied id keeps access alive

**Priority:** P1  
**Independent test:** Keep a cached admin rank, revoke the exact leaf grant, call the handler directly; it denies while the navigation entry may still be visible  
**Acceptance scenarios:** see ### US-82.4 under Acceptance Criteria

### US-82.5: Public, provider and support operations carry no wildcard authority
**As a** platform operator and provider integrator  
**I want to** provider callbacks to require their own authentication, correlation, idempotency and publication, and support elevation to be time-bound, reason-scoped, alerted and audited  
**So that** an expired support elevation or an unauthenticated callback cannot inherit a public or platform wildcard

**Priority:** P1  
**Independent test:** Expire a support elevation and call a provider callback without raw authentication; each fails its own distinct contract  
**Acceptance scenarios:** see ### US-82.5 under Acceptance Criteria

### US-82.6: Local presence, transport trust and distribution metadata manufacture no server authority
**As a** future native-app user  
**I want to** unavailable, cancelled, locked-out, changed-factor, rooted and wrong-channel states to fall to an accessible provider-backed alternative or an unavailable operation  
**So that** no local result, certificate, device signal or store metadata creates server authority, telemetry permission or availability

**Priority:** P3  
**Independent test:** Run the target-artifact matrix (certificate, biometric, root, channel, rollback, offline) against the server contract; every non-success state follows its named alternative and none manufactures authority; marked N/A for the portal-only profile with a receipt  
**Acceptance scenarios:** see ### US-82.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0416-001`; control prerequisite; full-scope proposal, outside the pilot subset): Security MUST be tracked as a lifecycle property of each approved requirement. A document status (draft heading, checklist tick, "approved" label) MUST NOT enable a capability, a route or release readiness; only retained journey-specific evidence and an accepted decision do (SECURITY_SPEC is a controlled draft whose profile choices are not release authority).
- **FR-002** (`BP-BLUEPRINT-0417-001`; control prerequisite; full-scope proposal, outside the pilot subset): Every enabled journey MUST have an inventory of identities (including minors), credentials and secrets, tenant/school relationships, academic/health/conduct/finance records, files, money and provider effects, audit evidence, artifacts and operator access, plus a threat list covering malicious or compromised users, cross-tenant IDOR, confused deputy, stolen or shared devices, hostile content, provider spoofing, replay or race, build compromise, insider or support abuse, denial of service, privacy inference and partial failure.
- **FR-003** (`BP-BLUEPRINT-0417-001`; control prerequisite; full-scope proposal, outside the pilot subset): Specification review MUST detect an absent inventory (for example a health-data journey on a shared device with no custody and disclosure threats) before implementation admission; admission of an operation without a capability owner MUST fail closed (INV-AUTHZ-011, INV-AUTHZ-028).
- **FR-004** (`BP-BLUEPRINT-0418-001`; control prerequisite; full-scope proposal, outside the pilot subset): Each of browser/Flutter to NestJS, NestJS to Supabase/Postgres/Storage/Auth, NestJS to each provider, build to immutable artifact, operator to production and device store to next principal MUST be an explicit boundary with its own check. TLS, an RLS policy, a signed URL or an authenticated user MUST NOT be treated as blanket trust.
- **FR-005** (`BP-BLUEPRINT-0418-001`; control prerequisite; full-scope proposal, outside the pilot subset): Portal and PWA production traffic MUST use the same-origin BFF with the opaque HttpOnly session cookie and CSRF contract (ADR-005); browser JavaScript MUST receive no provider token; a client MUST NOT call Supabase for business data, RPC, Edge Functions, Realtime or general Storage (CLAUDE.md rule 3).
- **FR-006** (`BP-BLUEPRINT-0419-001`; control prerequisite; full-scope proposal, outside the pilot subset): Issuer, audience, expiry, state/nonce/PKCE, redirect and linking, rotation and replay, identity-opaque recovery, session fixation, concurrent refresh, compromise and cross-device revocation MUST each be tested independently. A local biometric or device-credential gesture MUST NOT create server MFA or elevation unless an accepted cryptographic, server-bound contract proves it.
- **FR-007** (`BP-BLUEPRINT-0419-001`; control prerequisite; full-scope proposal, outside the pilot subset): Sensitive operations MUST require a fresh server-side re-authentication or elevation bound to the exact session (a stolen session A token MUST NOT inherit session B freshness); an expired elevation MUST deny with the typed re-authentication code even after a valid local unlock (INV-SEC-011).
- **FR-008** (`BP-BLUEPRINT-0420-001`; control prerequisite; full-scope proposal, outside the pilot subset): NestJS MUST authorize every operation from the current principal, tenant, leaf school and resource, the purpose-specific relationship or capability, the release profile, subscription/entitlement/quota and elevation state, evaluated per request from one immutable authorization snapshot (INV-AUTHZ-022). Role rank, browser route, cached claim, client-supplied id and navigation visibility MUST NOT be authority (INV-AUTHZ-001).
- **FR-009** (`BP-BLUEPRINT-0420-001`; control prerequisite; full-scope proposal, outside the pilot subset): Revoking an exact leaf or resource grant MUST deny the next request regardless of a cached rank or visible navigation; cached access-granting snapshots MUST revalidate durable revocation (INV-AUTHZ-017); tenant, school and resource predicates MUST be explicit on every backend query because Prisma uses `service_role` and bypasses RLS (INV-TENANCY-001).
- **FR-010** (`BP-BLUEPRINT-0421-001`; control prerequisite; full-scope proposal, outside the pilot subset): A public or provider callback MUST still require operation publication in the release manifest, strict input validation, provider authentication and correlation, idempotency and abuse controls; a callback without raw authentication MUST fail with its own contract and MUST NOT fall back to public access.
- **FR-011** (`BP-BLUEPRINT-0421-001`; control prerequisite; full-scope proposal, outside the pilot subset): Platform and support access MUST be time-bound (an expiry is mandatory), reason- and purpose-scoped, approved or alerted, and audited; an expired elevation MUST fail and MUST NOT inherit a platform wildcard. Today a session with a null `expires_at` is treated as non-expiring; that MUST be closed.
- **FR-012** (`BP-NATIVE-LOCAL-AUTH-001`; control prerequisite; pilot-template row): Biometric or device authentication MUST prove only local user presence for an approved local-secret or cached-data purpose. Unavailable, unenrolled, locked-out, cancelled, failed or changed biometrics MUST NOT return success by default and MUST NOT satisfy provider authentication, server MFA or elevation, or live authorization.
- **FR-013** (`BP-NATIVE-LOCAL-AUTH-001`; control prerequisite; pilot-template row): The approved fallback or recovery path MUST name its assurance, online/offline boundary, rate limit and safeguarding and accessibility behaviour. Root, jailbreak and emulator signals are fallible risk inputs under an approved threat and privacy policy, never automatic denial and never an analytics event (feature 81 owns the rule; this feature owns the authority consequence).
- **FR-014** (`BP-NATIVE-LOCAL-AUTH-001`; control prerequisite; pilot-template row; the certificate, distribution and root clauses are the shared text of its acceptance `BP-NATIVE-SECURITY-AC-001` and are owned by `BP-NATIVE-TRANSPORT-TRUST-001` and `BP-NATIVE-DISTRIBUTION-001`, not new obligations of local authentication): Android and iOS target-artifact tests MUST cover valid and invalid hostname and chain, expired, rotated or compromised trust material, first-install offline and store outage, every biometric branch, root false positive and negative with privacy controls, wrong signing, channel or store link, update rollback, old-client return, local unsynced data and emergency recovery. No invalid certificate, local-presence result, device-risk signal or distribution metadata MAY manufacture server authority, telemetry permission or availability (`BP-NATIVE-SECURITY-AC-001`).

#### Duty-conflict rule lifecycle (J168)

Feature 30 owns the separation-of-duties concept (its Duty-conflict rule entity, FR-009, FR-010 and O-30-2). The lifecycle of the rules is written here because this file owns authority over authorization inputs. No rule value is shipped or seeded: O-30-2 keeps "nothing forbidden until named".

- **FR-015** (J168; who publishes): A duty-conflict rule names two duties (operation ids) that one person MUST NOT hold in the same scope. Platform-wide rules MUST be drafted, approved and published by platform operators; the approver MUST differ from the drafter and the publisher MUST differ from the approver (the drafter MAY publish what another operator approved). A platform write MUST also have a fresh step-up of the acting session; another person's standing is judged without any session. A person with no standing MUST be refused for that before being asked to step up (INV-SEC-276). A school MAY add rules for itself only: the drafter MUST hold the authority to draft for that school, and approval and publication MUST each be by a person that school named for the family `access.duty_conflicts`, never the drafter. The authority source is a port whose default refuses every person. A refusal MUST precede any read of a draft and carry a stable code (`ACCESS.AUTHORITY.DENIED`). An impersonated session MUST NOT write.
- **FR-016** (J168; versions): Each scope (the platform, or one school of one tenant) has its own sequence of rule-set versions; a version is the complete list of that scope's pairs. Drafts, approvals and publications MUST be separate append-only facts that the database refuses to update, delete or truncate. A draft states the published version it was drawn from, and publication MUST refuse it as stale once another version has been published. An approver whose authority has ended before publication MUST NOT have their approval published. A version MUST NOT take effect before it is published. A retried write with the same intent MUST return the first result, and the same intent with different content MUST be refused.
- **FR-017** (J168; use at grant issue): The grant store MUST apply, for a tenant and school, the union of the platform version and that school's version in force at the database transaction time, together with any rule rows that already exist. A school version therefore MUST NOT remove or weaken a platform rule, and a rule of another tenant or school MUST NOT be read. A failed rule read MUST fail the grant issue. With no version in force the behaviour is unchanged.
- **FR-018** (J168; release): Every duty-conflict rule operation MUST be refused in a release runtime until the release catalogue admits it.

J168 PROVISIONAL (FR-015–016): Platform standing comes only from a live operator grant; writes require the acting session's unbound `PLATFORM_ROLE_GRANT` elevation. School drafting uses `access.duty_conflicts.draft` (second factor required), never approval authority; it is no grant-management operation (feature 30 FR-080), because a draft grants nothing. The picker MUST offer every capability of that closed catalogue by its name. School writes require `SCHOOL_DUTY` on the web; refuse if unavailable. Reject support sessions before grant reads. Recheck authority on replay and after the grant lock before writing. Decide only the newest draft against the current version. Duty rules in the menu must offer named choices and scoped pages and keep one intent per actor, scope, step and canonical content across retries.
- **FR-019** (J168; what one person holds): A grant issue and a reinstatement MUST apply the rules of FR-017 to everything the person holds where the grant will apply, by one shared check. A school grant is checked with the person's tenant-wide grants and their grants at that school. A tenant-wide grant is checked with their tenant-wide grants and then, one school at a time, with their grants at each school of that tenant under that school's rules, so a conflicting pair is refused in either order. Grants at two different schools never conflict with each other, and one school's rule is never applied to another school's grants. A school's rule binds a pair only when at least one of the two duties is held by a grant at that school; it does not bind two tenant-wide grants. Scheduled grants count; ended grants and grants with a revocation fact do not; only grants of the same tenant and person are read. The read MUST be complete (every page), and two checks for one person MUST NOT run at the same time. With no rule in force the outcome is unchanged.

J168 PROVISIONAL (FR-015–016, AC1–3): A named school decision on Bearer requires the current session's live second factor before admission or replay and again under the write lock; recent password reauthentication alone never suffices. Canonicalize pair direction, duplicates and order before intent lookup and transmission. Within a school, the same author and canonical draft digest identify one draft even across keys. Only current school capabilities may be selected or submitted; historical labels remain display-only.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0416-001`, `BP-BLUEPRINT-0417-001`, `BP-BLUEPRINT-0418-001`, `BP-BLUEPRINT-0419-001`, `BP-BLUEPRINT-0420-001`, `BP-BLUEPRINT-0421-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-NATIVE-LOCAL-AUTH-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 is portal-only and staff-only. The native controls (`BP-NATIVE-TRANSPORT-TRUST-001`, `BP-NATIVE-LOCAL-AUTH-001`, `BP-NATIVE-DISTRIBUTION-001`) are N/A candidates there and each still needs its decision receipt (LB-06-K11); their contracts are specified here so the native profile starts from a settled model.
- The word "principal" here means the canonical authenticated actor. The existing `backend/src/principal/**` module is the head-teacher (school principal) approval workflow, a different concept that shares the declared write-path set; it is not extended into authentication logic.
- Provider credentials for portal sign-in never reach browser JavaScript (ADR-005); the existing portal-persisted Supabase browser session is a documented transitional release blocker, not an accepted design.
- Release admission (`ReleaseAdmissionGuard`, ADR-007) is the gate that makes an un-inventoried operation unreachable; until the operation catalogue exists, un-inventoried operations are treated as disabled, not as allowed.
- All authorization decisions are online server decisions. Cached navigation is presentation only.
- Existing auth code (BFF session store and crypto, MFA policy guard, recent-reauth guard, roles guard with tenant-spoof detection and organization scope, tenant-active guard, impersonation service, auth-hook secret guard) is the base; this feature adds or tightens only what the Gherkin below requires.

## Edge Cases

- Security heading approved the same day a journey is added: no capability appears; admission still requires the inventory.
- A journey gains a new data class (health) after approval: the stale inventory blocks the next admission.
- Valid mutual TLS and a valid signed URL but the resource belongs to another school leaf: denied by NestJS, not by transport.
- RLS would allow the row for the service role: backend predicate on tenant, school and resource still decides (service role bypasses RLS).
- Local biometric success followed by server elevation expiry mid-operation: the operation denies; no partial effect.
- Biometric enrolment changes after the cache was sealed: the sealed material is unusable and the accessible fallback is offered.
- Cached admin rank in the portal; grant revoked in another tab: the next API call denies, the UI refreshes to the denied state.
- Cross-device logout-all while a request is in flight: the request that has not yet committed is refused.
- Provider callback replayed with a valid body but stale timestamp or wrong correlation: rejected, idempotent, no effect.
- Support elevation granted with no expiry value: refused at creation (fail closed).
- Support elevation expires between two steps of one flow: the second step denies with a distinct expiry code.
- Platform admin with null tenant targets one tenant: only the explicit, documented cross-tenant resource-target routes admit it, per target.

## Success Criteria

- **SC-001**: Every one of the 7 ac_map entries has a D1 requirement-trace case and a distinct case in each of D2, D3, D4 and D5.
- **SC-002**: A mutation proof exists for each denial: reverting the NestJS check (not the transport, RLS or signed URL) turns the scenario red.
- **SC-003**: A journey with no inventory is refused admission in 100 percent of seeded cases; the refusal names the missing asset, actor, subject or threat class.
- **SC-004**: After grant revocation the next request is denied in 100 percent of cases including with a cached rank, with no more than one request of lag attributable to an in-flight commit.
- **SC-005**: No support elevation without an expiry exists in the database after the migration or at creation time; the expiry-null path is gone.
- **SC-006**: No local-presence result, device signal, certificate state or store metadata changes any server authorization decision across the matrix.
- **SC-007**: Denial responses and logs contain no protected identifiers or payloads (INV-SEC-005); denial is logged with an opaque request id.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Authority source** | The current canonical principal, tenant, leaf school, resource, purpose-specific relationship or capability, profile and entitlement, read per request from one authorization snapshot (INV-AUTHZ-022). |
| **Not authority** | Role rank (INV-AUTHZ-001), navigation visibility, route, cached claim, client-supplied tenant or school id (spoof detection only), valid TLS, RLS pass, signed URL, local biometric, device-risk flag, store or channel metadata. |
| **Tenant and school** | Every backend query carries an explicit `tenant_id` and, where applicable, the leaf-school and resource predicate (INV-TENANCY-001, INV-TENANCY-002, ADR-006). A supplied `tenant_id` or `X-Tenant-ID` that differs from the token tenant is a denial. |
| **Cross-tenant platform actions** | Only documented cross-tenant resource-target routes admit a platform principal, and only per explicit target; the target tenant is derived from the resource (INV-AUTHZ-016). |
| **Delegation ceilings** | A role grant or revocation cannot exceed the actor's own ceiling or school scope (existing revoke-role ceiling); a school-scoped admin cannot touch a tenant-wide or other-school row. |
| **Support elevation** | Time-bound, reason- and purpose-scoped, audited, never a wildcard; ends on expiry or explicit end; lifecycle and audit routes stay on the original support identity. |
| **Provider callbacks** | Authenticated by a provider-specific mechanism and bound to one tenant by exact correlation (INV-TENANCY-007); never `@Public` without that mechanism. |
| **Native local secrets** | Sealed per principal; logout, principal switch or revocation locks or purges them; they are never the authority for a backend effect. |

---

### Closed catalogue class CONTROL_PLANE: platform duty-rule tables

Migration `20261230012600_access_duty_rule_versions.sql`. `access_duty_platform_rule_drafts`,
`access_duty_platform_rule_draft_pairs`, `access_duty_platform_rule_approvals` and
`access_duty_platform_rule_publications` have no `tenant_id`: they are the closed catalogue class
`CONTROL_PLANE`. Owner: platform operations (FR-015 to FR-017). Writers: the platform duty-rule
routes only, for a platform operator with a fresh step-up; unbound authority refuses everyone.
The approver is not the drafter and the publisher is not the approver. Readers: the same routes and
the grant check, which applies the version in force to every school. Scope is server-derived; no
caller-supplied tenant or school selects a row. RLS is on and denies `anon` and `authenticated`;
`service_role` holds SELECT and INSERT only; triggers refuse update, delete and truncate.
Review: `merge-receipts/review-platform-tables-35d2598f5e.md` and `review-platform-tables-1230b.md`.
Provisional until the owner confirms.

The pairs of a draft are typed rows, one per numbered position, never a JSON value. The database
refuses at commit a draft, platform or school, that does not hold every pair it declares.

## Key Entities

- **Principal**: canonical authenticated actor bound to one verified provider subject through an enabled ceremony; carries no authority by itself.
- **AuthorizationSnapshot**: immutable per-request set of tenant, leaf school, grants, capabilities, entitlement and elevation state.
- **JourneyThreatInventory**: journey id, assets, actors, data subjects (minors flagged), sensitive classes, threats, trust boundaries crossed, owner, review receipt, version.
- **TrustBoundary**: name, enforcing check, denial contract, test anchor.
- **ServerElevation**: principal, session id, method, issued-at, expiry, scope; the only elevation that counts.
- **LocalPresenceResult**: non-authoritative outcome (`SUCCESS`, `CANCELLED`, `LOCKED_OUT`, `UNAVAILABLE`, `FACTOR_CHANGED`) used only to unlock sealed local material.
- **SupportElevation**: operator, target scope, reason, mandatory expiry, approval/alert reference, audit trail.
- **ProviderCallbackContract**: provider, authentication mechanism, correlation key, idempotency key, publication row.
- **ReleaseAdmissionRow**: operation id, enabled flag, capability owner, inventory reference.

---

## API Requirements

| Operation | Method and path | State | Authorization predicate |
|-----------|-----------------|-------|-------------------------|
| Check a permission preflight | `POST /auth/roles/permissions/check` | Existing; tighten | Caller evaluates only itself unless blanket-admin; fail closed on unknown role or missing entity type; response is advisory and never authority for the effect route. |
| Re-authenticate for step-up | `POST /auth/identity/:userId/reauth` | Existing | Caller only; requires a genuine provider-signed fresh proof; single-use; bound to the exact session. |
| MFA enrolment, verify, backup codes | `/security/mfa/**` | Existing | `MfaPolicyGuard`: password-only bearer is not MFA; proof bound to session and factor version. |
| Start, end, log support impersonation | `POST /auth/impersonation/start`, `/:sessionId/end`, `/:sessionId/log-action`, `GET /auth/impersonation/logs|stats` | Existing; tighten. Not listed in FIRST_SCHOOL_PORTAL_V1, so under that profile every route answers the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4) with a D3 negative test; the tightening below is still required because the code exists | Platform capability + mandatory reason and **mandatory expiry** no later than the configured maximum (OPEN; recommended default 60 minutes); `Idempotency-Key` on start and end; time-bound; audited; start emits the support-elevation alert; returns `403 SUPPORT_ELEVATION_EXPIRED` after expiry. |
| Provider auth hook | `POST /internal/auth-hooks/login-attempt` | Existing | Dedicated secret guard (fails closed when unset); never a public wildcard. |
| BFF session create, refresh, revoke | same-origin `/api/**` | Existing (ADR-005) | Opaque HttpOnly cookie + CSRF; `BP-SESSION-*` rows. |
| Release admission | build/runtime guard | Gate | Operation absent from the manifest or without capability owner answers the single registered disabled-operation response (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4). |

Error contract: `401 UNAUTHENTICATED`, `403 FORBIDDEN` for lacking authority on a resource the caller may know exists, `404` for resource opacity (INV-AUTHZ-025), `403 STEP_UP_REQUIRED` (machine-readable `MFA_REQUIRED` or `REAUTH_REQUIRED`), `403 SUPPORT_ELEVATION_EXPIRED`, `409` on stale version, `422` validation, `429` throttled. All bodies are typed and free of protected identifiers. DTOs are class-validator classes with `whitelist` and `forbidNonWhitelisted`; list endpoints (impersonation logs) paginate with `limit <= 100`. Every sensitive mutation is idempotent. Auth ceremonies are throttled per identity and per source (INV-SEC-014).

**Policy functions (D2 helper, pure):** `evaluateJourneyAdmission(inventory, boundaries)`, `authorityFromSnapshot(snapshot, operation)`, `localPresenceGrantsNothing(result)`, `elevationValid(elevation, now, session)`, `supportElevationValid(elevation, now)`, `callbackContractSatisfied(request, contract)`, `nativeSignalAuthority(signals)`.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7, `sx` or `styled()`) screens touched by this feature are denial and step-up states; there is no new feature screen.

| State | Requirement |
|-------|-------------|
| Step-up required | Modal "Confirm it is you" with the provider-backed method; local biometric is offered only as an unlock of locally held material, never as the confirmation. |
| Denied | A non-disclosing "You do not have access" page; no resource names, ids or counts; navigation entries absent when not authorised, but absence is presentation only. |
| Elevation expired | Support banner shows remaining time and an expired state that blocks actions. |
| Loading / Error / Empty | Skeletons for permission-dependent views; typed error alert with correlation id for failures; empty states never imply "you have no data" when the real cause is denial. |
| Offline | Online-only: authorization changes need a connection; cached navigation shows an "offline, may be out of date" label and disables all effect buttons. |
| Native (later) | Material 3 / Cupertino sheets for biometric; a visible accessible alternative (password plus provider step-up) on every non-success outcome; no screen reveals device-risk classification to other users. |
| Accessibility | All dialogs focus-trapped and labelled; time-limited states announced via `aria-live`; no colour-only status. |

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No new table is required for the policy functions. Migrations required by this spec (in `supabase/migrations/`, reversible, RLS enabled, `tenant_id` on tenant-scoped rows):

| Change | Rule |
|--------|------|
| `impersonation_logs.expires_at` | Add `NOT NULL` (backfill existing null rows with `started_at` or end them) and a check `expires_at > started_at`; context lookup stops accepting `expires_at IS NULL`. |
| Inventory records (if persisted rather than held as reviewed documents) | `journey_threat_inventories(id, journey_id, version, review_receipt, ...)` control-plane class, immutable versions, no client access. |
| Session reauth proofs | Existing `session_reauth_proofs` migration status is recorded as pending in the live tests; the spec requires it applied before the step-up scenarios count as proven. |

Constraints: dates are `timestamptz`; no column stores a biometric template or a raw device-risk signal; no migration carries credentials (INV-SEC-001).

---

## Security, Privacy & Offline

**Threats (headline):** cross-tenant IDOR and confused deputy; stale role cache; stolen or shared device and local-cache reuse; biometric-as-MFA confusion; session fixation and replay; provider callback spoofing; support or insider abuse; supply-chain compromise between build and artifact; privacy inference from denial messages.

**PII classes:** identity (names, emails, phone), credentials and factor material (never logged), session handles, minors' records reachable through a principal, audit facts with opaque ids.

**Audit events:** every authorization denial (opaque ids only, INV-SEC-005), step-up grant and refusal, elevation start/expire/end, role grant and revoke, impersonation action, callback rejection, release-admission refusal. Audit write is atomic with the mutation (`BP-AUDIT-ATOMICITY-001`).

**Offline:** online-only for every authority decision. Native sealed local material may be unlocked offline by local presence for read of already-cached, still-valid data only; no effect, no elevation and no revocation bypass is possible offline. Revocation and device loss lock or purge the sealed material on next contact and by key invalidation. Reason for online-only: authority must reflect the live grant; queuing a decision would replay stale authority (INV-AUTHZ-004).

**Retention:** denial logs follow the LB-26 platform retention (1 day, opaque ids); audit facts follow counsel (LB-08).

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Latency | Authorization snapshot read adds p95 <= 25 ms to a request on the pooled connection; a denial is not slower than an allow; step-up verification p95 <= 800 ms excluding the provider. |
| Data budget | Session and CSRF mechanics add no payload beyond cookie headers; no per-request permission list is sent to the client. |
| Scale | First school: up to 150 staff principals; platform: thousands of grants per tenant without per-request N+1 queries. |
| Availability, RPO, RTO | Authorization is on the critical path of sign-in; a read-path failure fails closed (deny) and never open; the database outage runbook covers it. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | Denial and step-up copy is keyed (English at release 1); no copy discloses existence of a resource. |
| Accessibility | WCAG 2.2 AA for step-up and denial dialogs; screen-reader announcement of expiry. |
| Retention | Session handles expire per the AUTH-CEREMONY-LIFETIMES decision; inventory versions retained with the release evidence. |

---

## Observability & Operations

- **Plan-declared production signals (SOURCE-BP-CAND-0416 to -0421):** redacted `authorization_denied` and `support_grant_expired` counters, with recovery by revoking compromised sessions or grants and an independently authorised identity-recovery ceremony; the metrics below realise them.
- **Logs:** request id, route template, status, duration, release SHA, opaque tenant and user ids; denial reason codes; never tokens, cookies, factor material or the resource id in clear.
- **Metrics:** `authz_denials_total{reason}` (bounded reasons), `step_up_required_total`, `elevation_expired_total`, `callback_rejected_total{provider}`, `release_admission_refusals_total`, `session_revocations_total`.
- **Alerts:** page (threshold: one occurrence) on any admission of an operation with no capability owner and on any impersonation session without expiry; ticket on cross-tenant/cross-school denial spikes and callback-rejection bursts above the thresholds recorded under Dependencies, Risks & Open Questions (OPEN, OWNER-OPS-001; recommended default 5x the trailing 7-day hourly mean, minimum 20 per hour). Signals use bounded reason labels only (no tenant or user labels).
- **Audit search:** operator and school administrator through `BP-AUDIT-SEARCH-001`.
- **Runbook entries:** revoke all sessions for a principal, end an elevation, rotate the auth-hook secret, investigate a denial spike.
- **Support tooling:** impersonation is the only support entry and is itself time-bound and audited.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Recovery |
|---------|-----------|------------------------|----------|
| Authorization read fails | Exception in snapshot read | Fail closed, typed 503 without detail | Retry; alert if sustained. |
| Provider outage during refresh | Distinguish outage from lost credentials (INV-SEC-025) | Keep session, "temporarily unavailable" | Retry later; no forced logout on outage. |
| Lost response on step-up | Single-use proof consumed | "Try again" starts a new proof | New proof; no duplicate effect. |
| Duplicate callback | Idempotency key | Same result | None. |
| Concurrent grant edit | Version / base check | Conflict message | Reload and retry. |
| Revoked access mid-flow | Per-request check | Next action denies | A new grant only through the separately authorized grant operation (`BP-GRANT-ISSUE-001`), audited; never by restoring a cached snapshot. |
| Device lost (native) | Revocation + sealed-key invalidation | Lock on next contact | Reinstall and re-authenticate. |
| Support elevation clock skew | Server clock only | Expiry evaluated on server time | None client-side. |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** the admission guard keeps un-inventoried operations disabled. Native rows are N/A in FIRST_SCHOOL_PORTAL_V1; BFF session rows (`BP-SESSION-CREATE|REFRESH|REVOKE-001`) and `BP-PRINCIPAL-BIND-001` are list A rows and rely on this feature's boundaries.
- **Migration order:** expand `impersonation_logs` (add column default, backfill, then enforce not-null) -> deploy code that refuses null expiry -> contract by dropping the null branch in the context lookup. Reversible by relaxing the constraint; no data loss.
- **Import:** none.
- **Flag and kill switch:** support impersonation can be disabled by the release manifest row; the kill switch for any provider callback is removing its secret (fails closed).
- **Rollback:** Vercel rollback; constraint relaxation migration kept ready; sessions unaffected.

---

## Dependencies, Risks & Open Questions

| Kind | Item | Mitigation or owner |
|------|------|---------------------|
| Upstream | Operation catalogue and release manifest (ADR-007, still Proposed) | Admission stays fail-closed until accepted (TRUST-R2). |
| Upstream | Session BFF (ADR-005) completion and removal of the transitional browser session | Release blocker, not accepted design. |
| Downstream | All feature lanes depend on the snapshot being correct | Mutation proof per denial; tenancy tests with two tenants and two sibling leaves. |
| Risk | Name collision between canonical principal and head-teacher principal module | Assumption 2; D3/D4 anchors reference auth specs for authority. |
| Risk | Pending migration `session_reauth_proofs` not applied | Gate: step-up scenarios count only after applied. |
| Risk | Null-expiry impersonation exists today | Migration above; closes gap before go-live. |
| Decided (not open) | TOTP MFA for platform-operator and school-administrator principals defined by live grants | OWNER-IDENTITY-001 and LB-06-F08 are DECIDED, AMENDED (2026-10-07); effective after receipt R1; reversal rule: if principal-scoped MFA is not proved on staging by 2026-11-28, tenant-wide MFA or a moved date, never MFA-off. |
| Open question | OPEN: maximum support-elevation duration and who approves a start | Owner via OWNER-OPS-001, before any profile lists support impersonation; recommended default: at most 60 minutes per elevation, one active elevation per operator, a mandatory reason from a closed list plus free text, start alerts the second administrator of the target tenant, and no renewal without a new start. |
| Open question | OPEN: alert thresholds for denial spikes and callback-rejection bursts | Owner via OWNER-OPS-001 / OPS-ALERTING-001, before PROFILE-R1; recommended default: ticket when cross-tenant or cross-school denials exceed 5x the trailing 7-day hourly mean (minimum 20 per hour); page on any admission of an operation without a capability owner and on any impersonation row without `expires_at` (threshold: one). |
| Open question | Native profile timing | Post-launch; owner decision LB-06-K11 receipts. |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-IDENTITY-001-MFA-WIDEN** (DECIDED). Should the MFA population widen to finance approvers or all staff (05)? **Decided value:** No widening in release 1: TOTP MFA covers the platform-operator and school-administrator principals defined by live grants; others are password-only with the recorded compensating controls. Re-decide on any of: an account-compromise incident, counsel input, a finance approver gaining a grant-issuing or lifecycle capability, or the end-of-window review. If principal-scoped MFA is not proved on staging by 2026-11-28, fall back to tenant-wide require_mfa or move the date, never MFA-off.
- **O-05-2** (DECIDED). Existing /auth/impersonation/* routes and support/exceptional access: owner, reachability in release 1, maximum elevation (05, 78, 82). **Decided value:** Absent from the release-1 build (not merely denied), with a negative test; BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled. Any incident database read is a recorded owner break-glass act disclosed to the school. If a later profile ever lists support impersonation it is re-specified as a break-glass operation with these defaults: own capability, at most 60 minutes per elevation, one active elevation per operator, mandatory closed-list reason plus free text, second approver, start alerts the target tenant's second administrator, no renewal without a new start, expires_at mandatory, full audit. Approver of exceptional access: the platform owner, never the requesting operator.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **O-82-3** (DECIDED). Native profile timing. **Decided value:** Post-launch; Android follows the portal cohort (mandate D3.6) and needs the custody ADR and LB-06-K11 receipts.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

**Test pyramid for this feature** (every layer maps to anchors in the Test Coverage Map; D1 cases are requirement-trace, D2 pure policy, D3 domain/service, D4 surface/controller contract, D5 end-to-end acceptance):

| Layer | What it proves | Where |
|-------|----------------|-------|
| Unit | Pure policy functions, DTO validation, guards, helpers | Jest, `backend/src/**/*.spec.ts`; D2 policy-helper spec |
| Integration (real PostgreSQL) | Tenant, school and resource predicates, transactions, constraints, idempotency | Canonical backend verification in Docker |
| Contract | OpenAPI export fresh, generated TypeScript and Dart projections match, error envelope typed | `cd backend && npm run swagger:export`; CI `openapi-freshness`; contract specs |
| End to end | Declared journeys through the portal, PWA fallback excluded unless profile-approved | Playwright (`apps/portal/e2e`) when a screen exists |
| Device | Native flows when the native profile is enabled (N/A for FIRST_SCHOOL_PORTAL_V1) | Flutter `integration_test` (`FLUTTER_SUPPRESS_ANALYTICS=true`) |
| Load / performance | p95 budgets in Non-Functional Requirements on the named low-end Android profile and adverse network | k6 scripts under `k6/` and staging measurement |
| Security | Wrong-tenant, wrong-school, wrong-resource, stale-role, revoked-grant and replay negatives | Per-operation negative cases; mutation proof |

**Quality gates (all must pass before the feature is marked done):**
- `docker info` first (a dead daemon gives a false green); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; coverage gate 99/99/99/81 (lines, statements, functions, branches).
- `bash scripts/ci-local-gates.sh` (includes the `tsc` gate because ts-jest is transpile-only, lint, god-file caps, the semgrep invariants ratchet `scripts/semgrep-invariants-ratchet.sh` and the spec-traceability gate).
- Mutation proof for every new guard: revert the guard, watch the anchor fail, restore, watch it pass (the proof IS the conformance proof, `INV-VERIFY-013`).
- God-file caps: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200; extract to `-helper.ts` or `-guard.ts` when over.
- Generated files untouched (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients) except through the pinned generation scripts.
- Edge functions, if touched: `bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts`.

**Feature-specific expectations:**
- Authority matrix: for every enabled operation a table-driven suite crosses principal state (fresh, revoked, other tenant, other school leaf, tenant-wide, platform) with resource state; each denial case has a mutation proof reverting the NestJS predicate (not RLS, not transport).
- Elevation: expired provider proof, replayed proof, proof from another session, password-only bearer, local-biometric flag in the request; all deny with the typed code.
- Support elevation: creation without expiry is refused; an expired elevation fails; the null-expiry branch of the context lookup is removed and covered.
- Callbacks: missing, wrong and replayed secret or signature; wrong correlation; duplicate delivery idempotent.
- Journey admission: a golden inventory passes; each removed section (assets, actors, subjects, threats, boundaries, owner, review receipt) is refused with its name.
- Native matrix (when the native profile is enabled): Dart and device tests for each row of `BP-NATIVE-SECURITY-AC-001`; for FIRST_SCHOOL_PORTAL_V1 the rows are recorded N/A with a receipt.
- Existing suites to keep green: `roles.guard.spec.ts`, `roles-guard-organization-scope.spec.ts`, `roles-guard-cross-tenant-resource-target.spec.ts`, `mfa-policy.guard.spec.ts`, `recent-reauth.guard.spec.ts`, `impersonation.service.spec.ts`, `auth-hook.controller.spec.ts`, BFF session store/crypto/lifecycle specs.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation or flow | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-------------------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| BFF session create/refresh/revoke | Opaque cookie + CSRF; provider subject bound once | Server-held credentials; no token in JS | Session events audited | No provider token to the browser | Throttled per identity and source | Rotation single-owner |
| Step-up / reauth | Provider-signed fresh proof only | Proof single-use, session-bound | Proof use audited | No factor material in logs | Throttle on attempts | Local biometric cannot elevate |
| Role grant / revoke | Actor from session | Version and ceiling checks | Grant changes audited | Role lists returned only within scope | List pagination <= 100 | Revoke ceiling, no self-escalation |
| Support impersonation | Operator identity retained on lifecycle routes | Reason and expiry immutable | Start, action and end audited | Target data scoped and time-bound | Session count cap | Mandatory expiry, no wildcard |
| Provider callbacks | Secret or signature + correlation | Body validated strictly | Delivery audited | Opaque errors | Replay-safe, bounded | Unpublished operations answer 503 |

**Standards mapping:** OWASP ASVS V2 (authentication), V3 (session), V4 (access control), V7 (error handling and logging), V8 (data protection), V13 (API); OWASP API Top 10 2023 API1 (object-level authorization), API2 (authentication), API3 (property-level authorization), API4 (resource consumption), API5 (function-level authorization), API6 (sensitive business flows), API8 (misconfiguration), API9 (inventory). Each is exercised by at least one anchor or a recorded N/A reason.

**Scanners and rules:** Semgrep rules live in `.claude/semgrep/brightpath-invariants.yml`; any new invariant check is added there and the ratchet baseline (`.semgrep-baseline`) may only fall. SAST, dependency, secret and licence scans run on push to `main` per the owner CI policy; a scanner with a missing target or suppressed exit is a failure (INV-SEC-017). DAST only against an explicit allowlisted non-production origin (INV-SEC-019).

**Secrets:** never in code, migrations, fixtures or logs (INV-SEC-001, INV-SEC-005); provider keys live in the platform secret store with a rotation owner; verification masks `backend/.env` and admits no application environment; no live Supabase mutation by an agent (owner rule G-18).

**Dependencies:** no new runtime dependency is added unless listed below; any addition needs licence, maintenance, CVE policy and lockfile review (INV-SEC-016) and a frozen `pnpm-lock.yaml`.

**Supply chain and release:** the release artifact is immutable and content-addressed; the exact artifact digest and profile id bind the security verdict (ADR-007, `BP-RELEASE-ARTIFACT-001`); SBOM and signature impact: none added by this feature beyond the standard pipeline.

**Least privilege:** the backend connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS independently protects non-bypassing roles; no client receives a service key.

**Feature-specific:**
- Pending migration `session_reauth_proofs` must be applied before step-up scenarios count as proven; a test marked `[PENDING MIGRATION - NOT DEPLOYED]` is not conformance evidence.
- Native certificate pinning stays disabled until an accepted rotation and recovery ADR is evidenced; a placeholder fingerprint or `badCertificateCallback` is not pinning.
- No new runtime dependency; passkey libraries already present are not extended.

---

## Code Quality & Consistency

- **Layering:** controller (thin: auth decorators, DTO, delegate) -> service (orchestration, transactions) -> helper/policy (pure, testable). No business rule in a controller; no Prisma query in a controller.
- **Validation:** every endpoint has a class-validator DTO with `whitelist` and `forbidNonWhitelisted`; unknown fields are rejected, not stripped silently (INV-SEC-008, INV-CONTRACT-011).
- **Error envelope:** the canonical typed error contract (SECURITY_SPEC section 4); new error codes are registered once and reused; no free-text status decisions in clients.
- **Pagination and envelopes:** list endpoints paginate (`limit <= 100`, cursor) and return the standard `{ success, data, meta }` envelope without double nesting.
- **Naming:** files `kebab-case`, `*.service.ts`, `*.controller.ts`, `*-helper.ts`, `*-guard.ts`; DTOs `*.dto.ts`; specs beside the unit; migrations `YYYYMMDDHHMMSS_description.sql`.
- **File-size caps and generated code:** as in Testing Strategy; generated clients and `types.ts` are never hand-edited.
- **Consistency with siblings:** reuse the existing idempotency, audit, pagination and scope helpers rather than adding parallel ones.

**Reuse these existing modules and components:**
- `backend/src/auth/roles.guard.ts` (491 lines: extract before adding), `current-user-authority.helper.ts`, `role-mutation-policy.ts`, `revoke-role-ceiling.ts`, `recent-reauth.guard.ts`, `mfa-policy.guard.ts`, `tenant-active.guard.ts`, `impersonation*.helper.ts`, `bff-*.ts`.
- `backend/src/common/organization-scope.helper.ts` for school and organization predicates.
- The D2 policy helper `backend/src/common/graph-security-principal-threat-policy-helper.ts` for the pure admission and authority functions.
- Portal approvals screens under `apps/portal/src/pages/principal/**` are head-teacher workflows and are not reused for authentication UI.

**Feature-specific:**
- `roles.guard.ts` is already 491 lines: new authorisation logic goes into a separate `-guard.ts` or `-helper.ts` file declared in the task write paths rather than growing it further.
- One typed error code per denial class; reuse `MFA_REQUIRED`; add `SUPPORT_ELEVATION_EXPIRED` once and reuse the shared `RELEASE.OPERATION.DISABLED` (feature 53).

---

## UX Content, Design System & Accessibility

- **Design system:** web uses MUI v7 only, styled with `sx` or `styled()`, theme tokens for colour, spacing and typography (no Tailwind in new web code); native uses Material 3 / Cupertino widgets and no WebView.
- **Information architecture:** each view has one primary action, breadcrumbs for nested views, and a visible state banner for denied, stale, conflict, offline and indeterminate cases; navigation absent for unauthorised routes is presentation only.
- **Copy and microcopy:** plain language at roughly grade 8, active voice, errors say what happened and what to do next ("Reload to see the latest version"), never blame the user, never expose codes or identifiers; destructive actions name the effect and require a typed confirmation where the invariants say so.
- **Localisation and RTL readiness:** all strings are message keys with ICU plural and date formats; layouts use logical properties (start/end) so RTL scripts work; English is the only enabled locale at release 1 (OWNER-UX-001) and others are candidates, not claims; school-local dates, times and currency formats come from the tenant profile.
- **Responsive and low bandwidth:** layouts reflow from 360 px; no horizontal page scroll; lists paginate; images are optional; no auto-refresh faster than 60 s; works on a 2-3 GB RAM Android phone over 3G within the data budget.
- **WCAG 2.2 AA:** keyboard operation and visible focus, screen-reader names and landmarks, `aria-live` for async results, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), status never by colour alone, reduced-motion respected. Tested with automated axe checks in Vitest/Playwright and a manual keyboard and screen-reader pass recorded as release evidence.

**Feature-specific:**
- Step-up modal copy: "Confirm it is you to continue" with the method named; never "biometric verified" language that implies server confirmation.
- Denied pages never say whether the resource exists; the generic wording is the same for absent and forbidden.
- Native biometric sheets show the accessible alternative first-class (not a hidden link) and explain lockout recovery in one sentence.
- Support banner: "Support session ends in 12 minutes" with an `aria-live=polite` announcement at thresholds.

---

## Compliance & Data Governance

- **Data classes and minimisation:** only fields the operation needs are read, stored, returned or logged; sensitive classes (health, safeguarding, discipline, finance, minors data, biometrics) are partitioned and disclosed only to their named audience.
- **Lawful basis and consent:** BrightPath does not claim blanket GDPR, POPIA, NDPA/NDPR or pan-African compliance; no country enters a production profile until the counsel-approved legal matrix exists (SECURITY_SPEC section 3, LB-08). Consent is used only where valid, specific, informed, versioned and withdrawable; other lawful bases are separately evidenced inputs.
- **Retention and deletion:** retention triggers and periods come from the matrix, not from code defaults; immutable academic, financial and audit facts are corrected by append, never deleted by a generic request; backups, tombstones and legal holds are enumerated.
- **Subject access and export:** through the rights process (feature 83) and `BP-EXPORT-001`, with third-party redaction and no over-disclosure.
- **Cross-border transfer and processors:** provider, region and transfer mechanism are named by the profile; vendor marketing is not evidence; the sub-processor list is a counsel input (LB-08-SUBPROCESSORS).
- **Audit trail:** each protected mutation writes an audit fact atomically with the change (`BP-AUDIT-ATOMICITY-001`); audit search is authorised (`BP-AUDIT-SEARCH-001`); logs carry opaque ids only.
- **Decision links:** LB-04 (topology and actors), LB-07 (school policy values), LB-08 (legal and privacy matrix), LB-26 (telemetry), OWNER-DOC-001 (approval receipts).

**Feature-specific:**
- Identity and credential data are processor-held under the school as controller; the BFF stores only opaque handles and ciphertext.
- Impersonation is access to personal data by operator: purpose, reason and expiry are recorded and shown to the school administrator on request (`BP-AUDIT-SEARCH-001`).
- Biometric templates are never collected by BrightPath; the platform API returns only a local presence boolean that this feature treats as non-authoritative.
- Device-risk signals are not personal data to be retained; if a future policy retains them it needs an approved inventory (feature 83).

---

## Documentation & Support

- **API documentation:** Swagger decorators on every new or changed endpoint; `backend/openapi.json` regenerated through `npm run swagger:export`; generated TypeScript and Dart projections refreshed through the pinned scripts.
- **Living references:** update `docs/architecture/ROUTE_CLASSIFICATION.md` when a route changes surface; `docs/architecture/RBAC.md` when a capability changes; the release profile and `PRODUCT_REQUIREMENT_REGISTER.csv` status through the governed rebind, never by hand-editing receipts.
- **Operator and teacher guides:** a short task-based guide in `docs/` for each affected role, in plain language, with screenshots only when the screen exists.
- **Runbooks:** each new operational failure mode gets an entry under `docs/ops/RUNBOOKS/` with detection, containment and recovery.
- **Release notes:** one entry in `CHANGELOG.md` per shipped behaviour change, naming the release profile and the feature.
- **Training and support routes:** support requests route to the solo operator in release 1 (OWNER-OPS-001); the support macro names the exact journey and the known limits.

**Feature-specific:**
- Document the authorization snapshot, the list of non-authorities and the step-up error codes in `docs/architecture/RBAC.md`.
- Add an "authority and denial" section to the school administrator guide: what happens when a grant is revoked.
- Add a support-elevation runbook: how to start, bound and end a session; what the school sees.
- Record the N/A receipts for native controls in the release-profile receipts, not in code comments.

---

## Blueprint Reconciliation

**BLUEPRINT.md spans behind this feature** (all `ACCEPTED`, `owner_decision` none):

| Span | Line | Section | Candidate | Requirement |
|------|------|---------|-----------|-------------|
| BP-SPAN-0650 | 3299 | 15 Security, Privacy and Assurance | BP-CAND-0416 | `BP-BLUEPRINT-0416-001` |
| BP-SPAN-0652 | 3309 | 15.1 Assets, adversaries and trust boundaries | BP-CAND-0417 | `BP-BLUEPRINT-0417-001` |
| BP-SPAN-0653 | 3318 | 15.1 | BP-CAND-0418 | `BP-BLUEPRINT-0418-001` |
| BP-SPAN-0657 | 3343 | 15.2 Identity and session | BP-CAND-0419 | `BP-BLUEPRINT-0419-001`, `BP-NATIVE-LOCAL-AUTH-001` |
| BP-SPAN-0659 | 3351 | 15.3 Authorization and tenant isolation | BP-CAND-0420 | `BP-BLUEPRINT-0420-001` |
| BP-SPAN-0661 | 3365 | 15.3 | BP-CAND-0421 | `BP-BLUEPRINT-0421-001` |

**Contradictions and resolutions**

| # | Conflict | Resolution |
|---|----------|------------|
| 1 | BLUEPRINT 15 says `SECURITY_SPEC.md` is a controlled draft and its profile choices are not release authority; PRODUCT_SPEC 0416 forbids draft text from conferring readiness. | Consistent; resolved: no capability follows from SECURITY_SPEC status alone. SECURITY_SPEC baseline prohibitions bind now; profile choices bind only after the approval receipt. |
| 2 | BLUEPRINT 15.1 lists Flutter as a boundary; the release profile has no native client. | Resolved: Flutter boundary rows are specified and marked N/A for FIRST_SCHOOL_PORTAL_V1 with a receipt (LB-06-K11); they are not removed. |
| 3 | BLUEPRINT 15.2 allows a biometric gesture to unlock device-held material "as UX"; CLAUDE.md rule 3 says Flutter holds provider credential custody through a secure adapter whose safe at-rest representation is still a pending ADR. | OPEN: native session credential at-rest representation, decision: the pending native threat-model/ADR (native release profile stays disabled until approved). |
| 4 | BLUEPRINT 15.3 requires time-bound support access; the live impersonation code treats `expires_at IS NULL` as non-expiring. | Resolved by this spec: expiry becomes mandatory (migration and FR-011); recorded as a code gap against `BP-BLUEPRINT-0421-001`. |
| 5 | CLAUDE.md names the existing portal-persisted Supabase browser session a transitional release blocker; BLUEPRINT 15.2 assumes ceremonies are BFF-mediated. | Resolved: ADR-005 governs; the transitional state is a blocker, tracked by the BFF lane, not accepted here. |
| 6 | The word "principal" in the write-path set (head-teacher module) vs the canonical principal in PRODUCT_SPEC. | Resolved by Assumption 2. |

---

## Acceptance Criteria (Gherkin)

Anchors named in the Test Coverage Map are `JEST-CASE <file>::<describe> <it>` strings (Jest full name = describe path and test name joined by one space). Every scenario below cites its PRODUCT_SPEC acceptance id and requirement id; control prerequisites are written as verification-gate behaviour.

### US-82.1 — Security is a per-journey lifecycle contract, not a document status

#### Scenario: Approved security draft heading without journey evidence confers nothing (BP-BLUEPRINT-0416-AC-001 / BP-BLUEPRINT-0416-001)
*   **Given** a security document heading marked approved
*   **And** no journey-specific inventory, evidence or decision receipt
*   **When** capability and release readiness are evaluated for the journey
*   **Then** no capability is created by the document status
*   **And** the release verdict stays blocked for that journey
*   **And** the evaluation names the absent journey evidence

#### Scenario: Health-data journey on a shared device without an inventory is caught before admission (BP-BLUEPRINT-0417-AC-001 / BP-BLUEPRINT-0417-001)
*   **Given** a new journey handling health data on a shared device
*   **And** no asset, actor, subject or threat inventory
*   **When** specification review runs before implementation admission
*   **Then** review identifies the absent custody and disclosure threats by name
*   **And** admission is refused (fail closed, no capability owner)
*   **And** adding the inventory with a review receipt lets admission proceed

---

### US-82.2 — Every trust boundary denies on its own

#### Scenario: Valid TLS, RLS and signed URL do not authorize the wrong principal or resource (BP-BLUEPRINT-0418-AC-001 / BP-BLUEPRINT-0418-001)
*   **Given** a valid transport, a row policy that would pass and a valid signed URL
*   **And** a current principal that does not hold the operation on that school and resource
*   **When** the request reaches the NestJS handler
*   **Then** NestJS denies on the explicit tenant, school and resource predicate
*   **And** each application boundary denies independently
*   **And** the denial is logged with opaque ids and reveals nothing about the resource

---

### US-82.3 — A local biometric gesture is never server MFA or elevation

#### Scenario: Local biometric unlock with an expired server elevation still denies the elevated operation (BP-BLUEPRINT-0419-AC-001 / BP-BLUEPRINT-0419-001)
*   **Given** a valid local biometric unlock on the device
*   **And** the server elevation for the session has expired
*   **When** an elevated backend operation is requested
*   **Then** the backend denies with the typed re-authentication requirement
*   **And** the local result is not accepted as MFA or elevation
*   **And** a stolen session A token does not inherit session B freshness

---

### US-82.4 — NestJS authorizes from live principal, tenant, school, resource, purpose and entitlement

#### Scenario: Cached admin rank does not survive revocation of the exact leaf or resource grant (BP-BLUEPRINT-0420-AC-001 / BP-BLUEPRINT-0420-001)
*   **Given** an administrator with a cached rank and a visible navigation entry
*   **And** the exact leaf-school or resource grant is revoked
*   **When** the handler is called directly
*   **Then** NestJS denies on the live grant regardless of rank or navigation visibility
*   **And** the cache revalidates durable revocation
*   **And** a same-tenant other-school role is not unioned into the authority

---

### US-82.5 — Public, provider and support operations carry no wildcard authority

#### Scenario: Expired support elevation and an unauthenticated provider callback each fail their own contract (BP-BLUEPRINT-0421-AC-001 / BP-BLUEPRINT-0421-001)
*   **Given** a support elevation past its expiry
*   **And** a provider callback without raw authentication
*   **When** each is invoked
*   **Then** the support call is refused as expired with its distinct code
*   **And** the callback is rejected by its secret or signature check
*   **And** neither inherits a public or platform wildcard
*   **And** a support elevation with no expiry cannot be created

---

### US-82.6 — Local presence, transport trust and distribution metadata manufacture no server authority

#### Scenario: Local presence, transport trust, device risk and distribution metadata manufacture no server authority (BP-NATIVE-SECURITY-AC-001 / BP-NATIVE-LOCAL-AUTH-001)
*   **Given** the native target-artifact matrix: certificate chain valid and invalid, biometric unavailable, failed, cancelled, locked out and factor changed, rooted and not rooted, wrong channel, update rollback, first install offline
*   **And** the portal-only profile marks these controls N/A with a receipt
*   **When** each state attempts a server effect or a telemetry event
*   **Then** every non-success state follows the named accessible provider-backed alternative or leaves the operation unavailable
*   **And** no state creates server authority, telemetry permission or availability
*   **And** local unsynced data is held sealed and never replayed as authority

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPB-SECURITY-PRINCIPAL-THREAT.json`. The graph write-path set is closed: D3 and D4 anchors are cases to be added to the nearest declared spec file, and a new source file outside the declared paths needs a graph amendment rather than an ad hoc file. State: `trace` = requirement-trace specification case; `new` = case to be authored in the declared file. No anchor reuses an existing test: a reused test must already prove its full AC at the right surface, and the nearby existing tests prove only adjacent behaviour, so they are listed below the table as regression guards, never as AC evidence.

| Scenario | Task | Requirement | AC | Executable anchor | State |
|----------|------|-------------|----|-------------------|-------|
| Approved security draft heading without journey evidence confers nothing | D1 | `BP-BLUEPRINT-0416-001` | `BP-BLUEPRINT-0416-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Health-data journey on a shared device without an inventory is caught before admission | D1 | `BP-BLUEPRINT-0417-001` | `BP-BLUEPRINT-0417-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Valid TLS, RLS and signed URL do not authorize the wrong principal or resource | D1 | `BP-BLUEPRINT-0418-001` | `BP-BLUEPRINT-0418-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Local biometric unlock with an expired server elevation still denies the elevated operation | D1 | `BP-BLUEPRINT-0419-001` | `BP-BLUEPRINT-0419-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Cached admin rank does not survive revocation of the exact leaf or resource grant | D1 | `BP-BLUEPRINT-0420-001` | `BP-BLUEPRINT-0420-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Expired support elevation and an unauthenticated provider callback each fail their own contract | D1 | `BP-BLUEPRINT-0421-001` | `BP-BLUEPRINT-0421-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Local presence, transport trust, device risk and distribution metadata manufacture no server authority | D1 | `BP-NATIVE-LOCAL-AUTH-001` | `BP-NATIVE-SECURITY-AC-001` | `SPEC-CASE requirement-trace` | trace |
| Approved security draft heading without journey evidence confers nothing | D2 | `BP-BLUEPRINT-0416-001` | `BP-BLUEPRINT-0416-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-policy-helper.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT policy BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing` | new |
| Health-data journey on a shared device without an inventory is caught before admission | D2 | `BP-BLUEPRINT-0417-001` | `BP-BLUEPRINT-0417-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-policy-helper.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT policy BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission` | new |
| Valid TLS, RLS and signed URL do not authorize the wrong principal or resource | D2 | `BP-BLUEPRINT-0418-001` | `BP-BLUEPRINT-0418-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-policy-helper.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT policy BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource` | new |
| Local biometric unlock with an expired server elevation still denies the elevated operation | D2 | `BP-BLUEPRINT-0419-001` | `BP-BLUEPRINT-0419-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-policy-helper.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT policy BP-BLUEPRINT-0419-AC-001 Local biometric unlock with an expired server elevation still denies the elevated operation` | new |
| Cached admin rank does not survive revocation of the exact leaf or resource grant | D2 | `BP-BLUEPRINT-0420-001` | `BP-BLUEPRINT-0420-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-policy-helper.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT policy BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant` | new |
| Expired support elevation and an unauthenticated provider callback each fail their own contract | D2 | `BP-BLUEPRINT-0421-001` | `BP-BLUEPRINT-0421-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-policy-helper.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT policy BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract` | new |
| Local presence, transport trust, device risk and distribution metadata manufacture no server authority | D2 | `BP-NATIVE-LOCAL-AUTH-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-policy-helper.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT policy BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority` | new |
| Approved security draft heading without journey evidence confers nothing | D3 | `BP-BLUEPRINT-0416-001` | `BP-BLUEPRINT-0416-AC-001` | `JEST-CASE backend/src/auth/permission-check.policy.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT domain BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing` | new |
| Health-data journey on a shared device without an inventory is caught before admission | D3 | `BP-BLUEPRINT-0417-001` | `BP-BLUEPRINT-0417-AC-001` | `JEST-CASE backend/src/auth/permission-check.policy.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT domain BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission` | new |
| Valid TLS, RLS and signed URL do not authorize the wrong principal or resource | D3 | `BP-BLUEPRINT-0418-001` | `BP-BLUEPRINT-0418-AC-001` | `JEST-CASE backend/src/auth/roles-guard-cross-tenant-resource-target.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT domain BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource` | new |
| Local biometric unlock with an expired server elevation still denies the elevated operation | D3 | `BP-BLUEPRINT-0419-001` | `BP-BLUEPRINT-0419-AC-001` | `JEST-CASE backend/src/auth/auth-reauth.integration.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT domain BP-BLUEPRINT-0419-AC-001 Local biometric unlock with an expired server elevation still denies the elevated operation` | new |
| Cached admin rank does not survive revocation of the exact leaf or resource grant | D3 | `BP-BLUEPRINT-0420-001` | `BP-BLUEPRINT-0420-AC-001` | `JEST-CASE backend/src/auth/roles.guard.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT domain BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant` | new |
| Expired support elevation and an unauthenticated provider callback each fail their own contract | D3 | `BP-BLUEPRINT-0421-001` | `BP-BLUEPRINT-0421-AC-001` | `JEST-CASE backend/src/auth/impersonation.service.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT domain BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract` | new |
| Local presence, transport trust, device risk and distribution metadata manufacture no server authority | D3 | `BP-NATIVE-LOCAL-AUTH-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/auth/supabase.strategy.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT domain BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority` | new |
| Approved security draft heading without journey evidence confers nothing | D4 | `BP-BLUEPRINT-0416-001` | `BP-BLUEPRINT-0416-AC-001` | `JEST-CASE backend/src/auth/roles-permissions.controller.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT surface BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing` | new |
| Health-data journey on a shared device without an inventory is caught before admission | D4 | `BP-BLUEPRINT-0417-001` | `BP-BLUEPRINT-0417-AC-001` | `JEST-CASE backend/src/auth/roles-permissions.controller.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT surface BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission` | new |
| Valid TLS, RLS and signed URL do not authorize the wrong principal or resource | D4 | `BP-BLUEPRINT-0418-001` | `BP-BLUEPRINT-0418-AC-001` | `JEST-CASE backend/src/auth/roles.controller.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT surface BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource` | new |
| Local biometric unlock with an expired server elevation still denies the elevated operation | D4 | `BP-BLUEPRINT-0419-001` | `BP-BLUEPRINT-0419-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT surface BP-BLUEPRINT-0419-AC-001 Local biometric unlock with an expired server elevation still denies the elevated operation` | new |
| Cached admin rank does not survive revocation of the exact leaf or resource grant | D4 | `BP-BLUEPRINT-0420-001` | `BP-BLUEPRINT-0420-AC-001` | `JEST-CASE backend/src/auth/auth-permission-organization-scope.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT surface BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant` | new |
| Expired support elevation and an unauthenticated provider callback each fail their own contract | D4 | `BP-BLUEPRINT-0421-001` | `BP-BLUEPRINT-0421-AC-001` | `JEST-CASE backend/src/auth/auth-hook.controller.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT surface BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract` | new |
| Local presence, transport trust, device risk and distribution metadata manufacture no server authority | D4 | `BP-NATIVE-LOCAL-AUTH-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/auth/auth-session.controller.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT surface BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority` | new |
| Approved security draft heading without journey evidence confers nothing | D5 | `BP-BLUEPRINT-0416-001` | `BP-BLUEPRINT-0416-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-acceptance.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT acceptance BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing` | new |
| Health-data journey on a shared device without an inventory is caught before admission | D5 | `BP-BLUEPRINT-0417-001` | `BP-BLUEPRINT-0417-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-acceptance.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT acceptance BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission` | new |
| Valid TLS, RLS and signed URL do not authorize the wrong principal or resource | D5 | `BP-BLUEPRINT-0418-001` | `BP-BLUEPRINT-0418-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-acceptance.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT acceptance BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource` | new |
| Local biometric unlock with an expired server elevation still denies the elevated operation | D5 | `BP-BLUEPRINT-0419-001` | `BP-BLUEPRINT-0419-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-acceptance.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT acceptance BP-BLUEPRINT-0419-AC-001 Local biometric unlock with an expired server elevation still denies the elevated operation` | new |
| Cached admin rank does not survive revocation of the exact leaf or resource grant | D5 | `BP-BLUEPRINT-0420-001` | `BP-BLUEPRINT-0420-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-acceptance.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT acceptance BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant` | new |
| Expired support elevation and an unauthenticated provider callback each fail their own contract | D5 | `BP-BLUEPRINT-0421-001` | `BP-BLUEPRINT-0421-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-acceptance.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT acceptance BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract` | new |
| Local presence, transport trust, device risk and distribution metadata manufacture no server authority | D5 | `BP-NATIVE-LOCAL-AUTH-001` | `BP-NATIVE-SECURITY-AC-001` | `JEST-CASE backend/src/common/graph-security-principal-threat-acceptance.spec.ts::BPB-SECURITY-PRINCIPAL-THREAT acceptance BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority` | new |

**Adjacent existing tests (regression guards that must stay green; not anchors, because none proves its full AC):**

- D3 `BP-BLUEPRINT-0418-AC-001`: `JEST-CASE backend/src/auth/roles-guard-cross-tenant-resource-target.spec.ts::RolesGuard explicit cross-tenant resource targets denies a tenant-scoped platform role targeting a different tenant`
- D3 `BP-BLUEPRINT-0419-AC-001`: `JEST-CASE backend/src/auth/auth-reauth.integration.spec.ts::POST /auth/identity/:userId/reauth proof contract rejects an expired password proof without stamping freshness`
- D3 `BP-BLUEPRINT-0421-AC-001`: `JEST-CASE backend/src/auth/impersonation.service.spec.ts::ImpersonationService logImpersonationAction should throw ForbiddenException when session expired`
- D4 `BP-BLUEPRINT-0418-AC-001`: `JEST-CASE backend/src/auth/roles.controller.spec.ts::RolesController updateRoleContext 404s a cross-tenant id (count 0)`
- D4 `BP-BLUEPRINT-0419-AC-001`: `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::MfaPolicyGuard blocks a password-only bearer despite historical MFA enrollment`
- D4 `BP-BLUEPRINT-0421-AC-001`: `JEST-CASE backend/src/auth/auth-hook.controller.spec.ts::AuthHookController AuthHookSecretGuard rejects a wrong or missing bearer`

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 82 (BPB-SECURITY-PRINCIPAL-THREAT) from @features/feature-82-security-principal-threat.md on branch `feature/82-security-principal-threat` (start from current `dev`; short-lived feature branch; PR to `dev` only).

Read first: CLAUDE.md, docs/architecture/MASTERPIECE_WORKFLOW.md, docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (clauses cited above), docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md and this file's Release Status section.

Layer order (graph packages): D1 specification trace -> D2 pure policy helper + its spec -> D3 backend operations, DTOs (class-validator), Swagger, migrations, generated-contract refresh -> D4 portal / native surfaces and controller contract tests -> D5 acceptance spec that exercises every scenario end to end.
Map every Gherkin scenario to its anchors in the Test Coverage Map and the machine-readable twin features/anchors/BPB-SECURITY-PRINCIPAL-THREAT.json; every anchor must exist under exactly that file and full name. Write each test first, watch it fail, then implement.
Edit only the files declared in the task write_paths. Never hand-edit generated files or supabase/config.toml. Route all business data through NestJS; predicate tenant, school and resource scope explicitly on every Prisma query (service_role bypasses RLS). Keep god-file caps (services 200 lines, controllers 150).
Verification: check `docker info`, then `node scripts/canonical-backend-verification.mjs run` followed immediately by `check`; run `bash scripts/ci-local-gates.sh`; prove each new guard with a mutation (revert, fail, restore, pass).
If routes, payloads, schema or product rules change, update the OpenAPI export, docs/architecture references and the living reference in the same PR.
Complete the Definition of Done. Do not implement behaviour that is not in this spec; where this spec says OPEN, stop at the decision id and ask the owner.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-SECURITY-PRINCIPAL-THREAT.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-SECURITY-PRINCIPAL-THREAT`: `backend/src/auth/security-principal-threat.controller.ts`, `backend/src/auth/security-principal-threat.helper.ts`, `backend/src/auth/dto/security-principal-threat.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (`CANONICAL-SPECIFICATION-V1` for D1, `CANONICAL-BACKEND-V1` for D2/D4/D5, `CANONICAL-MULTISURFACE-V1` for D3)
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated through the pinned scripts (`cd backend && npm run swagger:export`), whole diff reviewed
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school leaf, wrong resource, stale role rank, revoked grant)
- [ ] UX states + accessibility verified (loading, empty, error, denied, conflict, offline/online-only); docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated; no claim beyond the Release Status section

---

## Out of Scope

- Device-risk (root/jailbreak) detection and the no-telemetry rule detail (feature 81 and feature 83).
- Credential ceremonies, password policy, recovery and invitation flows themselves (the auth and web-native-credentials lanes: `BPA-AUTH-CEREMONIES`, `BPA-WEB-NATIVE-CREDENTIALS`).
- Head-teacher (school principal) approval, grade-release and HOD workflows in `backend/src/principal/**` (unchanged, not authentication).
- Native secure-storage adapter, certificate pinning and forced-update activation (disabled until accepted ADRs).
- The operation catalogue and signed release profile mechanics (ADR-007 lanes).
- Provider-specific callback implementations (payment, SMS) beyond the generic contract rule.
- Passkey and OAuth sign-in rows (disabled in FIRST_SCHOOL_PORTAL_V1 list C).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 |
|------|----------------------------------|
| `BP-BLUEPRINT-0416-001` to `0421-001` | `FULL_SCOPE_PROPOSAL_UNAPPROVED` control prerequisites: no row of their own is enabled, but their evidence is the engineering contract that the list A rows `BP-PRINCIPAL-BIND-001`, `BP-SESSION-*` and `BP-GRANT-*` depend on. |
| `BP-NATIVE-LOCAL-AUTH-001`, `BP-NATIVE-SECURITY-AC-001` | Pilot-template control prerequisite and N/A candidate for a portal-only profile; needs its N/A decision receipt (LB-06-K11). |
| Waiting on owners | Receipt R1 that makes the DECIDED OWNER-IDENTITY-001 / LB-06-F08 MFA rows effective, TRUST-R1 and TRUST-R2 (ADR-007 acceptance), native threat-model ADR, support-elevation duration and alert thresholds (OWNER-OPS-001). |
| Known code gaps to close before go-live | Null-expiry impersonation; pending `session_reauth_proofs` migration; transitional browser session. |
| Support impersonation routes | Not listed in FIRST_SCHOOL_PORTAL_V1: absent or denied by release admission; enabling them needs a profile row plus the OWNER-OPS-001 duration and approval decision. |
| Post-launch | Native profile, passkeys, OAuth, certificate pinning. |

Allowed claim: none beyond "specified".

**Activation blockers from the register (generated).** 7 of the 7 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

**Guiding question:** if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answer below is conditional on the owner actions named in Release Status; nothing here may be called FIXED-NOT-LIVE without a named owner action.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**
- The seven ac_map entries were mapped from `PRODUCT_SPEC.md`; BLUEPRINT.md spans 3299, 3309, 3318, 3343, 3351 and 3365 are `ACCEPTED`; `BP-NATIVE-SECURITY-AC-001` was read at its definition in the native security table.
- The live auth, BFF session, MFA, reauth, tenant-active and impersonation code was read and sampled by existing test names to separate present behaviour from required behaviour; one real gap (null-expiry impersonation) and one name collision (head-teacher `principal` module) were found and recorded.
- Honest limit: owner decisions OWNER-IDENTITY-001 and LB-06-K11 are agent-decided under delegation, not independently reviewed.

**Falsifiers - evidence that would prove this specification wrong:**
- A boundary test shows a case where valid TLS, RLS or a signed URL alone authorised a wrong-principal request: the boundary list is incomplete.
- A shipped operation is reachable with no capability owner: the admission rule is not fail-closed.
- A native decision accepts local presence as a server MFA input under an accepted cryptographic contract: FR-006 and FR-012 need that explicit exception.
- Support needs a standing platform wildcard for an urgent case: the time-bound rule needs a reviewed exception path with owner and expiry.
- ADR-007 is rejected or changed at TRUST-R2: the admission mechanism changes.

### 2. Implementation conformance

Traceability chain (requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement and AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|---|---|---|---|---|---|
| `BP-BLUEPRINT-0416-001` / `0416-AC-001`; `0417-001` / `0417-AC-001` | INV-AUTHZ-011, INV-AUTHZ-028, ADR-007 | D2 `evaluateJourneyAdmission`, release admission guard | journey-inventory cases (present, absent, stale) | `release_admission_refusals_total` | Add inventory, re-review, re-admit |
| `BP-BLUEPRINT-0418-001` / `0418-AC-001` | ADR-005, ADR-006 | `roles.guard.ts` and scope helpers; BFF store | cross-tenant and wrong-resource denials with mutation proof | `authz_denials_total{reason}` | Revoke sessions, rotate keys |
| `BP-BLUEPRINT-0419-001` / `0419-AC-001` | INV-SEC-011, OWNER-IDENTITY-001 | `mfa-policy.guard.ts`, `recent-reauth.guard.ts` | expired-elevation and password-only-bearer cases | `step_up_required_total` | Re-authenticate; revoke session |
| `BP-BLUEPRINT-0420-001` / `0420-AC-001` | INV-AUTHZ-017, INV-AUTHZ-022 | authorization snapshot in the guard | revoked-grant-with-cached-rank cases | `authz_denials_total` | Revoke and re-issue grant |
| `BP-BLUEPRINT-0421-001` / `0421-AC-001` | INV-TENANCY-007, OWNER-IDENTITY-001 | impersonation service and migration; auth-hook guard | expired elevation + unauthenticated callback cases | `elevation_expired_total`, `callback_rejected_total` | End session; rotate hook secret |
| `BP-NATIVE-LOCAL-AUTH-001` / `BP-NATIVE-SECURITY-AC-001` | LB-06-K11 (N/A receipt), native threat-model ADR (pending) | D2 `localPresenceGrantsNothing`, `nativeSignalAuthority` | D2/D5 matrix; device tests when the native profile opens | n/a in release 1 | Native profile stays disabled |

**Detect:** the denial-reason metrics, the release-admission refusal counter, the impersonation-without-expiry alert, callback rejection bursts and the pending-migration check on `session_reauth_proofs`.

**Contain:** release manifest rows (operation disabled), session revocation for a principal, ending an elevation, rotating the auth-hook secret, tenant restriction.

**Reverse:** Vercel rollback; constraint-relaxation migration for the expiry column; re-issue of grants; no data loss path.

A disabled profile row, release guard or kill switch contains current risk but is not conformance evidence for the code behind it: dormant admitted code stays in audit scope until independently verified, removed from the artifact or placed out of scope by an authorised disposition (current-impact versus activation reachability).

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | 35 anchors exist; impersonation expiry migration and guards in code. |
| VERIFIED | Canonical backend battery green; the `session_reauth_proofs` migration is applied so step-up cases are conformance evidence, not pending. |
| CODE-CONVERGED | Zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H across the auth paths. |
| RELEASE-READY | ADR-007 accepted (TRUST-R2), admission guard live, N/A native receipts recorded, MFA decision for operator and administrator applied. |
| PRODUCTION-COMPLETE | Observation window with no cross-tenant disclosure, no unowned elevation and denial metrics within expected bounds. |

**Owned follow-ups:**
- Owner: OWNER-IDENTITY-001 answer on MFA; TRUST-R1 and TRUST-R2 receipts.
- Engineering: close the null-expiry gap and the transitional browser-session blocker before go-live; split `roles.guard.ts`.
- Post-launch: native threat-model ADR and native profile.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
