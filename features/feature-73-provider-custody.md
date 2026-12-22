# Feature: Provider Custody and Storage Integration Boundaries

**Feature ID:** 73
**BrightPath feature:** BPB-PROVIDER-CUSTODY
**Branch pattern:** `feature/73-provider-custody`
**Status:** Draft
**Created:** 2026-10-09
**Input:** NestJS alone owns delegated-provider OAuth state, PKCE, callbacks and tokens, the quarantine-to-usable storage lifecycle and the retained Edge Function boundary, and no provider is advertised or enabled because its name, SDK, secret placeholder or sandbox result exists
**Graph tasks:** PRODUCT-D1-BPB-PROVIDER-CUSTODY (spec) · PRODUCT-D2..D5-BPB-PROVIDER-CUSTODY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; PRODUCT-D3-BPA-DURABLE-PROCESS (before D4/D5); follow-on features [75 Provider money, messages and identity](feature-75-provider-money-messages-identity.md), [76 Provider webhook delivery](feature-76-provider-webhook-delivery.md) and [74 Provider data exchange](feature-74-provider-data-exchange.md) consume this feature's custody decision
**Related:** BP-BLUEPRINT-0444-001, BP-BLUEPRINT-0445-001, BP-BLUEPRINT-0446-001, BP-BLUEPRINT-0447-001, BP-INT-PROVIDER-001, BP-GATE-AC-001; CLAUDE.md rules 3, 4, 8, 9; ADR-005 (web session BFF), ADR-006, ADR-007 (proposed release authority); INV-SEC-004, INV-SEC-005, INV-CONC-003, INV-CONC-005, INV-STORAGE-001, INV-STORAGE-003, INV-CONTRACT-012, INV-AUTHZ-028, INV-TRUTH-028; OWNER-PROVIDER-001, OWNER-FILE-001; PROPOSED clause `INV-SEC-023` (reserved, not yet canonical)

---

## User Stories

### US-73.1: Backend-owned delegated OAuth
**As a** school administrator connecting a non-identity provider (a classroom, meeting or storage tool)
**I want** BrightPath's backend to start, verify and complete the OAuth ceremony and keep the tokens
**So that** no browser script, other browser, other user or replayed link can obtain or reuse my provider credential

**Priority:** P1
**Independent test:** Replay an issued OAuth `state` from a second browser, a second principal and a changed redirect; each exchange is refused and no response body or script-readable storage contains a provider token
**Acceptance scenarios:** see US-73.1 under Acceptance Criteria

### US-73.2: Remove unsafe browser OAuth and Bearer branches
**As a** security reviewer
**I want** every browser-built provider authorization URL and every browser Bearer call to a provider business API replaced by a server-bound path
**So that** the Google Classroom, Microsoft Teams and Zoom prototypes can never be re-enabled by returning a token to the page

**Priority:** P1
**Independent test:** A repository search of the delegated-OAuth path finds no authorization URL construction and no `Authorization: Bearer` provider call in portal code, and the sync endpoint does not accept browser-fetched provider payloads as truth
**Acceptance scenarios:** see US-73.2 under Acceptance Criteria

### US-73.3: Quarantine-first storage lifecycle
**As a** school staff member attaching a file
**I want** an upload to become usable only after its exact confirmed bytes are promoted from quarantine
**So that** an overwritten or substituted object can never be scanned, attached or read as if it were the approved one

**Priority:** P1
**Independent test:** Confirm valid bytes, overwrite the staging object, then request scan and attachment; only the independently proved immutable promoted version can become usable
**Acceptance scenarios:** see US-73.3 under Acceptance Criteria

### US-73.4: Retained Edge Functions are backend-owned and result-checked
**As an** operator
**I want** every retained Edge Function to have a named caller, a release ID and checked `{ data, error }` results
**So that** a resolved Supabase failure is retained and reported, never turned into success

**Priority:** P1
**Independent test:** A stubbed Supabase client resolves a write with `{ error }` and no exception; the operation reports failure and keeps the row for retry
**Acceptance scenarios:** see US-73.4 under Acceptance Criteria

### US-73.5: A provider name is a candidate, not support
**As a** platform owner
**I want** a provider to be advertised and enabled only through a versioned, exact country/currency/account/operation decision with current evidence
**So that** an SDK, a settings entry, a sandbox pass or a brand never implies availability, and one approved operation never admits another

**Priority:** P1
**Independent test:** Name a provider in settings with no current contract: it stays a candidate with no advertised operation; approve one M-Pesa collection: an Airtel, MTN, card, payout or other-currency operation stays denied
**Acceptance scenarios:** see US-73.5 under Acceptance Criteria

### US-73.6: Evidence loss degrades one capability, not the platform
**As a** school administrator
**I want** missing, expired, contradictory, sandbox-only or revoked provider evidence to stop only the dependent capability
**So that** unrelated safe capabilities and the containment path for an already started effect keep working

**Priority:** P2
**Independent test:** Expire one provider callback contract: new effects for that operation are refused, a separately valid provider still works, and reconciliation of an already initiated effect remains reachable at least privilege
**Acceptance scenarios:** see US-73.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0444-001): NestJS MUST create a single-use, time-bounded OAuth start record bound to the principal, tenant, provider account, purpose, exact redirect and return browser, and MUST generate and verify `state`, nonce where applicable and PKCE per the accepted provider contract.
- **FR-002** (BP-BLUEPRINT-0444-001): NestJS MUST own callback handling and code exchange; a callback whose start record is missing, consumed, expired or bound to a different principal, tenant, browser or redirect MUST be refused before any provider call.
- **FR-003** (BP-BLUEPRINT-0444-001): Access and refresh tokens MUST be stored only server-side, encrypted, and MUST NOT appear in any API response, redirect URL, cookie readable by script, log or error body; business reads and effects MUST run through an independently gated backend operation.
- **FR-004** (BP-BLUEPRINT-0444-001): A provider that genuinely requires a browser SDK or public capability MUST NOT be accommodated by widening FR-003; it requires a separate accepted contract naming its minimum authority, origin, lifetime, effect and recovery boundary.
- **FR-005** (BP-BLUEPRINT-0445-001): Browser-built authorization URLs and direct browser `Bearer` calls to provider business APIs MUST be removed from the Google Classroom, Microsoft Teams and Zoom paths and MUST NOT be reintroduced by returning a token to the client.
- **FR-006** (BP-BLUEPRINT-0445-001): Until FR-001 to FR-003 are proven, the prototype integrations MUST stay unavailable and undiscoverable in release at the authoritative server boundary, not only hidden in navigation.
- **FR-007** (BP-BLUEPRINT-0445-001): The reserved clause `INV-SEC-023` (non-identity delegated-OAuth ceremony) MUST be written as a falsifiable canonical invariant in `PLATFORM_INVARIANTS_SPEC.md`, before or in the same change as the implementation.
- **FR-008** (BP-BLUEPRINT-0446-001): Storage upload MUST follow reservation, byte transfer, confirmation of the exact provider object/version/bytes/type into quarantine only, a separately authorized scan to `USABLE` or `REJECTED`, and a separately authorized attachment of a usable object.
- **FR-009** (BP-BLUEPRINT-0446-001): Capability replay or staging overwrite MUST leave the object quarantined; only an independently proved immutable-byte promotion MAY become usable. Resumable/TUS transfer MUST stay unavailable while `API-FILE-002` is open.
- **FR-010** (BP-BLUEPRINT-0446-001): Download MUST recheck current authority; no path recalls buffered, in-flight or delivered bytes, and the residual lifetime of any read capability MUST be explicit.
- **FR-011** (BP-BLUEPRINT-0447-001): A retained Edge Function MUST have a stable release ID, an explicit caller set limited to the backend and named providers, tenant and effect gates, and MUST NOT be a client business-data shortcut.
- **FR-012** (BP-BLUEPRINT-0447-001): Every Edge Function and backend Supabase call MUST inspect the resolved `{ data, error }` result; an unchecked write whose loss leaves money, authentication or entitlement state inconsistent MUST fail the operation and retain the failure.
- **FR-013** (BP-INT-PROVIDER-001): A versioned country/currency/provider/capability matrix MUST name, for every enabled external provider, the merchant/account owner, supported operation, credential custody, callback authority, money semantics, limits, cost owner, sandbox/live status, health signal, disable control and reconciliation/runbook.
- **FR-014** (BP-INT-PROVIDER-001): Missing, expired, contradictory, sandbox-only, unhealthy or unverified evidence, revoked or compromised credentials, stale authority, provider/account mismatch, configuration drift or failed audit-receipt retention MUST prevent only the dependent capability from enabling or starting new effects, and MUST leave unrelated safe capabilities and the least-privileged reconciliation/containment path for an already initiated effect available (BP-GATE-AC-001).
- **FR-015** (BP-INT-PROVIDER-001): An unapproved factor, channel or specialist operation MUST be unreachable by direct invocation and UI discovery despite an installed SDK, mock or route (BP-BLUEPRINT-0019-R01-AC-001).
- **FR-016** (BP-INT-PROVIDER-001): A sandbox merchant, wrong product version, mismatched currency or expired callback contract MUST prevent that provider operation while a separately valid provider remains available (BP-BLUEPRINT-0260-R01-AC-001).
- **FR-017** (BP-INT-PROVIDER-001): An SMS account with expired pricing or an unsupported purpose MUST NOT dispatch, email's separate admitted contract MUST remain usable, and only official integration paths MAY be used (BP-BLUEPRINT-0289-R02-AC-001).
- **FR-018** (BP-INT-PROVIDER-001): Payment brands MUST NOT substitute for exact operation proof: M-Pesa sandbox success MUST NOT enable live MTN MoMo or another currency, and wrong merchant/account or incomplete refund/reconciliation authority MUST deny the dependent operation (BP-BLUEPRINT-0343-R01-AC-001, BP-BLUEPRINT-0448-AC-001).
- **FR-019** (BP-INT-PROVIDER-001): A provider named in settings without a current target account contract and evidence MUST remain a candidate with no advertised supported operation (BP-BLUEPRINT-0441-AC-001).
- **FR-020** (BP-INT-PROVIDER-001): A change of account, currency, signing key or API version MUST invalidate that operation's decision and its dependent evidence until the exact matrix is revalidated (BP-BLUEPRINT-0442-AC-001).
- **FR-021** (BP-INT-PROVIDER-001): A sandbox PASS, installed SDK or secret placeholder MUST NOT yield a production `ENABLED` status or effect; no operation MAY claim production `ENABLED` while ADR-007 is proposed and its release-manifest enforcer is absent (BP-BLUEPRINT-0443-R01-AC-001).
- **FR-022** (BP-INT-PROVIDER-001): While no published operation reads a provider's configuration state, the portal MUST treat that state as unknown and not available, MUST send no request, and MUST NOT report the provider as configured or as not configured. *Verified by:* `apps/portal/src/tests/bindings-1/`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0444-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0445-001`, `BP-BLUEPRINT-0446-001`, `BP-BLUEPRINT-0447-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-INT-PROVIDER-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |

---

## Assumptions

- The first-school profile `FIRST_SCHOOL_PORTAL_V1` enables no non-identity OAuth integration, no payment provider, no SMS/WhatsApp/push provider and no portal upload (profile sections 3C, 8; OWNER-PROVIDER-001 option A; OWNER-FILE-001 option A). This feature builds and proves the boundaries so that later profiles can enable an operation without redesign; it enables nothing itself.
- All 54 countries are a reach objective. Named providers (Google Classroom, Microsoft Teams, Zoom, M-Pesa, Airtel Money, MTN MoMo, Stripe, Resend, Africa's Talking) are candidates only.
- The D2 deliverable is a pure, fail-closed decision helper (`backend/src/common/graph-provider-custody-policy-helper.ts`); D3 wires it into the integrations and files modules; D4 aligns the portal and API contract; D5 adds the end-to-end acceptance spec.
- Identity OAuth (sign-in with Google through Supabase Auth) is a different ceremony governed by ADR-005 and `BP-IDENTITY-OAUTH-001` (disabled in V1); it is not the subject of FR-001 to FR-007.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: `POST /integrations/credentials`, `POST /integrations/test/:type`, `GET /integrations`, `PATCH /integrations/:id`, `POST /integrations/google-classroom/sync`, `GET /integrations/provider/:provider` (a secret-free projection), `GET /integrations/country-config/:tenantId`, `POST /files/upload-url`, `POST /files/confirm`, `GET|DELETE /files/:id` and the internal `GET /internal/cron/file-purge` exist; no OAuth start or callback endpoint exists. The `file_upload_intents` migration is referenced by tests as pending and not deployed. The browser-built authorization URLs and browser `Bearer` provider calls live in the portal files `apps/portal/src/integrations/google-classroom/ClassroomSync.tsx`, `teams/TeamsIntegration.tsx` and `zoom/ZoomIntegration.tsx` and in the helpers `fetchGoogleCourses` and `fetchGoogleGrades` of `apps/portal/src/lib/api/integrations.ts`; none of those files is in the declared D3/D4 write paths (the only declared portal file is `apps/portal/src/pages/integrations/GoogleSSOSetup.tsx`).

## Edge Cases

- `state` presented twice, concurrently: exactly one exchange wins; the loser is refused without calling the provider (single-use, atomic consume).
- Start record expired between the redirect and the callback; callback arrives after the principal's grant was revoked: refuse and surface a typed, identity-opaque error.
- Provider returns a different account, scope or tenant than the start record named: discard the code, store nothing, record a denial.
- Refresh token revoked at the provider: the integration moves to a re-authorization state; no stale token is replayed; unrelated integrations are unaffected.
- Storage object overwritten after confirmation, after scan, or between scan and attach: promotion is bound to the confirmed version/hash; any mismatch re-quarantines.
- Storage listing, `getPublicUrl` or delete resolves `{ error }`: the file is not registered, not purged and not reported as succeeded.
- Provider entry exists with an expired contract and in-flight effects: new effects are refused; reconciliation continues at least privilege.
- Provider key/version rotated mid-flight: the decision is invalidated; a delayed effect revalidates before dispatch.
- Browser SDK genuinely required by a provider: stays unavailable until its separate contract is accepted (FR-004).
- A school-scoped role calls the credentials or test endpoints: refused before any credential read (existing behavior to preserve).

## Success Criteria

- **SC-001**: Every Gherkin scenario below has at least one executable anchor in the Test Coverage Map and every ac_map entry of D1 to D5 is covered.
- **SC-002**: A replayed OAuth `state` under a different browser, principal or redirect is refused in 100 percent of the negative test matrix, and a scripted search of portal build output and API responses finds zero provider access or refresh tokens.
- **SC-003**: A repository search of the delegated-OAuth path returns zero browser-constructed authorization URLs and zero browser `Bearer` provider calls.
- **SC-004**: After a staging overwrite, zero objects reach `USABLE` unless their promoted hash equals the confirmed hash.
- **SC-005**: For every retained Edge Function and every Supabase write on a money, authentication or entitlement path, a resolved `{ error }` produces a failed, retained operation in a test.
- **SC-006**: With zero current provider decisions, the country-config and integration list endpoints advertise zero supported operations, and each of the nine BP-INT-PROVIDER-001 negative scenarios denies the dependent operation while an unrelated provider fixture still succeeds.

---

## Data Ownership & Isolation

The OAuth start record, provider tokens, provider-decision rows and file lifecycle rows are tenant-scoped; provider-decision catalogue rows that describe a platform-level provider/product/version are a control-plane class with server-derived scope.

| Rule | Requirement |
|------|-------------|
| **Tenant scope** | Every start record, token row, integration row, provider decision and file row carries `tenant_id` and, where the integration is school-specific, the ADR-006 leaf school; every backend query predicates both because Prisma runs as `service_role` and bypasses RLS (CLAUDE.md rule 8). |
| **Principal binding** | A start record names the initiating principal; only that principal in that browser session can complete it. Authority is re-derived from the current principal at callback, never trusted from the `state` payload. |
| **Roles and capabilities** | Connect, disconnect, test and sync require explicit capabilities (today `ADMIN`, `PRINCIPAL` and `PLATFORM_ADMIN`; teachers MAY trigger a sync only where a catalogue operation grants it). Role rank never grants authority (INV-AUTHZ-001). School-scoped roles cannot replace tenant-level credentials. |
| **Delegation ceiling** | An administrator cannot connect a provider account the tenant's entitlement or release profile does not admit; a connection grants BrightPath no more than the scopes named in the provider decision. |
| **Secret custody** | Provider secrets are write-only through the API: reads return `is_configured` and metadata only; get/store Edge Functions return the same redacted projection. |
| **File scope** | A file row is reachable only by tenant plus uploader/relationship rules; cross-tenant access answers 404, never 403 (resource opacity). |
| **Control plane** | The provider/product/version catalogue is a closed class reviewed independently; a tenant cannot select or edit it. |

---

## Key Entities

- **OAuthStartRecord**: single-use, expiring record binding principal, tenant, school, provider account, purpose, exact redirect, return browser, hashed `state`, nonce and PKCE verifier reference.
- **ProviderConnection**: tenant integration row holding encrypted token material, granted scopes, environment (`sandbox` or `live`), status and last verification receipt.
- **ProviderOperationDecision**: versioned record for one exact country/currency/provider/product/API version/account/operation, with custody, callback authority, limits, cost owner, health signal, disable control, runbook and evidence digests (BP-SPAN-0694).
- **FileObjectVersion**: quarantined, scanned, promoted or rejected immutable object version with confirmed hash, size, detected type and capability state.
- **EdgeFunctionRegistration**: stable release ID, allowed callers, tenant/effect gates and result-check status for each retained Edge Function.
- **ProviderCustodyDecision** (D2 helper output): allow, deny-with-reason or pending, with the evidence cited.

---

## API Requirements

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `POST` | `/integrations/oauth/:provider/start` (proposed) | Yes, connect capability | Create the start record; return only the provider authorization redirect |
| `GET` | `/integrations/oauth/callback` (proposed) | Browser, state-bound | Verify state/PKCE, exchange the code, store tokens, redirect to a fixed portal route |
| `GET` | `/integrations`, `/integrations/provider/:provider` | Yes | Secret-free projection: `is_configured`, environment, status, advertised operations |
| `PATCH` | `/integrations/:id` | Yes | Enable or disable an owned integration; denied when no current decision exists |
| `POST` | `/integrations/credentials`, `/integrations/test/:type` | Yes, tenant-level role | Existing write-only credential store and connection test; unchanged contracts, evidence-gated |
| `POST` | `/integrations/google-classroom/sync` | Yes | Server-side sync using the stored token; no browser-fetched payload is trusted |
| `GET` | `/integrations/country-config/:tenantId` | Yes | Advertise only operations with a current decision; path parameter never overrides `req.user` |
| `POST` | `/files/upload-url`, `/files/confirm` | Yes | Reservation and quarantine-only confirmation bound to a caller intent |
| `GET`/`DELETE` | `/files/:id` | Yes | Authority-rechecked read; recoverable delete |
| `GET` | `/internal/cron/file-purge` | Cron secret | Purge sweep; reports failure when any purge fails |

All new operations need a validated class-validator DTO, Swagger decorators, a regenerated `backend/openapi.json` and regenerated TypeScript and Dart projections. List endpoints page at 100 or fewer. OAuth start is rate limited per principal and tenant. Start and callback are not idempotent replays: a repeated callback with a consumed state returns the same typed refusal. Mutations carry the declared durable idempotency contract. Error codes: `OAUTH_STATE_INVALID` (400, identity-opaque), `PROVIDER_OPERATION_NOT_ADMITTED` (403), `PROVIDER_EVIDENCE_STALE` (409), `FILE_NOT_USABLE` (409), `FILE_NOT_FOUND` (404). Authorization predicate: tenant plus school plus principal plus catalogue operation, evaluated server-side on every call.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

The portal is MUI v7. Native Flutter surfaces consume the generated Dart projection and never hold provider tokens.

### [View: Portal integrations settings]
- Lists each integration as `Not configured`, `Candidate (no approved contract)`, `Sandbox`, `Live`, `Needs re-authorization` or `Disabled by operator`. A candidate shows no connect or enable control.
- **Loading** skeleton; **empty** "No integrations are available for your school"; **error** MUI `Alert` with a retry; **denied** page for roles without the capability; **offline** banner with all controls disabled because the portal is online-only in V1.
- Connect opens the backend-issued redirect; the callback returns to a fixed route that reads status from the API, never from the URL. Disconnect asks for confirmation naming the effect.
- Accessibility: WCAG 2.2 AA, status chips carry text not colour only, focus returns to the triggering control after dialogs.

### [View: Google SSO setup page]
`apps/portal/src/pages/integrations/GoogleSSOSetup.tsx` currently calls provider sign-in directly from the browser. It is identity sign-in, not delegated OAuth; it stays unavailable in V1 and MUST NOT be repurposed as a delegated-integration entry point.

### [View: File attachment control]
Shows `Uploading`, `Awaiting safety check`, `Usable`, `Rejected`; an attachment control is enabled only for `Usable`. Not enabled in V1 (OWNER-FILE-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Changes are migrations only (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`), RLS enabled, `tenant_id` on every tenant-scoped table, reversible, and independent of hand-edited generated files.

| Table | Key columns | Rules |
|-------|-------------|-------|
| `integration_oauth_starts` | `id`, `tenant_id`, `organization_id` (ADR-006 leaf scope, nullable only for a tenant-level integration; never a legacy `school_id` column), `principal_id`, `provider`, `purpose`, `redirect_hash`, `state_hash`, `pkce_ref`, `browser_binding_hash`, `expires_at`, `consumed_at` | Unique `state_hash`; consume is a single conditional update; short TTL; purged after expiry |
| `integration_provider_decisions` | `id`, `tenant_id` (null only for control-plane catalogue class), `catalogue_operation_id`, `provider`, `product_version`, `country`, `currency`, `account_ref`, `environment`, `evidence_digest`, `valid_from`, `valid_to`, `status` | Closed status vocabulary; revalidation supersedes, never edits; a CHECK or trigger rejects a currency or account that differs from the operation's catalogue row |
| `integrations` (existing) | add `decision_id`, `token_version` | Tokens remain encrypted; column-level reads exclude secret columns |
| `file_upload_intents` (owned by feature 54, BPB-API-FILE-ISSUANCE; referenced by tests as pending) | `id`, `tenant_id`, `user_id`, `path`, `expected_hash`, `consumed_at` | Must be deployed before the quarantine lifecycle is claimed (INV-CONTRACT-008) |
| `files` (existing) | add `lifecycle_state`, `confirmed_hash`, `promoted_version` | State machine `RESERVED, QUARANTINED, USABLE, REJECTED`; transitions are separately authorized |

---

## Security, Privacy & Offline

- **Threats**: OAuth login CSRF and state replay, authorization-code injection, open-redirect abuse, token exfiltration through scripts, logs or error bodies, confused-deputy use of a stored token, staging-object substitution, SSRF through connection tests, provider brand spoofing, and silent swallowing of resolved Supabase errors.
- **PII and secrets**: provider tokens and signing keys are secret-bearing; file bytes may contain learner data. Logs carry correlation ids and decision ids, never tokens, authorization codes or file names with personal data (INV-SEC-005).
- **Audit events**: `integration.oauth.started`, `integration.oauth.completed`, `integration.oauth.refused`, `integration.enabled`, `integration.disabled`, `integration.decision.invalidated`, `file.quarantined`, `file.promoted`, `file.rejected`, each with actor, tenant, school, resource, outcome and correlation id, without secrets.
- **Authorization denials** are logged without leaking protected identifiers or payloads.
- **Transport**: provider calls and connection tests are SSRF-guarded (HTTPS, blocked private/link-local/metadata ranges after DNS resolution, no redirects).
- **Offline**: online-only. The OAuth ceremony, token exchange, provider calls and file promotion require connectivity and are never queued or replayed from the portal service worker or the Flutter outbox; no arbitrary HTTP mutation is stored. In V1 the portal keeps PWA mode off and shows an explicit offline state.
- **Recovery**: a compromised token is revoked by disconnecting the integration, which marks all dependent decisions invalid; a lost callback leaves the start record to expire; a purge failure keeps the row for the next sweep.

---

## Non-Functional Requirements

Thresholds below are proposed starting budgets. Per CLAUDE.md rule 7 the versioned values are profile evidence measured on a current, obtainable low-end Android device (2-3 GB RAM) over a constrained 3G profile and on the school's connection (LB-24, LB-33); this draft sets no measured claim.

- **Latency (server, p95)**: OAuth start 500 ms; callback verification excluding the provider call 300 ms; integration list 400 ms; file reservation 500 ms; file confirmation 1 s plus storage listing; provider connection test bounded by a 5 s provider timeout.
- **Data budget**: the integrations settings screen loads at most one paged list of 100 or fewer rows and under 50 KB of JSON; no screen polls faster than every 30 s.
- **Scale**: one tenant and one leaf school in V1, up to 150 staff, at most 20 integration rows per tenant, at most 1,500 active enrolments sharing the file service; design for 10 concurrent OAuth ceremonies per tenant and atomic single-use consume under concurrent callbacks.
- **Availability and RPO/RTO**: backend on Vercel; every acknowledged start record, decision and file transition is durable in PostgreSQL (RPO equals the database backup contract, LB-32); a restart loses no acknowledged state; RTO equals the platform redeploy time. A provider outage degrades only that integration. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation**: English only in V1 (OWNER-UX-001); error codes and statuses are language-neutral and rendered through message catalogues so other scripts can be added; timestamps use the school timezone; currency and amounts in a provider decision are exact minor units with an explicit ISO currency per INV-MONEY-006.
- **Accessibility**: WCAG 2.2 AA on every screen listed above; status never conveyed by colour alone.
- **Retention**: OAuth start records are purged 24 hours after expiry; tokens are deleted on disconnect; provider decision rows and audit facts follow the LB-08 legal matrix; deleted file bytes follow the recoverable-delete-then-reap retention already implemented, with values set by LB-08.

## Observability & Operations

- **Logs**: structured, redacted JSON with correlation id, tenant id, school id, operation id and outcome; never tokens, codes, `state`, secrets or file names (INV-SEC-005). Authorization denials log the reason class, not protected identifiers.
- **Metrics**: `integration_oauth_start_total`, `integration_oauth_refused_total` by reason (`consumed`, `expired`, `principal`, `browser`, `redirect`), `integration_decision_invalidated_total`, `provider_operation_denied_total` by reason, `file_transition_total` by state, `supabase_resolved_error_total` by operation, `file_purge_failed_total`.
- **Traces**: one span chain from start to callback to token store, with the provider call as a child span carrying only host and status.
- **Alerts and SLO impact**: page on any `consumed`-state callback burst above the per-tenant baseline (replay probing; recommended default until LB-33 measures a baseline: more than 5 refused callbacks with reason `consumed` or `browser` for one tenant in 10 minutes), on `file_purge_failed_total` above zero for two consecutive sweeps, and on a decision invalidated for a live operation. Operational signals follow LB-26 option A (backend logs and scrubbed backend error reports; no browser telemetry).
- **Audit events**: as listed under Security, with actor, tenant, school, resource, outcome and correlation id.
- **Runbook entries** (owner: operations, LB-33/LB-35): revoke and disconnect an integration; rotate a provider credential and revalidate its decision; handle a compromised token; drain a stuck quarantine queue; read a refused-callback audit trail without exposing identifiers.
- **Support tooling**: an operator-only, audited view of integration status, decision validity and file lifecycle state with no secret display.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss during OAuth redirect | Callback never arrives; start record expires | Integration stays `Not configured`; retry button | Start record single-use; new start creates a new record | User restarts; expired records purged |
| Provider outage at code exchange | Provider timeout or 5xx | `Could not reach the provider; try again` with no partial state | Exchange is not retried automatically with the same code; record consumed only on success | User retries with a fresh start |
| Duplicate or replayed callback | Atomic consume returns zero rows | Typed refusal, identity-opaque | Exactly one winner | None needed; audit denial |
| Lost response after tokens stored | Client sees timeout; server shows `Connected` | Status page shows connected on reload | Callback result is read from the API, not the URL | None |
| Partial write: token stored, decision insert failed | Resolved `{ error }` on the second write | Integration shows `Needs attention` | Both writes in one transaction or compensated and reported | Operator re-runs the verification |
| Revoked access mid-flow (grant or session revoked) | Authority re-derived at callback | Refusal and sign-in prompt | No token stored | User re-authenticates |
| Concurrent edit of the same integration | Version or conditional update fails | `Changed elsewhere; reload` | Conditional update on `token_version` | Reload and retry |
| Provider key/version rotation | Mismatch against decision | Operation shown `Needs revalidation` | Decision superseded; delayed effects revalidate before dispatch | Revalidate the matrix |
| Staging object overwritten | Hash mismatch at promotion | File stays `Awaiting safety check` then `Rejected` | Promotion bound to confirmed hash | Re-upload through a new reservation |
| Storage or Supabase resolves `{ error }` | Result inspection | Operation reported failed | Row kept; sweep retries | Next sweep or operator action |
| Evidence expires for a started effect | Decision validity check | New effects refused; reconcile view remains | Reconciliation at least privilege | Operator reconciles then revalidates |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: every row in this feature is disabled in `FIRST_SCHOOL_PORTAL_V1`. Server-side `ReleaseAdmissionGuard` and the catalogue (ADR-007, once accepted) deny the routes; UI absence is presentation only.
- **Migration order** (expand then contract): (1) add `integration_oauth_starts`, `integration_provider_decisions` and new nullable file lifecycle columns; (2) deploy `file_upload_intents` and verify no code reads it before it exists (INV-CONTRACT-008); (3) ship the pure helper and the backend writers; (4) backfill `lifecycle_state` for existing rows as `USABLE` only where a scan record exists, otherwise `QUARANTINED`; (5) enforce NOT NULL and the state CHECK; (6) remove the legacy dual-read credential path after the credential migration is proven. Each step is reversible until step 5.
- **Data import from existing systems**: existing encrypted integration rows keep working through the legacy dual-read helper until migrated; no provider token is imported from a browser.
- **Flags and kill switches**: a per-operation kill switch in the provider decision (`status = DISABLED`) takes effect before the next effect; a global `integrations.delegated_oauth` flag stays off in all profiles until a profile enables it.
- **Rollback**: disable the flag, keep tables (additive), revert code; start records expire on their own; no destructive down-migration while tokens exist.
- **Edge Functions**: deployment of fixed functions is an owner action; this feature does not deploy.

## Dependencies, Risks & Open Questions

**Upstream**: PRODUCT-D3-BPA-DURABLE-PROCESS (durable effect and idempotency substrate for D4/D5); ADR-005 (session boundary); ADR-006 (school scope); ADR-007 (operation catalogue and signed release authority, Proposed). **Downstream**: [75](feature-75-provider-money-messages-identity.md), [76](feature-76-provider-webhook-delivery.md), [74](feature-74-provider-data-exchange.md), and the file-attachment features that consume the quarantine lifecycle.

| Risk | Mitigation |
|------|------------|
| Prototype OAuth code is re-enabled by a future change | Server-side denial plus a repository search gate and a semgrep rule for authorization-URL construction and Bearer provider calls |
| `file_upload_intents` migration stays undeployed, so lifecycle tests stay pending | Treat deployment as a prerequisite of D3 completion; no claim of quarantine conformance before it |
| Provider decision data entry errors admit a wrong account | Two-person review, `valid_to` expiry, automatic invalidation on any change |
| Edge Function retention list unsettled | Contract applies to whatever is retained; owner action tracked |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| Which providers, if any, does the first school need beyond one email provider (OWNER-PROVIDER-001)? | Product and finance owner | Before the LB-06 review (owner to confirm date) |
| Is a browser SDK exception ever acceptable for a provider? | Security and product owner | Only when such a provider is proposed |
| Scanner vendor and policy for the `USABLE` transition (OWNER-FILE-001) | Product, security, privacy owners | Before any upload row is enabled |
| Edge Function retention list and deployment | Operations owner | Before LB-35 runbook |
| OPEN: alert thresholds and on-call owner for refused-callback bursts, purge failures and invalidated live decisions | OWNER-OPS-001 / OPS-ALERTING-001 | Before any profile enables a delegated integration or upload; recommended defaults are stated in Observability & Operations |
| Exact wording of `INV-SEC-023` | Engineering lead with independent review | Same change as the OAuth implementation |
| Extend the D4 write paths to the portal files holding the browser OAuth and Bearer branches (Blueprint row 8)? | Engineering lead (graph scope extension) | Before D4 starts |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **O-12-3** (DECIDED). Who writes the owning NEW-CLAUSE (FR-006) in PLATFORM_INVARIANTS_SPEC.md, which is not a D2-D5 write path? **Decided value:** The D1 specification change of the feature writes the NEW-CLAUSE text, after the STRUCT-CATALOGUE-REBIND adds docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md to that D1 task's write paths (no task can write it today); D2 cites the clause id. The same rule applies to every feature whose spec needs a new or edited invariant clause (for example 73 INV-SEC-023, 79 INV-SEC-002 profile-driven, 97 copy scan): clause in D1 or in the same reviewed change as the fix, never after; until the path is admitted the fix that depends on the clause cannot start. Edits to the clause file serialize through the graph's scope-conflict rule and keep gate [41] and the UNENFORCED ratchet green.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-05-1** (DECIDED). Should OAuth or passkeys ever be enabled, and which design supersedes SECURITY_SPEC 1.6? **Decided value:** Never in release 1 (OAuth, passkeys, magic links, OTP sign-in all off). Any later enablement needs an accepted ADR superseding SECURITY_SPEC 1.6, a threat model, provider custody under feature 73 and its own profile cells; the BrightPath-owned passkey verifier and factor store are retired, not revived.
- **O-19-3** (DECIDED). Whether any payment provider operation is ever admitted (19, 25 Q3, 29 Q3, 73, 75). **Decided value:** None in release 1 (manual cash and bank only; provider credentials absent from release environments). A later admission names country, currency, product, version and account, with sandbox and controlled-live receipts, under an OWNER-PROVIDER-001 amendment and OWNER-COMMERCIAL-001 cost ownership.
- **O-55-6** (DECIDED). Existing edge-function webhooks (mpesa, mtn, airtel, stripe, whatsapp) and POST /internal/mobile-money/settle. **Decided value:** NestJS owns raw-byte verification and the durable receipt; no edge function is deployed to the new projects (LB-31 amendment 2) and the settle route is absent from the release build; each provider path is rebuilt under FR-001..FR-005 only when a profile admits it; the route-scan test enumerates the six entry points by name.
- **O-73-2** (DECIDED). Is a browser SDK exception ever acceptable for a provider? **Decided value:** Not without an accepted ADR for that provider; the default is server-side provider calls only (no provider token in the browser).
- **O-73-6** (DECIDED). Exact wording of INV-SEC-023. **Decided value:** Written by the engineering lead in the same change as the OAuth implementation and reviewed independently; until then OAuth stays off.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

## Testing Strategy & Quality Gates

- **Unit (Jest, backend)**: the pure policy helper (`graph-provider-custody-policy-helper.spec.ts`) covers the OAuth start-record binding rule, the quarantine state machine, the operation-separation rule and the evidence-loss rule with table-driven negative cases; every anchor in the Test Coverage Map is a named case.
- **Integration (real PostgreSQL via the canonical Docker battery)**: single-use atomic consume of `integration_oauth_starts` under concurrent callbacks, `file_upload_intents` consumption races, tenant and school predicates on every new query, and resolved-`{ error }` handling against the real client.
- **Contract**: `backend/openapi.json` regenerated (`swagger:export`); `openapi-freshness` gate and generated TypeScript and Dart projections checked for freshness; DTO runtime validation rejects unknown fields (mass assignment).
- **Unit (Vitest, portal)**: `integration-oauth-boundary.test.ts` (a new file under `new_paths`) scans the portal sources of the delegated-OAuth path for authorization-URL construction and `Authorization: Bearer` provider calls and asserts none exist, and that no component reads `access_token` from an integration response. It is the D4 anchor for `BP-BLUEPRINT-0445-AC-001`; the backend half (rejecting a request body that carries a provider token, treating browser-forwarded provider payloads as untrusted) is covered by the D3 anchor.
- **End-to-end (Playwright, portal)**: the integrations screen shows candidate/disabled states and no connect control in the first-school profile; deep links to disabled integration routes are denied by the server. No provider is contacted.
- **Device (Flutter integration)**: not applicable in the portal-only profile; the Dart SDK projection compiles and its tests do not hold provider tokens.
- **Load/performance**: 10 concurrent OAuth ceremonies per tenant and file confirmation bursts stay within the p95 budgets above.
- **Security**: IDOR and isolation negatives (other tenant, other school, other principal, other browser), replay, SSRF in connection tests, token canary scan of API responses, logs and bundles.
- **Coverage and mutation**: backend coverage gate 99/99/99/81 (lines/statements/functions/branches) must not fall; the mutation proof (revert the rule, watch the anchor fail, restore, watch it pass) is retained for the replay-refusal rule, the overwrite-promotion rule and the evidence-loss rule (INV-VERIFY-001, INV-VERIFY-003).
- **Gates that must pass**: `bash scripts/ci-local-gates.sh` (including the tsc gate, god-file caps, semgrep ratchet, openapi freshness); `node scripts/canonical-backend-verification.mjs run` then `check` immediately before reporting; `docker info` checked first.

## DevSecOps & Supply Chain

- **STRIDE per operation**: Spoofing (forged callback, stolen state), Tampering (staging overwrite, edited decision row), Repudiation (no audit of enable/disable), Information disclosure (tokens in URLs, logs, responses), Denial of service (callback floods, huge uploads), Elevation of privilege (browser SDK token reuse, role rank shortcuts). Each has a numbered mitigation in the helper spec.
- **OWASP mapping**: API1 broken object-level authorization (integration and file ids), API2 broken authentication (callback binding), API3 property-level exposure (secret-free projection), API4 resource consumption (upload caps, rate limits), API5 function-level authorization (connect/disable capabilities), API7 SSRF (connection tests), API8 misconfiguration (Edge Function callers), API10 unsafe consumption of provider APIs; ASVS V2/V3 (authentication and session), V5 (validation), V8 (data protection), V12 (files).
- **SAST/DAST/semgrep**: add rules to `.claude/semgrep/brightpath-invariants.yml` for browser-built authorization URLs, `Authorization: Bearer` provider calls in portal code and unchecked Supabase `{ error }`; the ratchet baseline may only fall.
- **Secrets**: tokens, state, codes and keys never in code, fixtures, logs or client bundles; server-side secret stores only; rotation and compromise recovery follow feature 80; secret canary build test.
- **Dependencies**: no new dependency is planned; if an OAuth client library is proposed it needs licence review, maintenance review, a CVE policy check and a lockfile update, and must be a maintained library rather than hand-rolled PKCE (INV-SEC-016).
- **SBOM and signed release**: provenance follows feature 80; this feature adds migrations and generated clients that must be part of the same exact artifact.
- **Least privilege**: the OAuth callback handler uses a narrowly scoped database role path; the cron purge uses its internal secret only; Edge Functions use the minimum service role.

## Code Quality & Consistency

- **Layering**: controller (decorators, DTO, guards only, at most 150 lines) to service (at most 200 lines) to helper (uncapped, pure where possible); decisions live in `graph-provider-custody-policy-helper.ts`; Prisma or Supabase calls only in services/helpers.
- **Error envelope**: the registered typed error contract (SECURITY_SPEC section 4) with new codes `OAUTH_STATE_INVALID`, `PROVIDER_OPERATION_NOT_ADMITTED`, `PROVIDER_EVIDENCE_STALE`, `FILE_NOT_USABLE` registered in the shared catalogue, identity-opaque on pre-auth paths. These names are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`).
- **Reuse (named)**: `EncryptionService` and `integrations-legacy-credentials.helper` for secret storage, `ssrf-guard` for connection tests, `path-safety.helper` and `file-confirmation.helper` for storage, `files-storage-gc.helper` for purge, the existing `Roles`/guards and the `ApiSyncReplayIdentity` decorator; do not duplicate role hierarchies.
- **Naming**: snake_case tables and columns, kebab-case files, `*.helper.ts` for pure helpers, `*.guard.ts` for guards; operation ids follow the catalogue vocabulary.
- **File-size caps**: portal source at most 300 lines, backend service 200, controller 150, Flutter lib 200; over-cap logic is extracted to new helper files declared in the task write paths.
- **Generated code**: `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Sibling consistency**: error codes, audit event names and the decision table shape match features 75 and 76.

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 with `sx`/`styled()` (no Tailwind in new web code); status chips, `Alert`, `Dialog`, `Table`; native surfaces use Material 3 and consume the generated Dart projection.
- **Information architecture**: Settings, then Integrations; one list, one detail panel per integration; candidates are grouped under "Not available for your school".
- **Copy (plain language)**: "This connection is not available for your school yet." for candidates; "We could not complete the connection. Start again from this page." for refused callbacks (no hint about which check failed); "Awaiting safety check" for quarantine; every error says what to do next.
- **Localisation and RTL**: strings in message catalogues, no concatenated sentences, logical CSS properties for RTL readiness; English only in V1.
- **Responsive and low-bandwidth**: single-column below 600 px; no images; at most one list request per view; skeleton instead of spinner-only.
- **WCAG 2.2 AA tests**: automated axe checks in the Playwright suite, keyboard-only traversal of connect/disconnect dialogs, screen-reader labels on status chips, contrast checked on tokens, touch targets at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception); manual NVDA and TalkBack pass recorded as profile evidence (BP-GLOBAL-AC-008).

## Compliance & Data Governance

- **Data classes**: provider tokens and signing keys (secret), integration metadata (internal), file bytes and names (may include learner personal data), audit facts (internal). Minimisation: store only scopes required by the decision; keep no authorization code after exchange.
- **Lawful basis and consent**: connecting a provider that processes learner data needs the school's controller decision and a processor listing (LB-08); no learner data flows in the first-school profile.
- **Retention and deletion**: start records purged after expiry; tokens deleted on disconnect; file bytes follow recoverable delete then reap with retention values from LB-08; audit facts follow the legal matrix.
- **Subject access and export**: integration records contain no learner data; file records follow the rights-intake process (`BP-RIGHTS-*`, handled manually in V1).
- **Cross-border transfer**: each provider decision records residency and transfers; no decision means no transfer.
- **Processor obligations**: provider decisions list controller, processor and sub-processors; the subprocessor list is reviewed with LB-08.
- **Audit trail**: events listed under Security; access to audit is purpose-bound (feature 78).

## Documentation & Support

- **API docs**: Swagger decorators on every endpoint; the OpenAPI document is the contract for the TypeScript and Dart projections.
- **Guides**: administrator guide "Connecting a provider" (only for profiles that enable one) and "Why is this integration unavailable?"; staff note on file safety states.
- **Runbooks** (LB-33/LB-35): disconnect and revoke, rotate a provider credential, handle a compromised token, drain quarantine, Edge Function deploy checklist.
- **Release notes**: state that no provider integration, OAuth connection or upload is enabled in the controlled first-school release.
- **Training and support**: support routes name the operator-only status view; support never asks for tokens.

## Blueprint Reconciliation

Blueprint spans: `BP-SPAN-0696` (candidate `BP-CAND-0444`), `BP-SPAN-0697` (`BP-CAND-0445`), `BP-SPAN-0704` (`BP-CAND-0446`), `BP-SPAN-0705` (`BP-CAND-0447`), and the `BP-INT-PROVIDER-001` family `BP-SPAN-0033`, `BP-SPAN-0412`, `BP-SPAN-0453`, `BP-SPAN-0539`, `BP-SPAN-0692`, `BP-SPAN-0694`, `BP-SPAN-0695`, `BP-SPAN-0707` (`BP-CAND-0019`, `0260`, `0289`, `0343`, `0441`, `0442`, `0443`, `0448`). All dispositions are `ACCEPTED`; the requirements are `APPROVED_REQUIREMENT` as preparer labels inside the unreviewed seed (`canonical_blueprint_admission: false`).

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-0696 permits a browser SDK or public capability if a separate accepted contract defines it | CLAUDE.md rule 3 (clients never call provider or Supabase business APIs) and ADR-005 (no provider token in browser JavaScript) | RESOLVED to the stricter rule: FR-004 forbids any browser credential until a separate contract is accepted. OPEN only for a future provider that needs the exception; decision owner OWNER-PROVIDER-001 |
| 2 | BP-SPAN-0697 proposes `INV-SEC-023` | `PLATFORM_INVARIANTS_SPEC.md` has no `INV-SEC-023` (list jumps from 021 to 024) | OPEN: NEW-CLAUSE gap; FR-007 requires the clause before or with the fix. Decision id: spec-gap `INV-SEC-023` (reserved) |
| 3 | BP-SPAN-0697 says the Bearer branches are currently contained because the integration projection is secret-free | The draft profile and Blueprint both forbid treating that accident as conformance | RESOLVED: containment is not evidence; FR-005/FR-006 require removal and authoritative-boundary denial |
| 4 | BP-SPAN-0704 mentions TUS/resumable upload after `API-FILE-002` closes | Release profile V1 disables all uploads (OWNER-FILE-001 option A) | RESOLVED: out of V1; remains unavailable; revisit when OWNER-FILE-001 chooses option C |
| 5 | BP-SPAN-0705 says Edge Functions "if retained" | `supabase/functions/` holds many provider-facing functions and an owner reminder records security-fixed functions awaiting deployment | OPEN: retention list is an owner/operations decision; this feature fixes the contract (FR-011, FR-012), not the retention list. Decision id: edge-deploy owner action (reminder_edge_deploy_pending) |
| 6 | BP-SPAN-0412/0539 give M-Pesa, Airtel Money and MTN MoMo as examples | Release profile V1 section 8: payments provider "None" | RESOLVED: examples are candidates only; no provider is enabled in V1 |
| 7 | BP-SPAN-0695: no operation claims production `ENABLED` while ADR-007 is proposed | ADR-007 is Proposed; the enforcer is absent | RESOLVED: FR-021 denies; activation waits on ADR-007 acceptance (LB-09, LB-10) |
| 8 | BP-SPAN-0697 requires the browser authorization-URL and Bearer branches of Google Classroom, Teams and Zoom to be replaced | The files that hold them (`ClassroomSync.tsx`, `TeamsIntegration.tsx`, `ZoomIntegration.tsx`, `lib/api/integrations.ts`) are outside the declared D3/D4 write paths | OPEN: extend the D4 write paths to those portal files; interim, the D4 anchor for BP-BLUEPRINT-0445-AC-001 is a portal `VITEST-CASE` listed under `new_paths`. Decision id: graph scope extension (engineering lead) |

---

## Acceptance Criteria (Gherkin)

### US-73.1 — Backend-owned delegated OAuth

#### Scenario: OAuth state replayed under another browser, principal or redirect is refused (BP-BLUEPRINT-0444-AC-001)
*   **Given** administrator A started a delegated-provider connection and received a single-use `state`
*   **When** the same `state` is presented from a different browser, by a different principal, or with a changed redirect
*   **Then** NestJS refuses the exchange before any provider call with `OAUTH_STATE_INVALID`
*   **And** no response, redirect, cookie or storage readable by JavaScript contains a provider access or refresh token
*   **And** the start record is not reusable and a denial audit fact is recorded without the code or token

### US-73.2 — Remove unsafe browser OAuth and Bearer branches

#### Scenario: Browser-built authorization URLs and Bearer provider calls are removed (BP-BLUEPRINT-0445-AC-001)
*   **Given** the delegated-OAuth path for Google Classroom, Microsoft Teams and Zoom
*   **When** the repository and the built portal bundle are searched for authorization-URL construction and `Authorization: Bearer` provider calls
*   **Then** none exist; state, PKCE and code exchange are bound server-side
*   **And** no endpoint or workaround returns a provider token to the client
*   **And** the sync endpoint treats browser-forwarded provider payloads as untrusted input, not as the sync result

### US-73.3 — Quarantine-first storage lifecycle

#### Scenario: Staging overwrite cannot become a usable file (BP-BLUEPRINT-0446-AC-001)
*   **Given** valid bytes were confirmed into quarantine for a reservation
*   **When** the staging object is overwritten and a scan or attachment is then attempted
*   **Then** the overwritten version is refused promotion and stays quarantined or rejected
*   **And** only the independently proved immutable promoted version can become `USABLE`
*   **And** attachment of any non-`USABLE` object returns `FILE_NOT_USABLE`

### US-73.4 — Retained Edge Functions are backend-owned and result-checked

#### Scenario: A resolved Supabase error is detected and retained (BP-BLUEPRINT-0447-AC-001)
*   **Given** a retained Edge Function or backend operation performing a Supabase write
*   **When** the client resolves with `{ error }` and throws no exception
*   **Then** the operation reports failure to its caller and does not report success
*   **And** the row or job is retained for retry and the failure is logged at error level without secrets
*   **And** a cron run that cannot purge surfaces as failed, not `ok`

### US-73.5 — A provider name is a candidate, not support

#### Scenario: A provider named without a current contract stays a candidate (BP-BLUEPRINT-0441-AC-001)
*   **Given** a tenant names a provider in settings and no current target account contract or evidence exists
*   **When** the integration list or country configuration is read
*   **Then** the provider is shown as a candidate with no advertised supported operation
*   **And** enabling it is denied with `PROVIDER_OPERATION_NOT_ADMITTED`

#### Scenario: Changed account, currency, signing key or API version invalidates the decision (BP-BLUEPRINT-0442-AC-001)
*   **Given** an enabled operation with a valid provider decision
*   **When** its account, currency, signing key or API version changes
*   **Then** the decision and its dependent evidence are invalidated
*   **And** new effects are refused until the exact matrix is revalidated and re-evidenced

#### Scenario: A sandbox pass or SDK placeholder cannot produce ENABLED (BP-BLUEPRINT-0443-R01-AC-001)
*   **Given** only a sandbox PASS or an installed SDK with a secret placeholder
*   **When** production enablement is requested
*   **Then** no production `ENABLED` status and no production effect can be admitted
*   **And** the denial names the missing live evidence and the unaccepted ADR-007 enforcer

#### Scenario: One approved M-Pesa collection leaves other operations denied (BP-BLUEPRINT-0448-AC-001)
*   **Given** exactly one M-Pesa country/currency collection is approved
*   **When** an Airtel, MTN, card, payout or different-currency operation is requested
*   **Then** each is independently denied before any effect

#### Scenario: An unapproved operation is unreachable despite an installed SDK (BP-BLUEPRINT-0019-R01-AC-001)
*   **Given** an SDK is installed for an unapproved factor, channel or specialist operation
*   **When** the operation is invoked directly or discovered through the UI or API
*   **Then** invocation is denied at the server and the operation is absent from discovery responses

#### Scenario: Sandbox merchant or expired callback contract blocks only that provider (BP-BLUEPRINT-0260-R01-AC-001)
*   **Given** one provider has a sandbox merchant, wrong product version, mismatched currency or expired callback contract, and a second provider is separately valid
*   **When** each provider's operation is requested
*   **Then** the first is prevented and the second remains available

#### Scenario: Expired SMS pricing blocks dispatch while email remains usable (BP-BLUEPRINT-0289-R02-AC-001)
*   **Given** a valid SMS account with expired pricing or an unsupported purpose, and an admitted email contract
*   **When** an SMS dispatch and an email dispatch are requested
*   **Then** the SMS cannot dispatch and email stays usable
*   **And** only approved official integration paths are used

#### Scenario: M-Pesa sandbox success cannot enable MTN MoMo or another currency (BP-BLUEPRINT-0343-R01-AC-001)
*   **Given** M-Pesa sandbox success exists
*   **When** live MTN MoMo or a different currency is enabled, or the merchant/account is wrong, or refund/reconciliation authority is incomplete
*   **Then** the dependent operation is denied

### US-73.6 — Evidence loss degrades one capability, not the platform

#### Scenario: Missing or sandbox-only evidence disables only the dependent capability (BP-GATE-AC-001)
*   **Given** provider, legal or operations evidence is missing, expired, contradictory, sandbox-only, unhealthy, unverified or its credential is revoked
*   **When** the dependent capability is enabled or a new effect is started
*   **Then** enabling and new effects are refused
*   **And** unrelated safe capabilities keep working
*   **And** the least-privileged reconciliation and containment path for an already initiated effect stays available

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows use the pure policy helper spec, D3 rows the domain services, D4 rows the API surface and D5 rows the acceptance spec. The D4 row for `BP-BLUEPRINT-0445-AC-001` is a portal `VITEST-CASE` in a new file listed under `new_paths`, because the browser OAuth and Bearer branches live in portal code.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| OAuth state replayed under another browser, principal or redirect is refused | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0444-001 | BP-BLUEPRINT-0444-AC-001 | `SPEC-CASE requirement-trace` |
| Browser-built authorization URLs and Bearer provider calls are removed | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0445-001 | BP-BLUEPRINT-0445-AC-001 | `SPEC-CASE requirement-trace` |
| Staging overwrite cannot become a usable file | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0446-001 | BP-BLUEPRINT-0446-AC-001 | `SPEC-CASE requirement-trace` |
| A resolved Supabase error is detected and retained | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0447-001 | BP-BLUEPRINT-0447-AC-001 | `SPEC-CASE requirement-trace` |
| Missing or sandbox-only evidence disables only the dependent capability | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-GATE-AC-001 | `SPEC-CASE requirement-trace` |
| An unapproved operation is unreachable despite an installed SDK | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0019-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Sandbox merchant or expired callback contract blocks only that provider | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0260-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Expired SMS pricing blocks dispatch while email remains usable | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0289-R02-AC-001 | `SPEC-CASE requirement-trace` |
| M-Pesa sandbox success cannot enable MTN MoMo or another currency | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0343-R01-AC-001 | `SPEC-CASE requirement-trace` |
| A provider named without a current contract stays a candidate | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0441-AC-001 | `SPEC-CASE requirement-trace` |
| Changed account, currency, signing key or API version invalidates the decision | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0442-AC-001 | `SPEC-CASE requirement-trace` |
| A sandbox pass or SDK placeholder cannot produce ENABLED | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0443-R01-AC-001 | `SPEC-CASE requirement-trace` |
| One approved M-Pesa collection leaves other operations denied | PRODUCT-D1-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0448-AC-001 | `SPEC-CASE requirement-trace` |
| OAuth state replayed under another browser, principal or redirect is refused | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0444-001 | BP-BLUEPRINT-0444-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0444-AC-001 OAuth state replayed under another browser, principal or redirect is refused` |
| Browser-built authorization URLs and Bearer provider calls are removed | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0445-001 | BP-BLUEPRINT-0445-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0445-AC-001 Browser-built authorization URLs and Bearer provider calls are removed` |
| Staging overwrite cannot become a usable file | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0446-001 | BP-BLUEPRINT-0446-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0446-AC-001 Staging overwrite cannot become a usable file` |
| A resolved Supabase error is detected and retained | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0447-001 | BP-BLUEPRINT-0447-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0447-AC-001 A resolved Supabase error is detected and retained` |
| Missing or sandbox-only evidence disables only the dependent capability | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-GATE-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-GATE-AC-001 Missing or sandbox-only evidence disables only the dependent capability` |
| An unapproved operation is unreachable despite an installed SDK | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0019-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0019-R01-AC-001 An unapproved operation is unreachable despite an installed SDK` |
| Sandbox merchant or expired callback contract blocks only that provider | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0260-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0260-R01-AC-001 Sandbox merchant or expired callback contract blocks only that provider` |
| Expired SMS pricing blocks dispatch while email remains usable | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0289-R02-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0289-R02-AC-001 Expired SMS pricing blocks dispatch while email remains usable` |
| M-Pesa sandbox success cannot enable MTN MoMo or another currency | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0343-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0343-R01-AC-001 M-Pesa sandbox success cannot enable MTN MoMo or another currency` |
| A provider named without a current contract stays a candidate | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0441-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0441-AC-001 A provider named without a current contract stays a candidate` |
| Changed account, currency, signing key or API version invalidates the decision | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0442-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0442-AC-001 Changed account, currency, signing key or API version invalidates the decision` |
| A sandbox pass or SDK placeholder cannot produce ENABLED | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0443-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0443-R01-AC-001 A sandbox pass or SDK placeholder cannot produce ENABLED` |
| One approved M-Pesa collection leaves other operations denied | PRODUCT-D2-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0448-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-policy-helper.spec.ts::providerCustodyPolicy BP-BLUEPRINT-0448-AC-001 One approved M-Pesa collection leaves other operations denied` |
| OAuth state replayed under another browser, principal or redirect is refused | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0444-001 | BP-BLUEPRINT-0444-AC-001 | `JEST-CASE backend/src/integrations/integrations-credentials.service.spec.ts::IntegrationsCredentialsService OAuth callback refuses a state replayed under another principal, browser or redirect` |
| Browser-built authorization URLs and Bearer provider calls are removed | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0445-001 | BP-BLUEPRINT-0445-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::IntegrationsManagementController syncGoogleClassroom syncs with the server-held token and ignores browser-forwarded provider payloads` |
| Staging overwrite cannot become a usable file | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0446-001 | BP-BLUEPRINT-0446-AC-001 | `JEST-CASE backend/src/files/files.service.spec.ts::FilesService confirmUpload quarantines the exact confirmed object version and refuses promotion after a staging overwrite` |
| A resolved Supabase error is detected and retained | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0447-001 | BP-BLUEPRINT-0447-AC-001 | `JEST-CASE backend/src/files/files-storage-gc.helper.spec.ts::files-storage-gc.helper KEEPS the row when the purge fails, so the next sweep retries it` |
| Missing or sandbox-only evidence disables only the dependent capability | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-GATE-AC-001 | `JEST-CASE backend/src/integrations/integrations.service.spec.ts::IntegrationsService refuses new effects for the dependent capability on missing evidence and leaves unrelated capabilities usable` |
| An unapproved operation is unreachable despite an installed SDK | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0019-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations-country-config.service.spec.ts::IntegrationsCountryConfigService advertises no operation without a current provider decision despite an installed SDK` |
| Sandbox merchant or expired callback contract blocks only that provider | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0260-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations-test.service.spec.ts::IntegrationsTestService denies a sandbox merchant or expired callback contract and leaves a separately valid provider available` |
| Expired SMS pricing blocks dispatch while email remains usable | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0289-R02-AC-001 | `JEST-CASE backend/src/integrations/integrations-messaging-test.service.spec.ts::IntegrationsMessagingTestService blocks SMS with expired pricing and keeps the separately admitted email contract usable` |
| M-Pesa sandbox success cannot enable MTN MoMo or another currency | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0343-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations-credentials.service.spec.ts::IntegrationsCredentialsService M-Pesa sandbox success does not enable MTN MoMo or a different currency` |
| A provider named without a current contract stays a candidate | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0441-AC-001 | `JEST-CASE backend/src/integrations/integrations.service.spec.ts::IntegrationsService reports a provider without a current account contract as a candidate with no advertised operation` |
| Changed account, currency, signing key or API version invalidates the decision | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0442-AC-001 | `JEST-CASE backend/src/integrations/integrations-credentials.service.spec.ts::IntegrationsCredentialsService invalidates the operation decision when account, currency, signing key or API version changes` |
| A sandbox pass or SDK placeholder cannot produce ENABLED | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0443-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations-test.service.spec.ts::IntegrationsTestService never promotes a sandbox pass or secret placeholder to production ENABLED` |
| One approved M-Pesa collection leaves other operations denied | PRODUCT-D3-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0448-AC-001 | `JEST-CASE backend/src/integrations/integrations-country-config.service.spec.ts::IntegrationsCountryConfigService keeps Airtel, MTN, card, payout and other-currency operations denied beside one approved M-Pesa collection` |
| OAuth state replayed under another browser, principal or redirect is refused | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0444-001 | BP-BLUEPRINT-0444-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::IntegrationsManagementController OAuth callback returns no reusable provider token to browser JavaScript` |
| Browser-built authorization URLs and Bearer provider calls are removed | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0445-001 | BP-BLUEPRINT-0445-AC-001 | `VITEST-CASE apps/portal/src/integrations/integration-oauth-boundary.test.ts::delegated OAuth portal code builds no provider authorization URL and makes no Bearer provider call` |
| Staging overwrite cannot become a usable file | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0446-001 | BP-BLUEPRINT-0446-AC-001 | `JEST-CASE backend/src/files/files.controller.spec.ts::FilesController confirmUpload returns a quarantined state and never a usable one` |
| A resolved Supabase error is detected and retained | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0447-001 | BP-BLUEPRINT-0447-AC-001 | `JEST-CASE backend/src/files/files-cron.controller.spec.ts::FilesCronController does not report ok when the purge fails — the cron run must surface as failed` |
| Missing or sandbox-only evidence disables only the dependent capability | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-GATE-AC-001 | `JEST-CASE backend/src/integrations/integrations-country-config.controller.spec.ts::IntegrationsCountryConfigController keeps reconciliation reachable when evidence for a started effect is stale` |
| An unapproved operation is unreachable despite an installed SDK | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0019-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::IntegrationsManagementController denies direct invocation of an unapproved operation` |
| Sandbox merchant or expired callback contract blocks only that provider | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0260-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations.controller.spec.ts::IntegrationsController testConnection reports the provider operation as not admitted for a wrong product version or currency` |
| Expired SMS pricing blocks dispatch while email remains usable | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0289-R02-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::IntegrationsManagementController update refuses to enable SMS with an unsupported purpose` |
| M-Pesa sandbox success cannot enable MTN MoMo or another currency | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0343-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations.controller.spec.ts::IntegrationsController saveCredentials denies a dependent operation on wrong merchant or incomplete refund authority` |
| A provider named without a current contract stays a candidate | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0441-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::IntegrationsManagementController list marks an unevidenced provider as candidate` |
| Changed account, currency, signing key or API version invalidates the decision | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0442-AC-001 | `JEST-CASE backend/src/integrations/integrations-management.controller.spec.ts::IntegrationsManagementController update returns a revalidation-required state after a provider change` |
| A sandbox pass or SDK placeholder cannot produce ENABLED | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0443-R01-AC-001 | `JEST-CASE backend/src/integrations/integrations.controller.spec.ts::IntegrationsController refuses production enablement without live evidence and an accepted release authority` |
| One approved M-Pesa collection leaves other operations denied | PRODUCT-D4-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0448-AC-001 | `JEST-CASE backend/src/integrations/integrations-country-config.controller.spec.ts::IntegrationsCountryConfigController advertises only the one approved M-Pesa collection` |
| OAuth state replayed under another browser, principal or redirect is refused | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0444-001 | BP-BLUEPRINT-0444-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0444-AC-001 OAuth state replayed under another browser, principal or redirect is refused` |
| Browser-built authorization URLs and Bearer provider calls are removed | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0445-001 | BP-BLUEPRINT-0445-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0445-AC-001 Browser-built authorization URLs and Bearer provider calls are removed` |
| Staging overwrite cannot become a usable file | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0446-001 | BP-BLUEPRINT-0446-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0446-AC-001 Staging overwrite cannot become a usable file` |
| A resolved Supabase error is detected and retained | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-BLUEPRINT-0447-001 | BP-BLUEPRINT-0447-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0447-AC-001 A resolved Supabase error is detected and retained` |
| Missing or sandbox-only evidence disables only the dependent capability | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-GATE-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-GATE-AC-001 Missing or sandbox-only evidence disables only the dependent capability` |
| An unapproved operation is unreachable despite an installed SDK | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0019-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0019-R01-AC-001 An unapproved operation is unreachable despite an installed SDK` |
| Sandbox merchant or expired callback contract blocks only that provider | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0260-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0260-R01-AC-001 Sandbox merchant or expired callback contract blocks only that provider` |
| Expired SMS pricing blocks dispatch while email remains usable | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0289-R02-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0289-R02-AC-001 Expired SMS pricing blocks dispatch while email remains usable` |
| M-Pesa sandbox success cannot enable MTN MoMo or another currency | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0343-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0343-R01-AC-001 M-Pesa sandbox success cannot enable MTN MoMo or another currency` |
| A provider named without a current contract stays a candidate | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0441-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0441-AC-001 A provider named without a current contract stays a candidate` |
| Changed account, currency, signing key or API version invalidates the decision | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0442-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0442-AC-001 Changed account, currency, signing key or API version invalidates the decision` |
| A sandbox pass or SDK placeholder cannot produce ENABLED | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0443-R01-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0443-R01-AC-001 A sandbox pass or SDK placeholder cannot produce ENABLED` |
| One approved M-Pesa collection leaves other operations denied | PRODUCT-D5-BPB-PROVIDER-CUSTODY | BP-INT-PROVIDER-001 | BP-BLUEPRINT-0448-AC-001 | `JEST-CASE backend/src/common/graph-provider-custody-acceptance.spec.ts::provider custody acceptance BP-BLUEPRINT-0448-AC-001 One approved M-Pesa collection leaves other operations denied` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 73 from @features/feature-73-provider-custody.md on branch `feature/73-provider-custody`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-provider-custody-policy-helper.ts + spec) -> D3 integrations and files modules -> D4 API contract, DTOs, OpenAPI and portal alignment -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor, and make each anchor exist and pass in its canonical check (Docker-backed backend battery from CLAUDE.md; do not claim green without `node scripts/canonical-backend-verification.mjs run` then `check`).
Rules: tenant, school and principal predicates on every query; no provider token ever reaches browser JavaScript; check every resolved Supabase { error }; DTO + Swagger on every endpoint; migrations only; never hand-edit generated clients; keep service <=200 and controller <=150 lines by extracting helpers.
Write INV-SEC-023 in PLATFORM_INVARIANTS_SPEC.md before or with the OAuth change.
Do not enable any provider, upload or OAuth integration for FIRST_SCHOOL_PORTAL_V1; do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-PROVIDER-CUSTODY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-PROVIDER-CUSTODY`: `backend/src/integrations/provider-custody.controller.ts`, `backend/src/integrations/provider-custody.helper.ts`, `backend/src/integrations/dto/provider-custody.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant, other school, other principal, other browser)
- [ ] UX states (loading, empty, error, denied, offline) + accessibility verified for the integrations screen; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated (all rows remain disabled in FIRST_SCHOOL_PORTAL_V1)
- [ ] `INV-SEC-023` written as a falsifiable clause naming its enforcing gate
- [ ] the browser authorization-URL and Bearer branches in `ClassroomSync.tsx`, `TeamsIntegration.tsx`, `ZoomIntegration.tsx` and `lib/api/integrations.ts` are removed (or the write-path extension is recorded as decided) and the portal boundary test passes
- [ ] no provider token, authorization code or secret appears in logs, responses, artifacts or fixtures (secret canary test)
- [ ] semgrep ratchet and god-file caps unchanged or tightened

---

## Out of Scope

- Identity OAuth, passkeys and MFA ceremonies (ADR-005; BP-IDENTITY-OAUTH-001 disabled in V1).
- Payment collection, refunds, payouts, recurring mandates, tokenization and mobile prompts (see [feature-75-provider-money-messages-identity.md](feature-75-provider-money-messages-identity.md)).
- Tenant outbound webhooks and inbound provider callbacks (see [feature-76-provider-webhook-delivery.md](feature-76-provider-webhook-delivery.md)).
- Regulator, accounting, LMS and CSV/email exchange (see [feature-74-provider-data-exchange.md](feature-74-provider-data-exchange.md)).
- Key management, secret inventory and supply-chain gates (see [feature-80-security-keys-supply-chain.md](feature-80-security-keys-supply-chain.md)).
- Resumable/TUS transfer, file scanner vendor choice, retention and legal-hold policy values (OWNER-FILE-001, LB-08).
- Choosing, contracting or paying any provider; production credentials; deploying Edge Functions (owner actions).

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-INT-PROVIDER-001` | Control prerequisite, referenced and never enabled | LB-06 subset review; ADR-007 acceptance (LB-09, LB-10) |
| `BP-BLUEPRINT-0444-001`, `0445-001` | Disabled (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); no delegated integration ships | Separate profile; `INV-SEC-023`; OWNER-PROVIDER-001 |
| `BP-BLUEPRINT-0446-001` | Disabled; no portal uploads (list B `BP-FILE-*` rows off) | OWNER-FILE-001 (recommended option A) |
| `BP-BLUEPRINT-0447-001` | Applies to every retained Edge Function as a hygiene contract; no new function is exposed | Operations decision on the retention list; owner Edge deploy |
| Payment, SMS, WhatsApp, push providers | Disabled; manual cash and bank recording only | OWNER-PROVIDER-001 |
| Post-launch | Per-operation provider decisions, OAuth integrations, uploads | Later profiles and owner decisions |

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-BLUEPRINT-0444-001`, `BP-BLUEPRINT-0445-001`, `BP-BLUEPRINT-0446-001`, `BP-BLUEPRINT-0447-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012; `BP-INT-PROVIDER-001` (PILOT_TEMPLATE_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 008, 009. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 5 of the 5 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Only partially by design: the outcome for this feature in `FIRST_SCHOOL_PORTAL_V1` is that no provider integration, OAuth connection or upload is reachable and the boundaries that make a later enablement safe are proven; PRODUCTION-COMPLETE therefore means the controlled release shows these rows denied at the server with healthy signals, not that a provider is live.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: it is derived row by row from the five requirement groups in the D1 ac_map (13 requirement/AC pairs), the verbatim Blueprint spans BP-SPAN-0696, 0697, 0704, 0705 and the `BP-INT-PROVIDER-001` family, `PRODUCT_SPEC.md` (BP-GATE-AC-001), CLAUDE.md rules 3, 4, 8 and 9, ADR-005 and ADR-007, the draft release profile (sections 3C and 8: no provider, no upload) and the OPEN owner packets OWNER-PROVIDER-001 and OWNER-FILE-001. Every Blueprint contradiction is either resolved or carries an OPEN decision id in Blueprint Reconciliation.
- **What would prove it wrong (falsifiers)**: an owner decision that enables a delegated integration or upload in the first release (then FR-004 and the browser-SDK exception need a concrete contract); a provider that cannot support server-side code exchange; discovery that `INV-SEC-023` is already satisfied by an existing canonical clause; an independent review finding that quarantine promotion cannot be bound to an immutable object version on the chosen storage provider; the D1 independent review objecting to treating the decision table as control-plane catalogue class.

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| 0444, 0445 | 0444-AC-001, 0445-AC-001 | Backend-owned OAuth (FR-001 to FR-007) | D3/D4: integrations module and portal integration pages | Replay matrix, repository search gate, secret canary | `integration_oauth_refused_total`, zero tokens in responses | Disconnect integration, expire start records, flag off |
| 0446 | 0446-AC-001 | Quarantine-first lifecycle (FR-008 to FR-010) | D3: files module | Staging-overwrite test on real PostgreSQL and storage double | `file_transition_total`, `file_purge_failed_total` | Re-quarantine, sweep retry, flag off |
| 0447 | 0447-AC-001 | Result-checked Edge/backend writes (FR-011, FR-012) | D3: files cron and storage helpers; Edge Function contract | Resolved-`{ error }` test plus Deno edge test for touched functions | `supabase_resolved_error_total` | Row retention, next sweep, owner Edge deploy |
| BP-INT-PROVIDER-001 and nine ACs | BP-GATE-AC-001 and eight Blueprint ACs | Per-operation provider decision (FR-013 to FR-021) | D2 helper, D3 integrations, D4 country-config surface | Negative matrix with fixtures, mutation proofs | `provider_operation_denied_total`, decision-expiry alert | Per-operation kill switch, revalidation |

Detected by the named signals and CI gates; contained by the release-profile gate, the per-operation kill switch and the global `integrations.delegated_oauth` flag; reversed by disabling flags and leaving additive tables in place (Rollout).

### 3. Completion path

- **IMPLEMENTED**: every D2 to D5 anchor exists as code in its declared file.
- **VERIFIED**: every anchor passes in the canonical Docker-backed battery on the exact tree (run then check), with mutation proofs retained.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; the semgrep ratchet is not loosened.
- **RELEASE-READY**: the exact artifact, migrations (including the previously pending `file_upload_intents`), configuration, recovery runbooks and security evidence are ready; the release profile lists all rows of this feature as disabled.
- **PRODUCTION-COMPLETE**: deployed; the integrations screen and routes are verified denied in production; no unexpected token, provider or upload traffic over the observation window; follow-ups owned.
- **FIXED-NOT-LIVE** owner actions that must be named before any closure claim: deployment of security-fixed Edge Functions (operations owner); applying the file lifecycle migration to the target database (owner, LB-31); OWNER-PROVIDER-001 and OWNER-FILE-001 answers. None of these may be reported as closed until the owner records them.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
