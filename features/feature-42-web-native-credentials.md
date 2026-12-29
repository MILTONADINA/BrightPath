# Feature: Web and Native Credentials, Sessions and Step-up

**Feature ID:** 42
**BrightPath feature:** BPA-WEB-NATIVE-CREDENTIALS
**Branch pattern:** `feature/42-web-native-credentials`
**Status:** Draft
**Created:** 2026-10-09
**Input:** The portal holds only an opaque HttpOnly session behind a same-origin BFF and Flutter holds only the provider authority its one platform adapter is allowed to keep, every session is created, refreshed, elevated and revoked by NestJS with one deterministic outcome across disposable instances, and nothing in the browser, native storage, logs or telemetry ever carries a reusable provider token or a replay of the screen.
**Graph tasks:** PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS (spec) · PRODUCT-D2..D5-BPA-WEB-NATIVE-CREDENTIALS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 52, 73. Functional context (informative, not graph edges): ADR-005 (accepted web session BFF) and the additive BFF components in backend/src/auth; BPA-AUTH-CEREMONIES (password, recovery, setup, invitation acceptance, forced change, TOTP ceremonies); BPA-SESSION-CUSTODY (BFF session custody and keys); BPA-NATIVE-SESSION-CUSTODY (native Keychain/Keystore adapter, pending ADR/threat model); BPA-PRINCIPAL-CAPABILITIES and BPA-IDENTITY-RELATIONSHIPS (principal resolution); BPA-SECURITY-OPERATIONS; ADR-007 credential-channel dimension (A7); OPS-KEYS-001 key custody.
**Related:** PRODUCT_SPEC requirements BP-BLUEPRINT-0112-001, BP-BLUEPRINT-0122-001, BP-BLUEPRINT-0127-001, BP-SESSION-CREATE-001, BP-SESSION-ELEVATE-001, BP-SESSION-LIST-001, BP-SESSION-REFRESH-001, BP-SESSION-REVOKE-001, BP-SESSION-REPLAY-001, BP-SESSION-REPLAY-CAPTURE-001 (BLUEPRINT.md sections 4.3, 4.4, 15.2, 16.6; candidates BP-CAND-0107, 0112, 0117 to 0127, 0136, 0147, 0149, 0150, 0154, 0155, 0243, 0381, 0419, 0433, 0455, 0456); AUTH-WEB-AC-001 to 010; docs/architecture/specs/BFF_SESSION_STORAGE_SPEC.md and SECURITY_SPEC.md; ADR-005, ADR-006, ADR-007; owner decisions OWNER-IDENTITY-001, LB-06-F08, AUTH-CEREMONY-LIFETIMES, OPS-KEYS-001, OPS-KEYS-001-CUSTODY, D3-SESSION-FORWARDING, D3-SESSION-NAT-BUDGETS, ADR-007-A7, LB-18, LB-26; release profile FIRST_SCHOOL_PORTAL_V1 list A rows 4 to 9 and the added MFA/elevation rows.

---

## User Stories

### US-42.1: Browser authentication stays inside NestJS and is reported honestly
**As a** security reviewer and release owner  
**I want to** start, callback and recovery ceremonies to be invoked only through NestJS, to produce no provider token or session transition when a ceremony is disabled or its state is substituted, and for current-state reports to separate additive BFF components from the joined migration  
**So that** the portal never orchestrates provider authentication and nobody claims the BFF is either absent or finished when it is neither

**Priority:** P1  
**Independent test:** Call the callback with a substituted state or a disabled ceremony: no cookie, no token and no session row result; the inventory report lists the additive BFF files separately from the missing portal routing.  
**Acceptance scenarios:** see ### US-42.1 under Acceptance Criteria

### US-42.2: Native Bearer tokens yield only current application authority
**As a** backend authorization owner  
**I want to** a Bearer token with the wrong issuer, audience, signature or expiry, or from a revoked provider session, to be denied before any business scope is resolved, and a valid token to still need current principal and resource authority  
**So that** signature validity alone never grants access

**Priority:** P2  
**Independent test:** Present a correctly signed but revoked-session token: denied before tenant resolution; present a valid token for a revoked grant: denied by authorization.  
**Acceptance scenarios:** see ### US-42.2 under Acceptance Criteria

### US-42.3: Create one surface-appropriate session only after an enabled ceremony
**As a** staff member signing in  
**I want to** a session created only after an enabled ceremony and live principal resolution, with only an opaque cookie and CSRF contract in the browser  
**So that** credential confusion, fixation, stale authority, wrong origin or concurrent creation can never give anyone a session for another scope

**Priority:** P1  
**Independent test:** Sign in, then inspect browser storage, cache and logs: only the `__Host-bp_session` cookie and the CSRF proof exist; a seeded provider-token canary is absent everywhere.  
**Acceptance scenarios:** see ### US-42.3 under Acceptance Criteria

### US-42.4: Step up with a bounded, purpose-specific elevation
**As a** platform operator or school administrator  
**I want to** a fresh current-password plus TOTP ceremony to give a short elevation bound to one purpose, which cannot be reused for another operation, after session rotation or factor removal  
**So that** granting authority, changing factors or changing tenant lifecycle always needs a fresh proof, and a notification or weaker fallback never stands in for it

**Priority:** P1  
**Independent test:** Use a TOTP proof for grant issue, then try to reuse it for another purpose: denied; remove the factor: the elevation and all sessions end.  
**Acceptance scenarios:** see ### US-42.4 under Acceptance Criteria

### US-42.5: See and revoke my own active sessions without exposing credentials
**As a** any signed-in staff member  
**I want to** list privacy-safe facts of my active sessions with opaque revoke references  
**So that** I can end a session on a lost device and no one can enumerate another person's sessions or read credentials

**Priority:** P3  
**Independent test:** List sessions: only device class, coarse location/time and an opaque revoke reference are returned; another user's session reference returns 404.  
**Acceptance scenarios:** see ### US-42.5 under Acceptance Criteria

### US-42.6: Refresh produces one current chain or explicit reauthentication
**As a** staff member whose session refreshes in the background  
**I want to** concurrent refresh, replay, theft, provider outage and lost responses to yield exactly one current session chain or an explicit revoked or reauthenticate state  
**So that** two live successors never exist and a possibly consumed token is never replayed

**Priority:** P1  
**Independent test:** Race two refreshes on two instances and lose the provider response: one chain remains or the session is terminally fenced with a generic reauthentication prompt.  
**Acceptance scenarios:** see ### US-42.6 under Acceptance Criteria

### US-42.7: Revocation is observed at the next protected boundary everywhere
**As a** administrator revoking access (including staff exit)  
**I want to** revoking one or all selected sessions and device registrations to take effect at the durable backend boundary on every instance, for reads, polls, writes and offline replay  
**So that** a stolen handle, a stale cache or a replayed request never succeeds after revocation, while required recovery identity is preserved

**Priority:** P1  
**Independent test:** Revoke on instance A while instance B serves a cached authorization: B denies at the next protected request; a prior handle replayed through reads and unsafe writes is denied.  
**Acceptance scenarios:** see ### US-42.7 under Acceptance Criteria

### US-42.8: Session replay and screen capture are off by default and allowlisted
**As a** privacy officer  
**I want to** session replay to capture nothing outside a separately approved allowlist, to stay off by default and to stop immediately on withdrawal or kill switch  
**So that** credentials, grades, health data and device fingerprints never leave the device through a replay or crash payload

**Priority:** P3  
**Independent test:** Run the portal and the native app with default configuration: no replay SDK is loaded and no replay request is made; seeded sensitive canaries never appear in any payload.  
**Acceptance scenarios:** see ### US-42.8 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0112-001): Portal login, signup, OAuth completion, refresh, recovery, reauthentication, MFA elevation and logout MUST be mediated by versioned NestJS endpoints; redirecting to an identity provider is not authority. Invoking start, callback or recovery for a disabled ceremony or with a substituted state, PKCE verifier, redirect destination or concurrent attempt MUST produce no portal provider token and no session transition, and the attempt MUST be invalidated with an approved recovery path. *Verified by:* BP-BLUEPRINT-0112-AC-001.
- **FR-002** (BP-BLUEPRINT-0112-001): Direct provider Auth from browser code (`persistSession: true` Supabase client in `apps/portal/src/integrations/supabase/client.ts`, `supabase.auth.signInWithOAuth` in the Google SSO setup page) is a documented transitional non-conformance and release blocker and MUST be removed before activation; direct provider Auth stays limited to Flutter and explicitly authorized non-browser clients. *Verified by:* BP-BLUEPRINT-0112-AC-001.
- **FR-003** (BP-BLUEPRINT-0122-001): Native Bearer validation MUST check signature, issuer, audience, expiry and the live provider session, then resolve live session, user, tenant, role, subscription and revocation state; a wrong issuer, audience, signature, expiry or a revoked provider session MUST be denied before any business scope is resolved, and a valid token still needs current principal and resource authority. Production provider-session checks have no positive cross-request cache (FR-015), fail closed on error or a 1000 ms application wait, and supplement rather than replace backend logout cutoffs. Provider-direct abuse controls, closed public ceremonies and hosted residuals follow INV-SEC-146 / SECURITY_SPEC 1.2.1. *Verified by:* BP-BLUEPRINT-0122-AC-001; `backend/src/auth/web-credentials/provider-edge-liveness.spec.ts`; gate [71] provider-edge/probe tests; deployment retests in `docs/ops/PROVIDER_AUTH_SETTINGS.md` (not unit-test release evidence).
- **FR-004** (BP-BLUEPRINT-0122-001): The authentication layer MUST derive `credential_channel` in {BFF_SESSION, BEARER} after authentication (never from a header, query, claim or payload); for FIRST_SCHOOL_PORTAL_V1 every enabled user operation names BFF_SESSION only, so a Bearer-authenticated request to an enabled operation is denied at stage two with the registered 503 (ADR-007-A7). *Verified by:* BP-BLUEPRINT-0122-AC-001.
- **FR-005** (BP-BLUEPRINT-0127-001): Current-state reporting MUST inventory the additive BFF store, crypto, provider-exchange and intake files separately from portal routing and end-to-end ceremonies; absence of joined proof blocks activation but MUST NOT justify claiming that all BFF implementation is absent, and browser and native credential non-conformances MUST remain explicit. *Verified by:* BP-BLUEPRINT-0127-AC-001.
- **FR-006** (BP-SESSION-CREATE-001): A session MUST be created only after an enabled ceremony and live principal resolution, bound to the surface-appropriate credential contract; credential-mode confusion, fixation, stale authority, wrong origin or device and concurrent creation MUST NOT issue a session for another scope. Tenant, role and elevation narrowed between login and first request MUST NOT render protected data or grant stale access. *Verified by:* BP-SESSION-CREATE-AC-001, BP-BLUEPRINT-0107-R01-AC-001
- **FR-007** (BP-SESSION-CREATE-001): The browser MUST hold only an opaque `__Host-bp_session` cookie (`Secure`, `HttpOnly`, `Path=/`, no `Domain`) and a session-bound CSRF proof; the plaintext handle is never stored server-side (keyed HMAC digest only), the provider access/refresh pair is encrypted with AES-256-GCM bound to session, user, scope and generation as associated data, and a seeded provider-token canary MUST fail any browser, cache, storage or log inspection. *Verified by:* BP-BLUEPRINT-0117-R01-AC-001, BP-BLUEPRINT-0381-R01-AC-001
- **FR-008** (BP-SESSION-CREATE-001): Every unsafe cookie-authenticated request MUST present an exact allowed Origin, valid Fetch Metadata and a valid session-bound CSRF header, failing closed before any business effect; a request carrying both the portal cookie and a Bearer credential MUST be rejected as ambiguous before subscription or resource guards. Login attempts are single-use, expiring and captured before the provider ceremony. *Verified by:* BP-BLUEPRINT-0121-R01-AC-001, BP-BLUEPRINT-0136-R01-AC-001
- **FR-009** (BP-SESSION-ELEVATE-001): Elevation MUST be bounded and purpose-specific after the approved fresh ceremony (current password plus fresh TOTP, valid 15 minutes, bound to that purpose per LB-06-F08). A wrong purpose, expiry, cached claim, session rotation or factor removal MUST NOT reuse an elevation for another operation; a recent factor reused for another purpose or after rotation MUST be denied and a notification acceptance MUST NOT establish authorization. *Verified by:* BP-SESSION-ELEVATE-AC-001, BP-BLUEPRINT-0118-R01-AC-001
- **FR-010** (BP-SESSION-ELEVATE-001): When the stronger factor is unavailable the system MUST deny elevation unless that exact recovery path is approved for the purpose, principal and risk; there is no automatic weaker success and no SMS or email fallback. Factor enrolment or replacement MUST bind to the exact current session and principal (swapped browser, subject, tenant or stale session denied) and an authorized replacement rotates or revokes affected assurance; local biometric success never creates server elevation. *Verified by:* BP-BLUEPRINT-0149-R02-AC-001, BP-BLUEPRINT-0150-R02-AC-001
  - *Way in to two-step sign-in (FR-010.a, 2026-12-23).* Every signed-in person MUST be able to reach `/security/mfa`, the page that replaces an authenticator, from the header account menu and from the command palette, whatever their grants or role labels. Both show it only in a build that serves the page: a release build refuses `/security/mfa` until the owner's profile list admits it. *Verified by:* `apps/portal/src/tests/routes/FR-010.security-mfa-way-in.test.tsx`.
- **FR-011** (BP-SESSION-LIST-001): The session list MUST expose only approved privacy-safe metadata and opaque revoke references, never raw access or refresh credentials, and one user's or tenant actor's request MUST NOT enumerate another principal's sessions; a security actor needs explicit scope, reason and audit. *Verified by:* BP-SESSION-LIST-AC-001.
- **FR-012** (BP-SESSION-REFRESH-001): Refresh MUST rotate one session with durable single-use or compare-and-swap semantics: claim ACTIVE to REFRESHING with one generation/attempt CAS before provider I/O, finalize only the exact attempt, rotate the handle and encrypted token generation together, and treat a failed or ambiguous provider exchange as a terminal fence requiring reauthentication; a lease timeout is not permission to replay a possibly consumed token and no raw fallback HTTP replay is allowed. Backend exchanges MUST preserve per-account provider limiter isolation on the configured private transport (INV-SEC-196 / SEC-087), with normalized identifier attribution for password/probes and provider-subject attribution for refresh and authenticated ceremonies; managed-provider capacity/residuals remain deployment prerequisites. *Verified by:* BP-BLUEPRINT-0120-R01-AC-001, BP-BLUEPRINT-0123-R01-AC-001, BP-BLUEPRINT-0126-R01-AC-001; gate [98] transport/composition and real-provider account-isolation proofs.
- **FR-013** (BP-SESSION-REFRESH-001): Concurrent refresh, replay, theft, provider outage and lost response MUST produce one current chain or an explicit revocation or reconciliation with no two live successors; ciphertext MUST NOT be swappable across scope or generation; idle, absolute and access limits MUST come from the approved server policy (provisional OPS-KEYS-001 values: idle 3600 s, absolute 43200 s, login attempt 300 s, refresh attempt 30 s, provider timeout 10000 ms) and an altered configuration MUST fail the release comparison at its exact boundary and skew. *Verified by:* BP-SESSION-REFRESH-AC-001, BP-BLUEPRINT-0119-R01-AC-001, BP-BLUEPRINT-0120-R01-AC-001, BP-BLUEPRINT-0419-FRESH006-AC-002
- **FR-014** (BP-SESSION-REFRESH-001): Local biometric success MUST NOT create server elevation, and identity-opaque recovery MUST NOT reveal whether an account exists; the portal MUST expose only the opaque HttpOnly session and CSRF contract through login, refresh and business traffic. *Verified by:* BP-BLUEPRINT-0381-R02-AC-001, BP-BLUEPRINT-0419-FRESH006-AC-002
- **FR-015** (BP-SESSION-REVOKE-001): Revocation of one or all selected sessions and device registrations MUST be a durable backend transition observed at the next protected boundary, event poll, push registration and offline replay on every disposable instance; positive local caches, token expiry alone and best-effort invalidation are insufficient, and revocation is terminal and wins over late finalization. Revocation and expiry MUST apply exactly at the configured idle, absolute and access boundary and skew; faults during revocation (provider outage, partial storage failure, concurrent rotation, response loss) MUST leave one current chain or an explicit terminal or unavailable state with generic reauthentication and ambiguous provider logout reconciled; and a stolen handle, fixation, clock expiry, stale instance, offline replay or relationship narrowing MUST deny the newly unauthorized action while preserving the required recovery identity. *Verified by:* BP-SESSION-REVOKE-AC-001, BP-BLUEPRINT-0119-R02-AC-001, BP-BLUEPRINT-0125-R01-AC-001, BP-BLUEPRINT-0126-R02-AC-001, BP-BLUEPRINT-0155-R01-AC-001
- **FR-016** (BP-SESSION-REVOKE-001): Password reset or change, account or tenant suspension, role removal and recovery MUST revoke or fence the applicable provider and BFF sessions at the configured scope without deleting unrelated principal history; the completion response being lost MUST reconcile once and a failed notification MUST NOT mean recovery failed or authorized itself. Credential-changing link completions MUST be exclusive per account and purpose under INV-SEC-165; sibling leases and consumed siblings refuse before provider I/O. *Verified by:* BP-BLUEPRINT-0124-R01-AC-001, BP-BLUEPRINT-0147-R02-AC-001; `backend/src/auth/web-ceremonies/ceremony-link.store.spec.ts` and `backend/src/auth/web-ceremonies/fr-016-recovery-revocation.pglite.repo-contract.test.ts` (INV-SEC-165 sibling race).
- **FR-017** (BP-SESSION-REVOKE-001): At an effective exit the system MUST revoke specified access at the next boundary, preserve authorized one-purpose document access and indeterminate payroll recovery where those features exist, and report each asset, handover and retention item separately under interruption; for FIRST_SCHOOL_PORTAL_V1 staff exit is grant revocation plus session revocation. *Verified by:* BP-BLUEPRINT-0243-R01-AC-001
- **FR-018** (BP-SESSION-REVOKE-001): Revoking the exact browser session through its current authorized ceremony MUST clear its cookie and permitted local private state, deny prior session material replayed through BFF reads and unsafe writes after the revocation is observed, leave another current session separately governed, keep provider credentials out of browser-visible state and reconcile response loss to the same revocation; privacy-safe session facts only are listed, and revoking one or all sessions during refresh and offline work uses a fenced generation, with policy-required unsynced work preserved for reconciliation under the approved custody policy and inaccessible to the next principal. *Verified by:* BP-BLUEPRINT-0154-R01-AC-001, BP-BLUEPRINT-0381-R03-AC-001
- **FR-019** (BP-SESSION-REPLAY-001): Session replay MUST be default off with excluded screens and fields, dynamic-content, accessibility-input, native and web variants, consent-withdrawal, provider-outage and kill-switch behaviour proving zero capture outside the allowlist. *Verified by:* BP-SESSION-REPLAY-CAPTURE-AC-001.
- **FR-020** (BP-SESSION-REPLAY-CAPTURE-001): Replay MUST capture only a separately approved allowlisted low-risk surface under its own event inventory, retention and kill switch: approving operational latency counters MUST NOT enable crash payloads or replay; withdrawing analytics consent with queued events MUST make replay obey the distinct inventory; grade, health, device-fingerprint and source-map canaries in a crash or replay payload MUST be denied, and a known withdrawal MUST stop queued replay immediately. *Verified by:* BP-SESSION-REPLAY-CAPTURE-AC-001, BP-BLUEPRINT-0433-R04-AC-001, BP-BLUEPRINT-0455-R04-AC-001, BP-BLUEPRINT-0456-R03-AC-001.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0112-001`, `BP-BLUEPRINT-0122-001`, `BP-BLUEPRINT-0127-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-SESSION-CREATE-001`, `BP-SESSION-ELEVATE-001`, `BP-SESSION-REFRESH-001`, `BP-SESSION-REVOKE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-SESSION-LIST-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-SESSION-REPLAY-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |
| `BP-SESSION-REPLAY-CAPTURE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 enables BP-SESSION-CREATE-001, -REFRESH-001 and -REVOKE-001 (list A rows 7 to 9) and, through LB-05 and LB-06-F08, BP-IDENTITY-MFA-001 and BP-SESSION-ELEVATE-001 for operator and school-administrator principals; BP-SESSION-LIST-001 and both session-replay rows are not enabled; native Bearer and the native custody path are disabled (ADR-007-A7, RG-C6 N/A receipt).
- ADR-005 is accepted but its implementation is an open release blocker: the portal still persists a Supabase browser session, its CSRF value is client-generated and not session-bound, and the portal Vercel routing has only the SPA fallback (no `/api` rewrite ahead of it).
- The additive BFF slice exists in `backend/src/auth` (store, crypto, provider exchange, intake guard, authenticator, lifecycle helper and their specs) but forms no joined login/callback/refresh/recovery/MFA/logout migration.
- The session lifetimes are provisional OPS-KEYS-001 values calibrated on staging; the ceremony budgets are those of AUTH-CEREMONY-LIFETIMES (recovery link 1800 s, setup link 259200 s, issue limit 3 per 3600 s per account and purpose, claim attempts 3, verification 3 per 900 s); lockout is BFF-native only (J-C10).
- The native custody target (proposed `INV-SEC-022`, a NEW-CLAUSE) is not approved: Flutter today persists a whole Supabase session through `SecureSupabaseLocalStorage`, and the native release profile stays disabled until the threat-model/ADR decision and proof exist.
- Session replay, product analytics and browser diagnostics are off in every release environment (LB-26); no replay SDK is a dependency of the release artifact.

## Edge Cases

- Two tabs refresh at the same instant on two instances: one claims, the other sees the fenced state and re-reads; no second successor.
- The provider returns after the BFF claim timed out: the late response cannot finalize an expired claim; the chain is fenced and the user must sign in again.
- The browser sends a cookie and an Authorization header: rejected as ambiguous before any guard, even if both are valid.
- A cross-site form post or a request with null/wrong Origin reaches an unsafe route: denied before any effect; a valid same-origin request still works.
- A user is suspended while logged in on web and native: both surfaces deny at their next protected boundary; unrelated principal history is untouched.
- Response lost after revoke or after recovery completion: replay reconciles to the same revocation; no second effect; a failed notification does not mean failure.
- Clock skew at the idle or absolute boundary: tests at exact boundary and skew; server clock is authoritative.
- A second TOTP factor is removed: all sessions of the principal end and elevation is invalid; re-enrolment needs a fresh proof.
- A shared classroom device: idle expiry signs out; logout clears cookie and permitted local private state; the next principal cannot read residual data.
- Offline replay after revocation (native, later profile): denied at the server; policy-required unsynced work is preserved or quarantined, never silently deleted.
- An old portal page open after revocation: its next request is denied and it shows the revoked state, not stale data.
- A school behind one NAT with many staff signing in at once: login budgets are per submitted identifier (D3-SESSION-NAT-BUDGETS), not per address, so one person cannot lock out the school.

## Success Criteria

- **SC-001**: After login, refresh, reload, cross-tab activity, offline use and logout, a browser test with a seeded token-shaped canary finds no Supabase access or refresh token in any storage, cache, application state, log or service-worker cache (AUTH-WEB-AC-001).
- **SC-002**: The production response sets only the opaque handle cookie with all required attributes and no `Domain`; HTTP, malformed host, subdomain injection and preview-origin misuse are rejected (AUTH-WEB-AC-002).
- **SC-003**: Stolen database rows without the plaintext handle, guessed or old rotated handles, revoked or expired sessions, duplicate refreshes and interrupted rotation cannot authenticate or resurrect a session (AUTH-WEB-AC-003).
- **SC-004**: Cross-site, null/wrong Origin, invalid Fetch Metadata, missing or stale CSRF, wildcard CORS and cookie-plus-Bearer requests are denied before any effect while a valid request succeeds (AUTH-WEB-AC-004).
- **SC-005**: A role, tenant, organization, subscription, account-status, MFA or revocation change takes effect at the next protected boundary on every instance in the two-instance proof (AUTH-WEB-AC-005, -007).
- **SC-006**: Reverting each enforcement boundary (token storage prohibition, cookie flags, handle hashing, rotation CAS, origin/CSRF validation, authority recheck, log redaction, API-before-SPA routing) makes its focused adversarial test fail and restoring it passes (AUTH-WEB-AC-010).
- **SC-007**: No unsafe elevation reuse across purposes in the acceptance matrix; zero SMS/email fallbacks to elevation.
- **SC-008**: Zero session-replay or analytics requests are made by the release artifact under default configuration.
- **SC-009**: All 36 `ac_map` entries have named anchors per task and `check_specs.py` exits 0 for this feature.

---

## Data Ownership & Isolation

Sessions are tenant-aware by explicit scope: a pretenant row is `identity` scoped and grants no business authority; a `tenant` row carries the server-derived tenant id; missing scope never means all tenants (BFF_SESSION_STORAGE_SPEC). Every use revalidates live principal and applicable resource authority before effects. Prisma connects as `service_role` and bypasses RLS, so the store's explicit predicates and transitions are the server boundary; RLS is enabled and no client role may access the session tables or functions.

| Rule | Requirement |
|------|-------------|
| **Credential channel** | Derived after authentication; the FIRST_SCHOOL_PORTAL_V1 manifest names BFF_SESSION only, so Bearer to an enabled operation is denied. |
| **Session scope** | Identity-scope sessions run only ceremonies (setup, recovery, MFA enrolment); tenant-scope sessions are bound to one tenant, and the leaf school is resolved from live principal authority on every use, never from the cookie or a client claim (ADR-006); scope, identity and absolute expiry never change in place. |
| **Listing** | A principal lists only their own sessions; a security actor needs explicit scope, reason and audit and sees no credentials. |
| **Revocation scope** | Applicable, not blanket all-tenant (BP-CAND-0124): password change revokes the principal's sessions per configured scope; tenant suspension revokes that tenant's sessions; native provider-session tracking is not altered by BFF logout. |
| **Elevation** | Bound to principal, session, purpose and 15-minute window; applies to the MFA population defined by live grants, never by role label. |
| **Cross-scope** | Another principal's or tenant's session reference returns 404; denials log opaque ids. |
| **Operator** | The platform operator can revoke one/all sessions and disable portal cookie auth without affecting Flutter Bearer validation (AUTH-WEB-AC-009), with explicit scope, reason and audit. |

---

## Key Entities

- **BffSession**: keyed handle digest, encrypted provider token pair (versioned envelope), scope tag (identity or tenant), tenant id, principal epoch, generation, state (ACTIVE, REFRESHING, REVOKED, EXPIRED, FENCED), idle and absolute expiry.
- **LoginAttempt**: single-use, expiring, captured before the provider ceremony, bound to verified user and principal epoch.
- **PrincipalEpoch**: identity-scoped counter incremented by global BFF logout.
- **SessionEvent**: minimal typed event committed in the same transaction as the state change.
- **CsrfProof**: session-bound value derived server-side.
- **Elevation**: purpose, principal, session, factor, expiry.
- **FactorEnrolment**: provider TOTP factor binding to principal and session.
- **SessionFact** (list view): privacy-safe metadata plus opaque revoke reference.
- **ReplayPolicy** (default off): allowlisted surfaces, excluded fields, kill switch.

---

## API Requirements

Versioned NestJS auth operations with class-validator DTOs (`forbidNonWhitelisted`) and Swagger decorators; browser DTOs are allowlisted and never return database rows or provider payloads. Browser calls go through the same-origin `/api` rewrite ahead of the SPA fallback. Rows 4 to 9 and the MFA/elevation rows are the only proposed-ENABLED ones in the draft, unapproved FIRST_SCHOOL_PORTAL_V1 (PRE_PRINCIPAL ceremonies sit in the publication baseline, J-C11).

| Method | Path | Purpose | Idempotency / limits | Authorization predicate |
|--------|------|---------|----------------------|-------------------------|
| `POST` | `/auth/web/login` | Password ceremony; creates the session and sets the cookie | single-use login attempt; per-identifier throttle | PRE_PRINCIPAL; enabled ceremony; live principal resolution |
| `POST` | `/auth/web/refresh` | Rotate the session (CAS claim) | one attempt per claim; generic failure | cookie session + CSRF + Origin/Fetch Metadata |
| `POST` | `/auth/web/logout` | Revoke exact session, clear cookie | revocation-only lookup via historical digest | cookie + CSRF + exact Origin |
| `POST` | `/auth/web/sessions/revoke-all` | Revoke all sessions of the principal (and increment epoch) | `Idempotency-Key` header plus `intent_id`; a replay returns the first revocation outcome | cookie + CSRF; step-up when revoking another principal |
| `GET` | `/auth/web/sessions` | Privacy-safe list (<= 100) with opaque revoke refs | n/a | own principal only (disabled in V1) |
| `POST` | `/auth/web/sessions/{ref}/revoke` | Revoke one listed session | `Idempotency-Key` header plus `intent_id`; revocation is terminal, so a replay after success returns the same outcome | own principal; ref resolves in scope |
| `POST` | `/auth/web/elevate` | Fresh password + TOTP for one purpose, 15-minute window | purpose-bound; a TOTP code is single-use within its time step (a replayed code in the same step is denied); failed verifications share the AUTH-CEREMONY-LIFETIMES budget of 3 per 900 s per principal and purpose, after which elevation for that purpose is denied with `429` until the window ends (no account lockout, no weaker fallback) | session + MFA population |
| `POST` | `/auth/mfa/enroll`, `/auth/mfa/verify`, `/auth/mfa/replace` | TOTP enrolment, challenge, replacement | bound to session and principal; same 3 per 900 s verification budget and single-use-per-step rule | session + step-up |
| `POST` | `/auth/recovery/start`, `/auth/recovery/complete`, `/auth/setup/complete` | Identity-opaque recovery and setup by emailed link | issue limit 3/3600 s per account and purpose; claim attempts 3; link lifetimes 1800 s and 259200 s | PRE_PRINCIPAL; single-use, time-bounded, origin-bound |
| `POST` | `/auth/session/login` (existing) | Records a successful login (audit) | n/a | authenticated; moved behind the BFF |

Bearer (native) validation stays in the NestJS guard path (`supabase.strategy`, `supabase.guard`) and is denied for enabled operations by the credential-channel rule. Error contract: 400, 401 (generic authentication failure, never account-existence), 403 (CSRF/Origin/ambiguous credential), 404 (cross-scope session reference), 409 (stale generation), 429 (throttle), 503 (storage unavailable, pending migration, release authority). No endpoint returns a provider token, handle plaintext or raw provider error.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) and Flutter (Material 3/Cupertino) screens are credential-free by construction; the portal holds no token and no Supabase auth client.

- **Sign in** (portal `Auth`): email and password, generic failure copy, throttled state ("Too many attempts. Try again later."), maintenance/auth-unavailable state when the BFF is disabled; no OAuth, passkey, magic link or OTP buttons (OWNER-IDENTITY-001).
- **Recovery and setup**: identity-opaque confirmation ("If this address can sign in, we sent a link."), expired/used link recovery ("Ask your administrator for a new invitation"), password policy (12 characters minimum).
- **MFA**: enrolment of two TOTP factors on two devices or apps at first sign-in for the MFA population; challenge; step-up dialog stating the purpose and 15-minute window; no SMS/email fallback; operator-assisted reset path text.
- **Sessions** (later profile): list with device class and coarse time, "Sign out this device", "Sign out everywhere".
- **States**: loading, error, auth-unavailable, revoked (content locked before redirect), expired (re-login with draft kept only as the profile allows), offline (portal: explicit offline state, nothing saved), degraded provider ("Sign-in is temporarily unavailable"), unsupported client version (native).
- **Flutter** (`apps/flutter/lib/features/auth/screens`): login, MFA-required, password-change-required and identity-unavailable screens show the same generic copy; no screen displays or logs a token; the app never calls Supabase business services.
- **Accessibility**: WCAG 2.2 AA, 48 px targets, labelled inputs and errors, announced throttle and lockout states, no CAPTCHA-only paths, TOTP entry with paste support and screen-reader hints; verified in the LB-24 matrix.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Existing additive migration (BFF_SESSION_STORAGE_SPEC) is the base: a server-authentication table separate from the advisory `user_sessions` audit table; identity-scoped principal epochs; single-use expiring login attempts; minimal typed session events committed with state changes. This feature adds only what its ACs need and does not weaken it.

| Table / column | Key columns | Constraints |
|----------------|-------------|-------------|
| `bff_sessions` | `handle_digest` (HMAC-SHA-256 with key version prefix), `ciphertext` (AES-256-GCM envelope: version, key version, nonce 12 bytes, tag 16 bytes), `scope` (`identity`/`tenant`), `tenant_id`, `user_id`, `principal_epoch`, `generation`, `state`, `idle_expires_at`, `absolute_expires_at`, `prior_handle_digest` (revocation locator only) | scope tag NOT NULL; tenant scope requires `tenant_id`; unique digest; terminal rows erase ciphertext; RLS on, no client role |
| `bff_login_attempts` | `attempt_id`, `verified_user_id`, `epoch`, `expires_at`, `consumed_at` | single-use; expiry mandatory |
| `bff_principal_epochs` | `user_id`, `epoch` | row lock order: principal before session |
| `bff_session_events` | `session_id`, `user_id`, `type`, `occurred_at` | inherited binding; in the same transaction as the state change |
| `session_elevations` (new) | `session_id`, `principal_id`, `purpose`, `factor_id`, `expires_at` | unique active per (session, purpose); invalidated on rotation and factor change |
| `mfa_factor_bindings` (new or existing provider mirror) | `principal_id`, `session_id` at enrolment, `provider_factor_id` | binding to exact principal; the legacy BrightPath-owned factor store is retired (BP-BLUEPRINT-0144-R02-AC-001) |
| `session_facts` (view) | opaque ref, device class, coarse time | no credential columns |

Session keys are generated by the owner on his own machine, pasted once into Vercel as Sensitive variables, never written to a file, note or backup; staging and production differ; key rotation uses a read-old/write-new overlap (ADR-005 point 3, OPS-KEYS-001-CUSTODY). Expired attempt, history and event cleanup follow the operations-approved schedule. The generic offline queue and the stale service worker are retired (LB-18).

---

## Security, Privacy & Offline

**Threats.** XSS reading provider tokens; CSRF and cross-origin writes; cookie plus Bearer confusion; session fixation, theft and replay; concurrent refresh producing two successors or resurrecting a session; provider response loss causing token reuse; stale-instance authorization; elevation reuse across purposes and weaker-factor downgrade; account enumeration; credential-stuffing and per-address lockout of a NAT'd school; leaked secrets or keys; replay or crash SDKs exfiltrating sensitive content; stolen database rows; backups holding secret-bearing session data.

**PII and secret classes.** Provider tokens and BFF ciphertext are a secret-bearing class (ADR-005); handle digests are not credentials; session facts are low-sensitivity personal data; TOTP secrets stay with the provider and never appear in logs, telemetry, queues or URLs (SEC-AUTH-AC-001 to 003, BP-IDENTITY-MFA-AC-001 canaries).

**Audit events.** `session.created/refreshed/revoked`, `session.denied` (reason code only), `elevation.granted/expired`, `mfa.enrolled/replaced`, `csrf.denied`, `ceremony.denied`, `credential_mode.rejected`. Signals: `session-policy drift`, `rotation/replay/storage failure`, `ambiguous refresh and replay attempt`, `continuing revoked-session access`, `stale-instance revocation success`, `credential canary/CSRF denial`, `operation_admission_denied`, `credential_mode_rejected`, `session-revocation lag`. Recovery: revoke BFF sessions and show auth unavailable, fence the chain and recover by a fresh ceremony, disable portal cookie auth and force re-login without affecting Flutter Bearer validation.

**Offline.** Portal: online-only; no credential, token or business data in IndexedDB/localStorage or a service-worker cache; the retirement worker is the only permitted script (J-C23). Native (later profile): a refresh-only (or proven opaque) provider representation in the one platform adapter, access token in request-lifetime memory only, no credentials in SharedPreferences, SQLite, logs, analytics, crash reports, URLs or queued mutation bodies; revocation and custody-aware quarantine or purge rules apply to unsynced intent.

**Abuse controls.** Per-submitted-identifier and coarse per-address budgets (J-C22), ceremony issue and claim budgets, generic failures with anti-enumeration timing evidence required before activation, no provider headers or cookies forwarded, redirects disabled in provider exchange, bounded response and token sizes.

---

## Non-Functional Requirements

- **Performance.** No numeric latency, launch or data budget is approved yet (UX_SPEC section 9; OWNER-UX-001 Q1): thresholds are frozen from measurement, not from this draft. Measurement targets are the named low-end Android phone (Android Go class, at most 3 GB RAM, bought by 2026-11-06) over a profile no better than Lighthouse Slow 4G (about 1.6 Mbps, 150 ms round trip), and current Chrome/Edge on Windows 10/11 laptops. Until frozen, each acceptance run records the measured p95 of its operations as evidence; list endpoints are keyset paginated at 100 rows or fewer.
- **Scale.** Capacity-planning limits of the first profile are 1 tenant, 1 school, up to 1,500 enrolments and 150 staff accounts (FIRST_SCHOOL_PORTAL_V1 section 9); designs must not preclude group tenants with several sibling leaf schools (ADR-006) or the 54-country reach objective, and isolation is proved with two tenants and two sibling leaves.
- **Availability and RPO/RTO.** Online-only portal; the recovery point is every acknowledged server commit; unsaved device input is lost and the UI says so. This feature claims no RPO/RTO figure of its own and inherits the platform backup and restore evidence (LB-32).
- **Localisation.** English-only UI in release 1; school-local dates use the configured IANA timezone and calendar semantics (BP-GLOBAL-AC-006); money is exact minor units with an explicit currency; long, multi-part and non-Western names must not corrupt identity (UX-LOCALE-AC-001).
- **Accessibility.** WCAG 2.2 AA on every enabled screen, 48 x 48 px minimum targets, keyboard and screen-reader operability, state never conveyed by colour alone (BP-GLOBAL-AC-008).
- **Retention.** Retention periods are legal values supplied by counsel (LB-08); this specification fixes no period.
- **Feature-specific.** The refresh path holds no database transaction across provider I/O; provider timeout 10000 ms (provisional); a login attempt lives 300 s and a refresh attempt 30 s (OPS-KEYS-001, calibrated on staging; lifetimes may be shortened at any time and lengthened only after a staging run shows more than 1 percent login 429s or refresh failures).
- **Disposable instances.** No correctness dependency on process memory: independent Vercel instances can create and consume the same valid session; concurrent refresh and revocation have one deterministic outcome (AUTH-WEB-AC-007).
- **Latency.** Authority revalidation per request is a bounded indexed read; numeric p95 targets are frozen from LB-24 measurement, not set here.
- **Scale.** 150 staff accounts in the first profile behind possibly one shared address; designs must also scale to group tenants and 54-country reach.
- **Retention.** Terminal session rows erase ciphertext immediately; handle digests and events are retained per the operations schedule and LB-08; no plaintext handle is ever retained.

---

## Observability & Operations

- **Logs.** Structured and redacted: requestId, method, route template, status code, duration, release SHA and opaque tenantId/userId only (LB-26). No emails, IPs, tokens, free text, amounts or protected identifiers in log lines, error reports or metric labels; stable error codes replace raw exception text.
- **Audit.** Every protected mutation writes its audit fact in the same transaction (BP-AUDIT-WRITE-001); denial events are logged with opaque identifiers.
- **Telemetry limits.** Product analytics and session replay are off (LB-26); backend error diagnostics only after the seeded-canary scrub test passes; no browser telemetry provider.
- **Alerts and SLO impact.** Alert thresholds are owner values from OPS-ALERTING-001; this feature adds the named signals below to that list and no SLO of its own.
- **Signals and metrics.** The signals above plus: session creation, rotation, denial reason, revocation lag, refresh failure, suspected replay, CSRF denial, provider outage (AUTH-WEB-AC-009), login 429 rate per identifier, ceremony issue/claim rejections, elevation grants per purpose.
- **Redaction.** No token, cookie, handle, key, email, IP or provider payload in logs or metric labels; stable error codes only; request-log fields limited to requestId, method, route template, status, duration, release SHA and opaque ids (LB-26).
- **Runbook entries.** (1) Revoke one/all sessions and disable portal cookie auth (kill switch `BFF_WEB_SESSION_ENABLED`), forcing re-login without touching Bearer validation; (2) key rotation with overlap and retirement; (3) respond to a suspected replay or compromise; (4) operator-assisted MFA reset after out-of-band verification (owner performs through the provider admin surface, revokes all sessions, forces re-enrolment, notifies the principal and the second administrator); (5) handle provider outage (auth-unavailable state).
- **Alerts.** Owner thresholds from OPS-ALERTING-001; the BFF abort criteria feed the staging and cutover go/no-go.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation and recovery |
|---------|-----------|------------------------|------------------------------|
| Network loss during login or refresh | request error | explicit offline/auth-unavailable state; nothing saved | retry; refresh ambiguity requires fresh login |
| Provider outage | exchange timeout/5xx | "Sign-in is temporarily unavailable" (generic) | no application retry; fence ambiguous refresh; reauthenticate after recovery |
| Lost provider response on refresh | claim older than deadline | session ends; generic reauthentication | chain terminally fenced; never replay possibly consumed token |
| Partial storage failure (create/refresh) | adapter detects non-acknowledged commit | generic failure | adapter attempts revocation of generated handle; cleanup outage leaves custody until expiry/cleanup, never a success response |
| Duplicate/concurrent refresh | CAS on generation/attempt | one wins; others re-read | one current chain |
| Concurrent edit of principal state | principal row lock order | serialized | deterministic outcome |
| Lost response on logout/recovery | client retry with same cookie | idempotent revoke | reconciles to the same revocation |
| Revoked access mid-flow | next boundary denies | content locked before redirect, then sign-in | policy-required unsynced work preserved/quarantined |
| CSRF/Origin failure | intake guard | 403 generic | none (attack) or fix client; audited |
| Elevation expired | 15-minute window | step-up prompt keeps intent | fresh ceremony; intent retained |
| Factor lost | no second factor | support path text | operator-assisted reset by the owner with out-of-band verification |
| Key rotation mistake | decrypt failure | users must sign in | retained key versions explicit; no guessing other keys |

---

## Rollout, Migration & Feature Flags

- **Release gating.** Every operation of this feature is classified in the operation catalogue and is absent from the ENABLED set of FIRST_SCHOOL_PORTAL_V1 unless the Release Status section says otherwise; an unadmitted operation answers through `ReleaseAdmissionGuard` and has no routable success path, navigation entry, job or deep link (BP-RELEASE-AC-001, ADR-007).
- **Migration order.** Expand (add tables/columns/constraints, RLS on) then backfill then contract, each step reversible; the contract step ships only after a revert-fail-restore-pass mutation proof of the new constraint. Generated OpenAPI, TypeScript and Dart projections are regenerated only through the pinned scripts and the whole diff reviewed.
- **Kill switch and rollback.** A per-capability flag fails closed (off means absent, not hidden); rollback disables the flag, leaves expanded schema in place and replays nothing; no data is deleted by rollback.
- **Profile rows.** Create, refresh, revoke (list A 7 to 9) and elevate/MFA (LB-06-F08) are in the controlled first-school release; list and replay rows are off. `BFF_WEB_SESSION_ENABLED` and `BFF_CEREMONIES_ENABLED` stay unset until OPS-KEYS-001 values, OPS-KEYS-001-CUSTODY and the staging smoke exist.
- **Order (ADR-005 dual-stack).** (1) durable server session schema and backend endpoints (additive, exists), (2) prove refresh/revocation races, (3) add and verify same-origin Vercel routing: `/api` rewrite ahead of the SPA fallback preserving response cookies and forwarding client address and Cookie (D3-SESSION-FORWARDING, rewrite reviewed by the owner before any merge), (4) switch a non-production portal to BFF sessions, (5) exercise OAuth(off)/recovery/MFA/offline flows, (6) remove browser Bearer and Supabase session persistence and direct auth calls, (7) retire the legacy offline queue and stale service worker (LB-18).
- **Data import / cutover.** New projects are built from migrations (J-C05), so pre-existing credentials do not carry over; the first school's users exist only as new invitation-created accounts; the browser-QA admin account is disabled and its password treated as public.
- **Flags and kill switch.** `BFF_WEB_SESSION_ENABLED`, `BFF_CEREMONIES_ENABLED`; disabling revokes BFF rows and cookies; if no safe BFF exists the portal enters an explicit auth-unavailable state; Flutter Bearer validation is independent.
- **Rollback.** Disable new session creation, revoke rows and cookies, promote the last known-good artifact/configuration; the browser localStorage session path is never a production fallback.

---

## Dependencies, Risks & Open Questions

- **Upstream.** ADR-005 implementation (D3-SESSION), key custody and rotation (OPS-KEYS-001-CUSTODY), Resend sender and ceremony delivery (LB-17), ADR-007 credential-channel stage two, Vercel `/api` rewrite review.
- **Downstream.** Every enabled operation depends on this boundary; BPA-WORK-AND-LEAVE and payroll depend on exit revocation; native features depend on the pending custody ADR.
- **Risks.** (1) Portal activation before the persisted-session path is removed (mitigation: release blocker, storage-inspection canary test); (2) Vercel rewrite not forwarding client address or Cookie (mitigation: D3-SESSION-FORWARDING measurement); (3) per-address login lockout of a NAT'd school (mitigation: per-identifier budgets); (4) single-owner key custody and loss (mitigation: key ids only recorded, rehearsed rotation, break-glass plan); (5) MFA factor loss with a one-person admin (mitigation: two factors on two devices, operator reset runbook); (6) native SDK that stores a full session (mitigation: native profile stays disabled).
- **Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (a) OPEN: `SameSite` policy for `__Host-bp_session`: no decision exists yet (ADR-005 requires an explicit review; D3-SESSION-REWRITE-REVIEW does not cover it); owner decision OWNER-IDENTITY-001 follow-up, to be taken in the integration-PR review before the cookie is enabled; recommended default: the `SameSite=Lax` implementation candidate already recorded in `BFF_SESSION_STORAGE_SPEC.md` (Lax only permits a top-level return navigation and never relaxes the Origin, Fetch Metadata and CSRF checks on unsafe requests), with a D3 test that asserts the exact `Set-Cookie` attribute string; (b) native custody representation: pending ADR/threat model (proposed INV-SEC-022), owner and security reviewer; (c) calibrated lifetimes after the staging run: owner; (d) anti-enumeration timing evidence: staging, before activation.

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
- **O-05-3** (DECIDED-PENDING-EVIDENCE). Failure-driven account lockout fed by POST /internal/auth-hooks/login-attempt (AuthHookController): replace with budget-only throttling? **Decided value:** Follow J-C10 and J-C22, which govern. (1) The provider hook route POST /internal/auth-hooks/login-attempt is absent from the release-1 publication baseline (J-C10: BFF-native only, no provider hook by default), so failures reported through it never lock an account. (2) Login controls are defined once (J-C22). The route budget is stateless throttling that answers a generic 429 and keeps no account state: per submitted identifier, a coarse per-address ceiling and a global ceiling, all read from configuration. The BFF-native lockout stays as account state from the tenant policy (max_login_attempts, lockout_duration_minutes) with automatic unlock; whichever control is stricter applies, and the UI shows one message. Any administrative lock is a separate, audited, capability-gated operation. (3) Planning values from D3-SESSION-NAT-BUDGETS until LB-34 measures them: 5 attempts per identifier per 15 minutes, 60 per address per minute, 300 per minute globally. The ceremony routes use the same per-identifier plus per-address configuration, sized by the invitation-wave test. (4) If the budget store fails, the declared degraded outcome is conservative generic throttling of the anonymous route, never 'no limit', and an alert fires. Budget-store errors are never swallowed. (5) Still open, and not decided here: whether a BFF-native lockout also ends the account's other sessions. The live security-lockout service does this; J-C22 is silent. The LB-34 run or the first incident settles it. Until then the spec's target holds: a failed attempt alone never ends other sessions. Evidence that changes it: the LB-34 staging load run (150 staff on one address with typos, plus a credential-stuffing test of 1,000 guesses against one account stopped inside the per-identifier limit).
- **OWNER-IDENTITY-001-NATIVE-CUSTODY** (DECIDED). Approved at-rest native session representation and whether a native profile uses refresh-only custody (26 Q1, 34 Q3, 42 Q b). **Decided value:** No native profile until an accepted threat-model ADR (proposed INV-SEC-022) under owner decision OWNER-NATIVE-SECURITY-001 (queued DEFERRED, see STRUCT-PROPOSED-IDS) chooses the representation; native stays disabled and Bearer to enabled operations stays denied (ADR-007-A7). Default for that ADR to evaluate first: refresh-only custody in one platform-backed secure adapter (Keystore/Keychain), no persisted access token, access tokens in memory only, exposed only to the authenticated NestJS transport. Owner and independent security reviewer decide when the native profile is scheduled (post-launch).
- **O-26-6** (DECIDED). Native session list/revoke paths pending LB-09 ids. **Decided value:** They stay proposals; LB-06-F11 scopes release-1 revocation to self logout and revoke-all for one principal, with no per-device list.
- **O-34-2** (DECIDED-PENDING-EVIDENCE). Final approved algorithms, lifetimes and budgets per profile version (34 Q2, 42 Q c). **Decided value:** Starting values are OPS-KEYS-001 (idle 3600 s, absolute 43200 s, login attempt 300 s, refresh attempt 30 s, provider timeout 10000 ms) and AUTH-CEREMONY-LIFETIMES; they may be shortened any time and lengthened only by a recorded decision after the staging load run; final values frozen in the release receipt. Evidence that changes it: staging load run showing login 429s or refresh failures above 1 percent.
- **O-42-4** (DECIDED-PENDING-EVIDENCE). Anti-enumeration timing evidence. **Decided value:** Required staging evidence before activation: sign-in, recovery and invitation responses are indistinguishable in body and within the measured timing tolerance for existing and non-existing identifiers. Evidence that changes it: staging measurement; a distinguishable difference blocks activation.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

- **Pyramid.** Unit (Jest for backend helpers, services and DTOs; Vitest for portal components), integration against real PostgreSQL (the canonical backend battery runs in Docker: check `docker info` first, because a dead daemon makes the run exit 0 with an empty log, a false green), contract (OpenAPI regenerated with `cd backend && npm run swagger:export`; the `openapi-freshness` CI gate fails pull requests that change controllers or DTOs without regeneration; TypeScript and Dart projections regenerate only through the pinned scripts), end-to-end (Playwright, chromium, `apps/portal/e2e`) and device (Flutter `integration_test`) only for surfaces the profile enables, load/performance against the LB-33 and LB-34 calibration rather than invented thresholds, and security (authorization, IDOR, tenant and sibling-leaf isolation negative cases).
- **Canonical gates.** `node scripts/canonical-backend-verification.mjs run`, followed immediately before reporting by `check`; coverage gate 99/99/99/81 (lines/statements/functions/branches); `bash scripts/ci-local-gates.sh` including the tsc gate (ts-jest is transpile-only, so unit tests alone do not catch type errors that break the deploy build); lint 0/0; `pnpm --filter @brightpath/portal test` for portal rows; `flutter test` with `FLUTTER_SUPPRESS_ANALYTICS=true` for Dart rows.
- **Mutation proof.** Every new guard, constraint or filter is proved by revert, watch the named anchor fail, restore, watch it pass; that proof is the conformance proof for the clause (SDD loop VERIFY).
- **Size caps.** Backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal source <= 300, Flutter lib <= 200 (specs exempt); over the cap, extract a `-helper.ts`.
- **Unit/contract (backend/src/auth).** `bff-session-crypto.helper.spec.ts` (AEAD binding, no cross-row move), `bff-session.store.spec.ts` and `bff-session-store.integration.spec.ts` (CAS, fencing, terminal erase, two-instance races on real PostgreSQL), `bff-provider-exchange.helper.spec.ts` (no redirect, bounded size, generic failures), `bff-http-policy.helper.spec.ts` and `bff-request-intake.http.spec.ts` (Origin, Fetch Metadata, CSRF, mixed credentials), `bff-session-authenticator.spec.ts` (issuer/audience/expiry/session claims), `guard-precedence.spec.ts`, `supabase.guard.spec.ts`, `supabase.strategy.spec.ts`, `recent-reauth.guard.spec.ts`, `mfa-policy.guard.spec.ts`, `mfa-session-proof.helper.spec.ts`, `auth-reauth*.spec.ts`, `auth-verification*.spec.ts`, `session-tracking.helper.spec.ts`.
- **Adversarial matrix.** Fixation, theft, stale instance, offline replay, clock skew at exact boundaries, concurrent refresh and revoke on separate instances, lost responses, factor removal, elevation reuse, downgrade attempts, swapped browser/subject/tenant.
- **Browser (Playwright, chromium).** `apps/portal/e2e/auth.spec.ts`: seeded token canary absent from storage, cache, logs and service-worker caches across login, refresh, offline and logout; cookie attribute check; deep link after revocation; the default configuration makes no replay or analytics request (BP-SESSION-REPLAY-CAPTURE-AC-001, portal half; the native half is a later-profile obligation).
- **Flutter (`flutter test`).** `secure_supabase_local_storage_test.dart`, `auth_service*_test.dart`, `auth_offline_wipe_test.dart`, `offline_identity_lease_test.dart`, `login_screen_test.dart`: platform adapter only, no persisted access token (target), local biometric never elevation; `DEVICE-CASE` integration tests are a later-profile obligation (N/A with receipt).
- **Mutation proof (AUTH-WEB-AC-010).** Revert each boundary (token-storage prohibition, cookie flags, handle hashing, rotation CAS, origin/CSRF validation, authority recheck, log redaction, API-before-SPA routing) and watch its focused test fail; restore and watch pass.
- **Isolation negatives.** Two tenants and two sibling leaves for session references and listings.

---

## DevSecOps & Supply Chain

- **Standards mapping.** OWASP ASVS (V4 access control, V8 data protection, V13 API) and OWASP API Security Top 10 (API1 object-level authorization, API3 property-level authorization, API5 function-level authorization, API6 sensitive business flows) are mapped per operation in the STRIDE table below.
- **Static analysis.** Semgrep invariants in `.claude/semgrep/brightpath-invariants.yml` run as a ratchet (`scripts/semgrep-invariants-ratchet.sh`; `.semgrep-baseline` may never grow); new invariant checks are added there rather than as one-off scripts; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed.
- **Secrets.** Never in code, fixtures or logs; provider keys live only in the matching secret store with rotation owned by OPS-KEYS-001; supabase-js write results (`{ error }`, never thrown) are checked wherever loss would leave money, auth or entitlement state inconsistent.
- **Dependencies.** No new runtime dependency is planned unless stated below; any addition needs licence review, maintenance status, CVE policy (Dependabot monthly, at most 2), lockfile update and an SBOM entry (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`).
- **Least privilege.** Prisma connects as `service_role` and bypasses RLS, so every query carries explicit tenant, school and resource predicates; RLS is enabled on every new table as independent defence; clients make no direct Supabase business calls.
| Threat (STRIDE) | Operation | Control | Test |
|-----------------|-----------|---------|------|
| Spoofing | login, refresh | opaque handle, HMAC digest, single-use attempts, issuer/audience checks | guessed/old handles denied |
| Tampering | cookie, CSRF, ciphertext | `__Host-` cookie, session-bound CSRF, AEAD with associated data | swapped ciphertext fails |
| Repudiation | session lifecycle | typed events in the same transaction, redacted audit | audit presence |
| Information disclosure | logs, storage, errors | token canaries, generic errors, redaction, no provider payloads | canary suites |
| Denial of service | login, refresh, ceremony | per-identifier budgets, bounded timeouts and sizes | throttle and boundary tests |
| Elevation of privilege | step-up, role changes | purpose-bound 15-minute elevation, live authority revalidation | reuse across purposes denied |

OWASP ASVS V2 (authentication), V3 (session management), V4 (access control), V8 (data protection), V13 (API); API Top 10 API2 (broken authentication), API5, API8 (misconfiguration: CORS/cookies). Dependencies: the BFF uses Node crypto and the existing HTTP client; no new auth library; Supabase Auth remains the identity provider; Resend is the only new subprocessor (OWNER-PROVIDER-001). Secrets: BFF keys held only in Vercel Sensitive variables, key ids recorded, rotation rehearsed; no secret in git or logs; the 2026-09-11 database dump handling follows the LB-01-COPY decision.

---

## Code Quality & Consistency

- **Layering.** controller (<= 150 lines) -> service (<= 200 lines) -> helper (`-helper.ts`, uncapped); DTOs validated with class-validator and documented with Swagger decorators; one error envelope with registered error codes; no raw exception text returned to clients.
- **Generated code.** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited.
- **Consistency.** Server-clock instants are `timestamptz`; school-local dates use the verified column type of the CORRECT model (`@db.Date` versus `@db.Timestamptz`); `@db.Decimal` serializes to a JSON string so money DTOs use the exact-money string type; every list is paginated at 100 or fewer.
- **Reuse.** The existing additive BFF files (`bff-session.store.ts`, `bff-session-crypto.helper.ts`, `bff-provider-exchange.helper.ts`, `bff-request-intake.guard.ts`, `bff-http-policy.helper.ts`, `bff-session-authenticator.ts`, `bff-session-lifecycle.helper.ts`), `supabase.guard.ts`/`supabase.strategy.ts`, `recent-reauth.guard.ts`, `mfa-policy.guard.ts`, `session-reauth-*.helper.ts`, `session-tracking.helper.ts`, `auth-verification.*`; Flutter `apps/flutter/lib/core/auth/*` and `features/auth/screens/*` (login, MFA-required, password-change-required, identity-unavailable).
- **New controllers.** `auth-web-session.controller.ts` (<= 150 lines; helpers hold logic), `auth-web-ceremony.controller.ts`, `auth-mfa.controller.ts`; DTOs with class-validator; allowlisted browser DTOs separate from internal store arguments (privileged arguments never accepted from a browser DTO).
- **Removal.** Browser `persistSession` Supabase client and direct auth calls; client-generated CSRF; Google SSO setup page; generic portal offline queue and stale service worker.
- **Consistency.** Same error registry and 404-across-scope as other features; the `credential_channel` is derived once in the guard chain; no screen reads auth state to authorize.

---

## UX Content, Design System & Accessibility

- **Components.** MUI v7 `TextField`, `Button`, `Alert`, `Dialog` (step-up), `Stepper` (MFA enrolment) with theme tokens; Flutter Material 3/Cupertino equivalents; shared semantic tokens only (BP-UX-NATIVE-TOKENS-001).
- **Microcopy.** "Email or password is incorrect." (never says which); "If this address can sign in, we have sent a link."; "For your security, confirm it is you to continue (valid for 15 minutes, for this action only)."; "Your session ended. Sign in again. Unsaved work on this device was not kept." (portal); "Sign-in is temporarily unavailable. Please try again soon."; "Add a second authenticator on a different device so you cannot be locked out."; "This invitation can no longer be used. Ask your administrator for a new one."
- **Navigation/IA.** Sign in, Recovery, Setup, MFA, Security (sessions, later profile); navigation is a projection of the capability set; no screen shows or implies a token.
- **Localisation/RTL.** English only in release 1; copy externalized; password and TOTP inputs left-to-right inside RTL layouts when added.
- **Low bandwidth.** The sign-in route loads no third-party script, no web font beyond the shell and no image; static assets are hashed and long-cached; no service worker. Its cold-load transferred bytes and p95 time on the representative low-end Android phone and network are recorded as profile evidence (UX-BUDGET-AC-001); no number is asserted here, and a regression against the recorded threshold fails the release gate.
- **WCAG 2.2 AA.** Autocomplete attributes, paste into password and TOTP fields allowed, error summary focus, 48 px targets, announced throttle state, no timing-only challenges; tested with axe, keyboard-only and TalkBack/NVDA passes recorded in LB-24.

---

## Compliance & Data Governance

- **Data classes.** Credentials and tokens (secret-bearing, never in browser-visible state); session metadata (personal, low); MFA factors (secret at provider); audit events (security records).
- **Lawful basis and minimisation.** Authentication data is processed to provide the service under the school's controller role; session facts expose only approved metadata; no analytics or replay (LB-26).
- **Retention and deletion.** Terminal session ciphertext erased immediately; digests and events per the LB-08 schedule and operational cleanup; backups holding the auth schema are encrypted and age out per OPS-BACKUP-002 (the 26.6 MB plaintext auth-schema artifact class is not acceptable in a repository-readable store).
- **Subject access/export.** Manual through the school in V1; session facts are limited to the principal's own.
- **Cross-border/processors.** Supabase and Vercel (LB-08 transfer analysis selects regions); Resend for mail; no replay/analytics processor.
- **Audit trail.** Audit events listed in Security; denials with opaque ids only.

---

## Documentation & Support

- Security documentation: BFF_SESSION_STORAGE_SPEC and SECURITY_SPEC updated with the joined migration status; ADR-005 status line updated only when the joined evidence exists.
- Runbooks: key rotation, kill switch, suspected compromise, operator-assisted MFA reset, provider outage; staging smoke checklist; cutover precondition for legacy credential retirement.
- Admin guide: "Signing in, recovering access and setting up two authenticators", "Signing out a lost device (later profile)", "Why your session ended".
- Swagger for the web session, ceremony and MFA operations; release notes per manifest revision with dates; living references (SECURITY_SPEC, NATIVE_APP_ARCHITECTURE custody section) updated; support route: staff -> school administrator -> platform operator.

---

## Blueprint Reconciliation

**Spans.** BLUEPRINT.md 4.2 (first app access, candidate 0107), 4.3 (login and authentication flows, elevated and recovery-sensitive actions), 4.4 (session and token management, refresh/logout/bounded revocation, current-state warning, native-custody NEW-CLAUSE), 4.6 (authorization enforcement, credential-mode resolution), 4.7 (password management), 4.8 (multi-factor authentication), 4.9 (session management), 8.5 (exit candidate), 14.1 (one backend boundary, surface-specific credentials), 15.2 (identity and session), 15.7 (durable audit and observability) and 16.6 (analytics, error and support providers); BLUEPRINT.md 1.2 is read as credential-topology context only. Candidates BP-CAND-0107, 0112, 0117, 0118, 0119, 0120, 0121, 0122, 0123, 0124, 0125, 0126, 0127, 0136, 0147, 0149, 0150, 0154, 0155, 0243, 0381, 0419, 0433, 0455, 0456 (all ACCEPTED in `BLUEPRINT_RECONCILIATION.json`); decisions `DECISION::<requirement id>` (APPROVED_REQUIREMENT).

| # | Contradiction or tension | Resolution |
|---|--------------------------|------------|
| 1 | The March 2026 draft shows 24-hour access and 30-day refresh lifetimes and a token diagram; BLUEPRINT.md 4.4 says these were examples, not policy. | RESOLVED: provisional OPS-KEYS-001 values (idle 3600 s, absolute 43200 s) and the ceremony budgets of AUTH-CEREMONY-LIFETIMES govern, calibrated on staging. |
| 2 | ADR-005 (accepted) vs the live portal: persisted Supabase session, client-generated non-session-bound CSRF, no `/api` rewrite ahead of the SPA fallback. | Target RESOLVED (ADR-005); implementation OPEN as a release blocker, work item D3-SESSION (LB-16), with D3-SESSION-REWRITE-REVIEW before merge. |
| 3 | BLUEPRINT.md 4.4 native custody target (proposed `INV-SEC-022`, refresh-only or opaque representation) vs live Flutter persisting a whole Supabase session through `SecureSupabaseLocalStorage` (and CLAUDE.md: exact at-rest representation pending). | OPEN under owner decision `OWNER-NATIVE-SECURITY-001` (secure storage, key custody, compromise recovery; not itemized in OWNER_DECISIONS_2026-10-07 because the cohort is portal-only, D3.6): native custody ADR/threat model (proposed NEW-CLAUSE INV-SEC-022, feature BPA-NATIVE-SESSION-CUSTODY); native release profile stays disabled; Bearer to enabled operations is denied (ADR-007-A7). |
| 4 | BLUEPRINT.md 4.8 treats MFA as optional; OWNER-IDENTITY-001 and LB-06-F08 require TOTP for operator and school-administrator principals and name the retirement of the BrightPath-owned factor store. | RESOLVED by the owner decisions (delegated; ratified by TRUST-R1/PROFILE-R1 receipts). |
| 5 | BLUEPRINT.md 4.2/4.3 list OAuth, passkey, magic-link and OTP sign-in options; the profile turns them off. | RESOLVED: off in release 1 (OWNER-IDENTITY-001); no G-27 provider apps. |
| 6 | BP-SESSION-LIST-001 is a full-scope atomic requirement; the profile does not list it. | RESOLVED: disabled in V1; revocation uses the operator/administrator path (rows 9 and 14). |
| 7 | BLUEPRINT.md 16.6 lists session replay and analytics providers; LB-26 keeps PostHog and replay off and unsets their keys. | RESOLVED: off; replay requirements are specified as default-off controls. |
| 8 | Employment exit candidate (BP-CAND-0243) in the session requirement overlaps HR/payroll; payroll is disabled in V1. | RESOLVED by boundary: this feature owns session/access revocation at exit; payslip/handover items belong to `features/feature-43-work-and-leave.md` and BPA-PAYROLL. |
| 9 | Existing `POST /auth/session/login` records a login for the Bearer path; the BFF owns session creation. | RESOLVED: audit recording moves behind the BFF create path. |
| 10 | SameSite policy for the session cookie is an explicit reviewed deployment decision (BLUEPRINT.md 4.4). | OPEN under ADR-005 ("explicitly reviewed `SameSite` policy") with owner decision `OWNER-IDENTITY-001` (session and identity owner; follow-up item). No recorded decision fixes the value: D3-SESSION-REWRITE-REVIEW is DECIDED but covers only the host-conditional `/api` rewrite and does not mention `SameSite`, so the policy must be added to the integration-PR review that decision prescribes, before the BFF cookie is enabled. |

---

## Acceptance Criteria (Gherkin)

### US-42.1 — Browser authentication stays inside NestJS and is reported honestly

#### Scenario: Disabled ceremony or substituted state yields no token or session (AC BP-BLUEPRINT-0112-AC-001; requirement BP-BLUEPRINT-0112-001)
*   **Given** a ceremony that is disabled in the profile and an in-flight ceremony with state S
*   **When** I invoke start, callback or recovery for the disabled ceremony
*   **And** I invoke the callback with a substituted state, verifier or redirect destination, or two concurrent attempts
*   **Then** no portal provider token or session transition is produced
*   **And** no cookie is set
*   **And** the attempt is invalidated and the approved recovery is shown
*   **And** signal `disabled ceremony invocation` is emitted

#### Scenario: Current-state inventory separates BFF components from the joined migration (AC BP-BLUEPRINT-0127-AC-001; requirement BP-BLUEPRINT-0127-001)
*   **Given** the repository containing the additive BFF store, crypto, provider and intake files
*   **And** a portal that still persists a Supabase session and has no /api rewrite
*   **When** the current-state report is generated
*   **Then** it lists the additive BFF files separately from portal routing and end-to-end ceremonies
*   **And** the missing joined proof blocks activation
*   **And** it does not claim that all BFF implementation is absent
*   **And** the browser and native credential non-conformances are listed as explicit blockers

---

### US-42.2 — Native Bearer tokens yield only current application authority

#### Scenario: Native Bearer with wrong claims or revoked provider session is denied before scope (AC BP-BLUEPRINT-0122-AC-001; requirement BP-BLUEPRINT-0122-001)
*   **Given** a Bearer token with a wrong issuer, audience, signature or expiry
*   **And** a correctly signed token whose provider session is revoked
*   **And** a valid token for a principal whose grant was revoked
*   **When** each token is presented to a NestJS operation
*   **Then** the invalid and revoked-session tokens are denied before any business scope is resolved
*   **And** the valid token still needs current principal and resource authority and is denied for the revoked grant
*   **And** for an enabled FIRST_SCHOOL_PORTAL_V1 operation a Bearer request is denied by the credential-channel rule with the registered 503
*   **And** signal `token/principal mismatch` is emitted

---

### US-42.3 — Create one surface-appropriate session only after an enabled ceremony

#### Scenario: Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session (AC BP-SESSION-CREATE-AC-001; requirement BP-SESSION-CREATE-001)
*   **Given** a valid login ceremony for principal P in tenant A
*   **And** an attacker session id planted before login, a wrong origin or device, and two concurrent creations
*   **When** session creation is attempted in each case
*   **Then** no session is issued for another scope or principal
*   **And** a fixed pre-login handle is never accepted and a new handle is issued
*   **And** concurrent creation yields one session bound to the verified user and current epoch
*   **And** stale authority fails closed

#### Scenario: Narrowed tenant, role or elevation between login and first request grants no stale access (AC BP-BLUEPRINT-0107-R01-AC-001; requirement BP-SESSION-CREATE-001)
*   **Given** a user who logs in with role R in tenant A
*   **And** an administrator then narrows the role, tenant or elevation before the first request
*   **When** the first protected request is made with the new session
*   **Then** protected data is not rendered
*   **And** stale access is not granted
*   **And** authority is revalidated from live state at the boundary
*   **And** the user sees the denied or narrowed state, not cached data

#### Scenario: Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof (AC BP-BLUEPRINT-0117-R01-AC-001; requirement BP-SESSION-CREATE-001)
*   **Given** a seeded provider-token canary in the test identity provider
*   **When** I inspect browser storage, cache, application state and logs across login, refresh, offline use and logout
*   **Then** only the opaque HttpOnly host-only cookie and the session-bound CSRF proof are used
*   **And** the canary appears nowhere, and a seeded provider token fails the check
*   **And** the cookie has `Secure`, `HttpOnly`, `Path=/` and no `Domain`
*   **And** no service worker caches credential-bearing responses

#### Scenario: Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected (AC BP-BLUEPRINT-0121-R01-AC-001; requirement BP-SESSION-CREATE-001)
*   **Given** a cookie-authenticated unsafe request
*   **When** I send a wrong or missing Origin, invalid Fetch Metadata, a stale CSRF value, or a cookie plus an Authorization header
*   **And** I send a valid same-origin request
*   **Then** each invalid request is rejected before any business effect
*   **And** route aliases and replayed or swapped proofs are also rejected
*   **And** the valid same-origin request succeeds
*   **And** signal `CSRF/ambiguous credential denial` is emitted

#### Scenario: Simultaneous portal cookie and Bearer is denied as ambiguous (AC BP-BLUEPRINT-0136-R01-AC-001; requirement BP-SESSION-CREATE-001)
*   **Given** a request carrying a valid portal cookie and a valid Bearer token
*   **When** it reaches the guard chain
*   **Then** it is denied before subscription, resource guards or effect
*   **And** a valid single-mode request resolves exactly one principal
*   **And** the denial is audited as `credential_mode_rejected`
*   **And** no business data is read

#### Scenario: Browser login, refresh and business traffic carry only the opaque session and CSRF contract (AC BP-BLUEPRINT-0381-R01-AC-001; requirement BP-SESSION-CREATE-001)
*   **Given** the exact production-mode portal artifact and provider-token canaries
*   **When** I inspect network traffic and browser-visible state for login, refresh and business requests
*   **Then** only the opaque HttpOnly session cookie and the CSRF header exist
*   **And** provider-token canaries are absent from every browser-visible location
*   **And** no request carries a Bearer token from the browser
*   **And** a failure disables the affected operation and signals `credential_mode_rejected`

---

### US-42.4 — Step up with a bounded, purpose-specific elevation

#### Scenario: Elevation is not reusable across purpose, expiry, rotation or factor removal (AC BP-SESSION-ELEVATE-AC-001; requirement BP-SESSION-ELEVATE-001)
*   **Given** an administrator who completed password plus TOTP for the purpose "issue grant"
*   **When** the elevation is used for a different purpose, after 15 minutes, after session rotation, from a cached claim, or after the factor is removed
*   **Then** each reuse is denied
*   **And** a fresh ceremony is required and the prior intent is retained
*   **And** the elevation is bound to principal, session and purpose
*   **And** signal `stale/wrong-purpose elevation` is emitted

#### Scenario: A recent factor cannot serve another purpose and a notification authorizes nothing (AC BP-BLUEPRINT-0118-R01-AC-001; requirement BP-SESSION-ELEVATE-001)
*   **Given** a recent successful factor for purpose P1
*   **And** a notification that was delivered or accepted
*   **When** I reuse the factor for purpose P2, or after session rotation
*   **And** I treat the notification acceptance as authorization
*   **Then** both reuses are denied
*   **And** notification acceptance cannot establish action authorization
*   **And** a fresh purpose-bound ceremony is required
*   **And** the audit shows the denied reuse

#### Scenario: No automatic weaker fallback when the stronger factor is unavailable (AC BP-BLUEPRINT-0149-R02-AC-001; requirement BP-SESSION-ELEVATE-001)
*   **Given** the stronger factor is unavailable for a principal
*   **When** I request an SMS or email fallback for elevation
*   **Then** elevation is denied unless that exact recovery path is approved for purpose, principal and risk
*   **And** there is no automatic weaker success
*   **And** only the reviewed recovery or manual support is offered
*   **And** signal `downgrade attempt` is emitted

#### Scenario: Factor enrolment cannot be swapped across browser, subject or tenant (AC BP-BLUEPRINT-0150-R02-AC-001; requirement BP-SESSION-ELEVATE-001)
*   **Given** a TOTP enrolment started in browser B1 for principal P in tenant A
*   **When** the enrolment is completed from another browser, subject or tenant, or with a stale session
*   **And** an authorized replacement is performed
*   **Then** the swapped or stale completion is denied and the challenge invalidated
*   **And** a fresh proof is required
*   **And** the authorized replacement rotates or revokes the affected assurance and sessions under policy
*   **And** signal `enrollment binding mismatch` is emitted

---

### US-42.5 — See and revoke my own active sessions without exposing credentials

#### Scenario: Session list exposes privacy-safe facts only and never another principal's sessions (AC BP-SESSION-LIST-AC-001; requirement BP-SESSION-LIST-001)
*   **Given** principal P has two active sessions and principal Q has one
*   **When** P lists sessions and tries to revoke Q's opaque reference
*   **And** a tenant actor lists sessions of another principal
*   **Then** only approved metadata and opaque revoke references are returned, never raw access or refresh credentials
*   **And** Q's session cannot be enumerated or revoked by P (404)
*   **And** a security actor needs explicit scope, reason and audit
*   **And** the list is paginated at 100 or fewer

---

### US-42.6 — Refresh produces one current chain or explicit reauthentication

#### Scenario: Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation (AC BP-SESSION-REFRESH-AC-001; requirement BP-SESSION-REFRESH-001)
*   **Given** an active session on two Vercel instances
*   **When** both instances refresh concurrently
*   **And** an old handle is replayed
*   **And** the provider is down or its response is lost
*   **Then** one current chain or an explicit revoked or reauthenticate state remains
*   **And** no two live successors exist
*   **And** the old handle cannot authenticate or refresh
*   **And** the user sees a generic reauthentication, not a retry of a possibly consumed token

#### Scenario: Altered session limits fail the release comparison at the exact boundary (AC BP-BLUEPRINT-0119-R01-AC-001; requirement BP-SESSION-REFRESH-001)
*   **Given** the approved server policy (provisional OPS-KEYS-001 values idle 3600 s and absolute 43200 s)
*   **When** the configured idle, absolute or access limit is altered
*   **And** a request arrives at the exact boundary and with clock skew
*   **Then** the release comparison fails for the altered configuration
*   **And** boundary and skew behave exactly as the approved policy states
*   **And** the old 24-hour or 30-day examples are not inherited
*   **And** signal `session-policy drift` is emitted

#### Scenario: Refresh racing revoke on separate instances never creates two successors (AC BP-BLUEPRINT-0120-R01-AC-001; requirement BP-SESSION-REFRESH-001)
*   **Given** two disposable instances sharing the durable session store
*   **When** instance 1 refreshes while instance 2 revokes
*   **And** ciphertext from one row is moved to another scope or generation
*   **Then** failure or ambiguity cannot create two successors or authenticate the old handle
*   **And** revocation wins over late finalization
*   **And** swapped ciphertext fails authentication
*   **And** signal `rotation/replay/storage failure` is emitted on a failed write

#### Scenario: A lost refresh response is never replayed through a raw fallback (AC BP-BLUEPRINT-0123-R01-AC-001; requirement BP-SESSION-REFRESH-001)
*   **Given** a BFF CAS refresh or a native SDK refresh whose provider response is lost
*   **When** the client retries
*   **Then** the retained state is unavailable or reauthenticate
*   **And** a possibly consumed token is never replayed through raw fallback HTTP
*   **And** the chain is fenced and a fresh ceremony recovers
*   **And** signal `ambiguous refresh and replay attempt` is emitted

#### Scenario: Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state (AC BP-BLUEPRINT-0126-R01-AC-001; requirement BP-SESSION-REFRESH-001)
*   **Given** injected provider outage, partial storage failure, concurrent rotation and response loss
*   **When** the session is refreshed under each fault
*   **Then** one current chain or an explicit terminal or unavailable state remains
*   **And** generic reauthentication is shown
*   **And** no automatic retry through another path
*   **And** signal `indeterminate chain age` tracks unresolved chains

#### Scenario: Refresh traffic shows only the opaque session and CSRF contract (AC BP-BLUEPRINT-0381-R02-AC-001; requirement BP-SESSION-REFRESH-001)
*   **Given** the production-mode portal and provider-token canaries
*   **When** I inspect refresh and business traffic
*   **Then** only the opaque HttpOnly session and CSRF contract exist
*   **And** no provider token is readable from browser state
*   **And** the refresh response sets no token in body or storage
*   **And** the exact artifact and admission result are retained

#### Scenario: Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics (AC BP-BLUEPRINT-0419-FRESH006-AC-002; requirement BP-SESSION-REFRESH-001)
*   **Given** refreshes racing on two instances, a lost provider response and a revoke from another device
*   **When** old material is replayed
*   **And** recovery is requested for an unknown address
*   **And** a local biometric success is presented
*   **Then** one current chain or explicit revocation or reconciliation remains
*   **And** identity-opaque recovery does not reveal whether the account exists
*   **And** local biometric success never creates server elevation
*   **And** signal `authorization_denied` is counted redacted

---

### US-42.7 — Revocation is observed at the next protected boundary everywhere

#### Scenario: Two instances, refresh races, event polls, push registration and offline replay all observe revocation (AC BP-SESSION-REVOKE-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** two disposable instances, an event poll, a push registration and an offline replay queue (later profile)
*   **When** a session is revoked while each of the others runs
*   **Then** every path observes the revocation at its next boundary
*   **And** a refresh racing the revocation loses
*   **And** unsynced intent is handled per the custody policy and not deleted contrary to policy
*   **And** the denial is audited

#### Scenario: Altered limits fail comparison and revocation timing holds at the boundary (AC BP-BLUEPRINT-0119-R02-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** approved idle, absolute and access limits
*   **When** a limit is altered and a request arrives at the exact boundary with skew
*   **Then** the release comparison fails for the altered value
*   **And** revocation and expiry apply exactly at the boundary
*   **And** old fixed examples are not inherited
*   **And** signal `session-policy drift` is emitted

#### Scenario: Password reset or suspension revokes sessions at the configured scope without erasing history (AC BP-BLUEPRINT-0124-R01-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** a user with sessions on web and native
*   **When** the password is reset or the account is suspended
*   **Then** subsequent protected actions on web and native observe the configured revocation scope
*   **And** unrelated principal history is not deleted
*   **And** revocation is applicable, not a blanket all-tenant invalidation
*   **And** signal `continuing revoked-session access` stays at zero

#### Scenario: Revocation on instance A is denied on instance B despite a cached authorization (AC BP-BLUEPRINT-0125-R01-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** instance B serves a cached authorization and cursor polls
*   **When** the session is revoked on instance A
*   **Then** B denies at the next protected boundary regardless of token expiry
*   **And** positive local caches do not extend access
*   **And** the durable generation is invalidated
*   **And** signal `stale-instance revocation success` stays at zero

#### Scenario: Faults during revocation leave one chain or an explicit terminal state with generic reauthentication (AC BP-BLUEPRINT-0126-R02-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** provider outage, partial storage failure, concurrent rotation and response loss during revocation
*   **When** revoke is attempted under each fault
*   **Then** one current chain or an explicit terminal or unavailable state remains
*   **And** generic reauthentication is shown
*   **And** ambiguous provider logout is reconciled
*   **And** revocation is never silently dropped

#### Scenario: Lost completion response reconciles recovery and revocation once (AC BP-BLUEPRINT-0147-R02-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** a recovery completion whose response was lost while another session refreshes
*   **When** the client retries and the notification fails
*   **Then** required rotation and revocation and the audit reconcile exactly once
*   **And** a failed notification does not mean recovery failed
*   **And** a notification does not authorize itself
*   **And** signal `recovery/session mismatch` is emitted if the reconciliation diverges

#### Scenario: List, revoke one or all during refresh and offline work (AC BP-BLUEPRINT-0154-R01-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** a principal with several sessions, a refresh in progress and policy-required unsynced work (later profile)
*   **When** the principal lists privacy-safe facts and revokes one and then all sessions
*   **Then** only privacy-safe session facts are listed
*   **And** revocation during refresh and offline work succeeds with a fenced generation
*   **And** policy-required unsynced work is preserved for reconciliation and the next principal cannot access it
*   **And** signal `session-revocation lag` is measured

#### Scenario: Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity (AC BP-BLUEPRINT-0155-R01-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** a stolen handle, a fixation attempt, a stale instance, offline replay, clock expiry and relationship narrowing
*   **When** each is exercised against a protected operation
*   **Then** newly unauthorized actions are denied
*   **And** required recovery identity is preserved
*   **And** stale cached authority is fenced by the generation check and cannot extend access
*   **And** signal `stale authority success` stays at zero

#### Scenario: At effective exit access is revoked at the next boundary and exit work is reported separately (AC BP-BLUEPRINT-0243-R01-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** a staff member with an effective exit time, a grant, sessions and (where present) payslip access and open handover items
*   **When** the exit time passes and the work is interrupted partway
*   **Then** specified access is revoked at the next protected boundary
*   **And** authorized one-purpose document access and indeterminate payroll recovery are preserved where those features exist
*   **And** each asset, handover and retention work item is reported separately
*   **And** no single flag certifies every downstream transition

#### Scenario: Revoking the exact browser session clears its cookie and denies replay of prior session material (AC BP-BLUEPRINT-0381-R03-AC-001; requirement BP-SESSION-REVOKE-001)
*   **Given** a browser session and a second current session of the same principal
*   **When** I revoke the exact session through its current authorized ceremony, then replay its prior material through BFF reads and unsafe writes
*   **And** the revoke response is lost and retried
*   **Then** its cookie and permitted local private state are cleared
*   **And** the replays are denied at the defined authoritative boundary
*   **And** the other current session remains separately governed and no provider credential enters browser-visible state
*   **And** the retry reconciles to the same revocation

---

### US-42.8 — Session replay and screen capture are off by default and allowlisted

#### Scenario: Replay capture is default off and captures nothing outside the allowlist (AC BP-SESSION-REPLAY-CAPTURE-AC-001; requirement BP-SESSION-REPLAY-001)
*   **Given** the default configuration of the portal and the native app
*   **When** excluded screens and fields, dynamic content, accessibility input, native and web variants, consent withdrawal, provider outage and the kill switch are each exercised
*   **Then** zero capture occurs outside the allowlist
*   **And** no replay SDK request is made by default
*   **And** the kill switch stops capture immediately
*   **And** accessibility input is never captured

#### Scenario: Allowlisted low-risk replay only, with consent and kill switch (AC BP-SESSION-REPLAY-CAPTURE-AC-001; requirement BP-SESSION-REPLAY-CAPTURE-001)
*   **Given** a separately approved allowlisted low-risk surface with an event inventory
*   **When** capture runs on the surface and on an excluded screen, after consent withdrawal and during a provider outage
*   **Then** only the allowlisted surface is captured
*   **And** excluded screens and fields produce no capture
*   **And** consent withdrawal and the kill switch stop capture
*   **And** no credential, session fact or token appears in a payload

#### Scenario: Operational counters do not enable crash payloads or replay (AC BP-BLUEPRINT-0433-R04-AC-001; requirement BP-SESSION-REPLAY-CAPTURE-001)
*   **Given** only operational latency counters are approved
*   **When** crash payloads or session replay are enabled
*   **Then** those separate inventories remain off
*   **And** operational approval cannot be borrowed
*   **And** the enable attempt is refused and audited
*   **And** signal `privacy_capture_denied` is emitted

#### Scenario: Withdrawing analytics consent stops queued replay events by their own inventory (AC BP-BLUEPRINT-0455-R04-AC-001; requirement BP-SESSION-REPLAY-CAPTURE-001)
*   **Given** a device with queued replay events and an approved distinct event inventory, retention and kill switch
*   **When** the user withdraws analytics consent
*   **Then** replay obeys its distinct inventory, retention and kill switch rather than the SDK default
*   **And** queued events are discarded or not sent
*   **And** the withdrawal is honoured immediately
*   **And** signal `event_schema_denied` is emitted for a non-inventory event

#### Scenario: Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay (AC BP-BLUEPRINT-0456-R03-AC-001; requirement BP-SESSION-REPLAY-CAPTURE-001)
*   **Given** grade, health, device-fingerprint and source-map canaries placed in a crash or replay payload
*   **When** collection is attempted and then a known withdrawal occurs with queued replay
*   **Then** collection denies every canary
*   **And** queued replay stops immediately on withdrawal
*   **And** no sensitive content leaves the device
*   **And** signal `external_disclosure_denied` is emitted

---

## Test Coverage Map

One row per `ac_map` entry of every graph task, in `ac_map` order; the same rows are in `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json`. D1 rows are specification-trace anchors. D2 to D5 anchors name cases to be authored in the listed spec file unless a case of that name already exists; no row claims present coverage. Files outside a task's declared write paths are listed in `new_paths` of the anchors file and join that task's write scope.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| Disabled ceremony or substituted state yields no token or session | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0112-001 | BP-BLUEPRINT-0112-AC-001 | `SPEC-CASE requirement-trace` |
| Native Bearer with wrong claims or revoked provider session is denied before scope | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0122-001 | BP-BLUEPRINT-0122-AC-001 | `SPEC-CASE requirement-trace` |
| Current-state inventory separates BFF components from the joined migration | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0127-001 | BP-BLUEPRINT-0127-AC-001 | `SPEC-CASE requirement-trace` |
| Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-SESSION-CREATE-AC-001 | `SPEC-CASE requirement-trace` |
| Narrowed tenant, role or elevation between login and first request grants no stale access | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0107-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0117-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0121-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Simultaneous portal cookie and Bearer is denied as ambiguous | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0136-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Browser login, refresh and business traffic carry only the opaque session and CSRF contract | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0381-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Elevation is not reusable across purpose, expiry, rotation or factor removal | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-SESSION-ELEVATE-AC-001 | `SPEC-CASE requirement-trace` |
| A recent factor cannot serve another purpose and a notification authorizes nothing | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0118-R01-AC-001 | `SPEC-CASE requirement-trace` |
| No automatic weaker fallback when the stronger factor is unavailable | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0149-R02-AC-001 | `SPEC-CASE requirement-trace` |
| Factor enrolment cannot be swapped across browser, subject or tenant | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0150-R02-AC-001 | `SPEC-CASE requirement-trace` |
| Session list exposes privacy-safe facts only and never another principal's sessions | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-LIST-001 | BP-SESSION-LIST-AC-001 | `SPEC-CASE requirement-trace` |
| Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-SESSION-REFRESH-AC-001 | `SPEC-CASE requirement-trace` |
| Altered session limits fail the release comparison at the exact boundary | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0119-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Refresh racing revoke on separate instances never creates two successors | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0120-R01-AC-001 | `SPEC-CASE requirement-trace` |
| A lost refresh response is never replayed through a raw fallback | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0123-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0126-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Refresh traffic shows only the opaque session and CSRF contract | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0381-R02-AC-001 | `SPEC-CASE requirement-trace` |
| Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0419-FRESH006-AC-002 | `SPEC-CASE requirement-trace` |
| Replay capture is default off and captures nothing outside the allowlist | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `SPEC-CASE requirement-trace` |
| Allowlisted low-risk replay only, with consent and kill switch | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `SPEC-CASE requirement-trace` |
| Operational counters do not enable crash payloads or replay | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0433-R04-AC-001 | `SPEC-CASE requirement-trace` |
| Withdrawing analytics consent stops queued replay events by their own inventory | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0455-R04-AC-001 | `SPEC-CASE requirement-trace` |
| Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0456-R03-AC-001 | `SPEC-CASE requirement-trace` |
| Two instances, refresh races, event polls, push registration and offline replay all observe revocation | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-SESSION-REVOKE-AC-001 | `SPEC-CASE requirement-trace` |
| Altered limits fail comparison and revocation timing holds at the boundary | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0119-R02-AC-001 | `SPEC-CASE requirement-trace` |
| Password reset or suspension revokes sessions at the configured scope without erasing history | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0124-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Revocation on instance A is denied on instance B despite a cached authorization | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0125-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Faults during revocation leave one chain or an explicit terminal state with generic reauthentication | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0126-R02-AC-001 | `SPEC-CASE requirement-trace` |
| Lost completion response reconciles recovery and revocation once | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0147-R02-AC-001 | `SPEC-CASE requirement-trace` |
| List, revoke one or all during refresh and offline work | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0154-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0155-R01-AC-001 | `SPEC-CASE requirement-trace` |
| At effective exit access is revoked at the next boundary and exit work is reported separately | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0243-R01-AC-001 | `SPEC-CASE requirement-trace` |
| Revoking the exact browser session clears its cookie and denies replay of prior session material | PRODUCT-D1-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0381-R03-AC-001 | `SPEC-CASE requirement-trace` |
| Disabled ceremony or substituted state yields no token or session | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0112-001 | BP-BLUEPRINT-0112-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0112-AC-001 Disabled ceremony or substituted state yields no token or session` |
| Native Bearer with wrong claims or revoked provider session is denied before scope | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0122-001 | BP-BLUEPRINT-0122-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0122-AC-001 Native Bearer with wrong claims or revoked provider session is denied before scope` |
| Current-state inventory separates BFF components from the joined migration | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0127-001 | BP-BLUEPRINT-0127-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0127-AC-001 Current-state inventory separates BFF components from the joined migration` |
| Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-SESSION-CREATE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-SESSION-CREATE-AC-001 Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session` |
| Narrowed tenant, role or elevation between login and first request grants no stale access | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0107-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0107-R01-AC-001 Narrowed tenant, role or elevation between login and first request grants no stale access` |
| Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0117-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0117-R01-AC-001 Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof` |
| Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0121-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0121-R01-AC-001 Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected` |
| Simultaneous portal cookie and Bearer is denied as ambiguous | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0136-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0136-R01-AC-001 Simultaneous portal cookie and Bearer is denied as ambiguous` |
| Browser login, refresh and business traffic carry only the opaque session and CSRF contract | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0381-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0381-R01-AC-001 Browser login, refresh and business traffic carry only the opaque session and CSRF contract` |
| Elevation is not reusable across purpose, expiry, rotation or factor removal | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-SESSION-ELEVATE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-SESSION-ELEVATE-AC-001 Elevation is not reusable across purpose, expiry, rotation or factor removal` |
| A recent factor cannot serve another purpose and a notification authorizes nothing | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0118-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0118-R01-AC-001 A recent factor cannot serve another purpose and a notification authorizes nothing` |
| No automatic weaker fallback when the stronger factor is unavailable | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0149-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0149-R02-AC-001 No automatic weaker fallback when the stronger factor is unavailable` |
| Factor enrolment cannot be swapped across browser, subject or tenant | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0150-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0150-R02-AC-001 Factor enrolment cannot be swapped across browser, subject or tenant` |
| Session list exposes privacy-safe facts only and never another principal's sessions | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-LIST-001 | BP-SESSION-LIST-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-SESSION-LIST-AC-001 Session list exposes privacy-safe facts only and never another principal's sessions` |
| Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-SESSION-REFRESH-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-SESSION-REFRESH-AC-001 Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation` |
| Altered session limits fail the release comparison at the exact boundary | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0119-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0119-R01-AC-001 Altered session limits fail the release comparison at the exact boundary` |
| Refresh racing revoke on separate instances never creates two successors | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0120-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0120-R01-AC-001 Refresh racing revoke on separate instances never creates two successors` |
| A lost refresh response is never replayed through a raw fallback | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0123-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0123-R01-AC-001 A lost refresh response is never replayed through a raw fallback` |
| Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0126-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0126-R01-AC-001 Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state` |
| Refresh traffic shows only the opaque session and CSRF contract | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0381-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0381-R02-AC-001 Refresh traffic shows only the opaque session and CSRF contract` |
| Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0419-FRESH006-AC-002 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0419-FRESH006-AC-002 Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics` |
| Replay capture is default off and captures nothing outside the allowlist | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-SESSION-REPLAY-CAPTURE-AC-001 Replay capture is default off and captures nothing outside the allowlist (BP-SESSION-REPLAY-001)` |
| Allowlisted low-risk replay only, with consent and kill switch | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-SESSION-REPLAY-CAPTURE-AC-001 Allowlisted low-risk replay only, with consent and kill switch (BP-SESSION-REPLAY-CAPTURE-001)` |
| Operational counters do not enable crash payloads or replay | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0433-R04-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0433-R04-AC-001 Operational counters do not enable crash payloads or replay` |
| Withdrawing analytics consent stops queued replay events by their own inventory | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0455-R04-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0455-R04-AC-001 Withdrawing analytics consent stops queued replay events by their own inventory` |
| Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0456-R03-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0456-R03-AC-001 Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay` |
| Two instances, refresh races, event polls, push registration and offline replay all observe revocation | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-SESSION-REVOKE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-SESSION-REVOKE-AC-001 Two instances, refresh races, event polls, push registration and offline replay all observe revocation` |
| Altered limits fail comparison and revocation timing holds at the boundary | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0119-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0119-R02-AC-001 Altered limits fail comparison and revocation timing holds at the boundary` |
| Password reset or suspension revokes sessions at the configured scope without erasing history | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0124-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0124-R01-AC-001 Password reset or suspension revokes sessions at the configured scope without erasing history` |
| Revocation on instance A is denied on instance B despite a cached authorization | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0125-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0125-R01-AC-001 Revocation on instance A is denied on instance B despite a cached authorization` |
| Faults during revocation leave one chain or an explicit terminal state with generic reauthentication | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0126-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0126-R02-AC-001 Faults during revocation leave one chain or an explicit terminal state with generic reauthentication` |
| Lost completion response reconciles recovery and revocation once | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0147-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0147-R02-AC-001 Lost completion response reconciles recovery and revocation once` |
| List, revoke one or all during refresh and offline work | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0154-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0154-R01-AC-001 List, revoke one or all during refresh and offline work` |
| Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0155-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0155-R01-AC-001 Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity` |
| At effective exit access is revoked at the next boundary and exit work is reported separately | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0243-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0243-R01-AC-001 At effective exit access is revoked at the next boundary and exit work is reported separately` |
| Revoking the exact browser session clears its cookie and denies replay of prior session material | PRODUCT-D2-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0381-R03-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-policy-helper.spec.ts::graph-web-native-credentials policy BP-BLUEPRINT-0381-R03-AC-001 Revoking the exact browser session clears its cookie and denies replay of prior session material` |
| Disabled ceremony or substituted state yields no token or session | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0112-001 | BP-BLUEPRINT-0112-AC-001 | `JEST-CASE backend/src/auth/auth.controller.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0112-AC-001 Disabled ceremony or substituted state yields no token or session` |
| Native Bearer with wrong claims or revoked provider session is denied before scope | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0122-001 | BP-BLUEPRINT-0122-AC-001 | `JEST-CASE backend/src/auth/supabase.strategy.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0122-AC-001 Native Bearer with wrong claims or revoked provider session is denied before scope` |
| Current-state inventory separates BFF components from the joined migration | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0127-001 | BP-BLUEPRINT-0127-AC-001 | `JEST-CASE backend/src/auth/auth.module.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0127-AC-001 Current-state inventory separates BFF components from the joined migration` |
| Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-SESSION-CREATE-AC-001 | `JEST-CASE backend/src/auth/bff-session-authenticator.spec.ts::graph-web-native-credentials D3 contract BP-SESSION-CREATE-AC-001 Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session` |
| Narrowed tenant, role or elevation between login and first request grants no stale access | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0107-R01-AC-001 | `JEST-CASE backend/src/auth/current-user-authority.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0107-R01-AC-001 Narrowed tenant, role or elevation between login and first request grants no stale access` |
| Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0117-R01-AC-001 | `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0117-R01-AC-001 Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof` |
| Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0121-R01-AC-001 | `JEST-CASE backend/src/auth/bff-http-policy.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0121-R01-AC-001 Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected` |
| Simultaneous portal cookie and Bearer is denied as ambiguous | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0136-R01-AC-001 | `JEST-CASE backend/src/auth/guard-precedence.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0136-R01-AC-001 Simultaneous portal cookie and Bearer is denied as ambiguous` |
| Browser login, refresh and business traffic carry only the opaque session and CSRF contract | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0381-R01-AC-001 | `JEST-CASE backend/src/auth/bff-request-intake.http.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0381-R01-AC-001 Browser login, refresh and business traffic carry only the opaque session and CSRF contract` |
| Elevation is not reusable across purpose, expiry, rotation or factor removal | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-SESSION-ELEVATE-AC-001 | `JEST-CASE backend/src/auth/recent-reauth.guard.spec.ts::graph-web-native-credentials D3 contract BP-SESSION-ELEVATE-AC-001 Elevation is not reusable across purpose, expiry, rotation or factor removal` |
| A recent factor cannot serve another purpose and a notification authorizes nothing | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0118-R01-AC-001 | `JEST-CASE backend/src/auth/auth-reauth-proof.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0118-R01-AC-001 A recent factor cannot serve another purpose and a notification authorizes nothing` |
| No automatic weaker fallback when the stronger factor is unavailable | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0149-R02-AC-001 | `JEST-CASE backend/src/auth/mfa-session-proof.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0149-R02-AC-001 No automatic weaker fallback when the stronger factor is unavailable` |
| Factor enrolment cannot be swapped across browser, subject or tenant | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0150-R02-AC-001 | `JEST-CASE backend/src/auth/mfa-session-proof.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0150-R02-AC-001 Factor enrolment cannot be swapped across browser, subject or tenant` |
| Session list exposes privacy-safe facts only and never another principal's sessions | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-LIST-001 | BP-SESSION-LIST-AC-001 | `JEST-CASE backend/src/auth/auth-session.controller.spec.ts::graph-web-native-credentials D3 contract BP-SESSION-LIST-AC-001 Session list exposes privacy-safe facts only and never another principal's sessions` |
| Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-SESSION-REFRESH-AC-001 | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::graph-web-native-credentials D3 contract BP-SESSION-REFRESH-AC-001 Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation` |
| Altered session limits fail the release comparison at the exact boundary | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0119-R01-AC-001 | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0119-R01-AC-001 Altered session limits fail the release comparison at the exact boundary` |
| Refresh racing revoke on separate instances never creates two successors | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0120-R01-AC-001 | `JEST-CASE backend/src/auth/bff-session.store.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0120-R01-AC-001 Refresh racing revoke on separate instances never creates two successors` |
| A lost refresh response is never replayed through a raw fallback | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0123-R01-AC-001 | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0123-R01-AC-001 A lost refresh response is never replayed through a raw fallback` |
| Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0126-R01-AC-001 | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0126-R01-AC-001 Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state` |
| Refresh traffic shows only the opaque session and CSRF contract | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0381-R02-AC-001 | `JEST-CASE backend/src/auth/bff-request-intake.http.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0381-R02-AC-001 Refresh traffic shows only the opaque session and CSRF contract` |
| Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0419-FRESH006-AC-002 | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0419-FRESH006-AC-002 Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics` |
| Replay capture is default off and captures nothing outside the allowlist | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `JEST-CASE backend/src/auth/auth.controller.spec.ts::graph-web-native-credentials D3 contract BP-SESSION-REPLAY-CAPTURE-AC-001 Replay capture is default off and captures nothing outside the allowlist (BP-SESSION-REPLAY-001)` |
| Allowlisted low-risk replay only, with consent and kill switch | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `JEST-CASE backend/src/auth/dto/auth.dto.spec.ts::graph-web-native-credentials D3 contract BP-SESSION-REPLAY-CAPTURE-AC-001 Allowlisted low-risk replay only, with consent and kill switch (BP-SESSION-REPLAY-CAPTURE-001)` |
| Operational counters do not enable crash payloads or replay | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0433-R04-AC-001 | `JEST-CASE backend/src/auth/dto/auth.dto.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0433-R04-AC-001 Operational counters do not enable crash payloads or replay` |
| Withdrawing analytics consent stops queued replay events by their own inventory | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0455-R04-AC-001 | `JEST-CASE backend/src/auth/dto/auth.dto.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0455-R04-AC-001 Withdrawing analytics consent stops queued replay events by their own inventory` |
| Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0456-R03-AC-001 | `JEST-CASE backend/src/auth/dto/auth.dto.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0456-R03-AC-001 Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay` |
| Two instances, refresh races, event polls, push registration and offline replay all observe revocation | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-SESSION-REVOKE-AC-001 | `JEST-CASE backend/src/auth/bff-session.store.spec.ts::graph-web-native-credentials D3 contract BP-SESSION-REVOKE-AC-001 Two instances, refresh races, event polls, push registration and offline replay all observe revocation` |
| Altered limits fail comparison and revocation timing holds at the boundary | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0119-R02-AC-001 | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0119-R02-AC-001 Altered limits fail comparison and revocation timing holds at the boundary` |
| Password reset or suspension revokes sessions at the configured scope without erasing history | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0124-R01-AC-001 | `JEST-CASE backend/src/auth/auth-verification.controller.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0124-R01-AC-001 Password reset or suspension revokes sessions at the configured scope without erasing history` |
| Revocation on instance A is denied on instance B despite a cached authorization | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0125-R01-AC-001 | `JEST-CASE backend/src/auth/bff-session-authenticator.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0125-R01-AC-001 Revocation on instance A is denied on instance B despite a cached authorization` |
| Faults during revocation leave one chain or an explicit terminal state with generic reauthentication | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0126-R02-AC-001 | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0126-R02-AC-001 Faults during revocation leave one chain or an explicit terminal state with generic reauthentication` |
| Lost completion response reconciles recovery and revocation once | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0147-R02-AC-001 | `JEST-CASE backend/src/auth/auth-verification.controller.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0147-R02-AC-001 Lost completion response reconciles recovery and revocation once` |
| List, revoke one or all during refresh and offline work | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0154-R01-AC-001 | `JEST-CASE backend/src/auth/auth-session.controller.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0154-R01-AC-001 List, revoke one or all during refresh and offline work` |
| Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0155-R01-AC-001 | `JEST-CASE backend/src/auth/current-user-authority.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0155-R01-AC-001 Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity` |
| At effective exit access is revoked at the next boundary and exit work is reported separately | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0243-R01-AC-001 | `JEST-CASE backend/src/auth/role-context-delete.helper.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0243-R01-AC-001 At effective exit access is revoked at the next boundary and exit work is reported separately` |
| Revoking the exact browser session clears its cookie and denies replay of prior session material | PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0381-R03-AC-001 | `JEST-CASE backend/src/auth/bff-session.store.spec.ts::graph-web-native-credentials D3 contract BP-BLUEPRINT-0381-R03-AC-001 Revoking the exact browser session clears its cookie and denies replay of prior session material` |
| Disabled ceremony or substituted state yields no token or session | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0112-001 | BP-BLUEPRINT-0112-AC-001 | `JEST-CASE backend/src/auth/bff-request-intake.http.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0112-AC-001 Disabled ceremony or substituted state yields no token or session` |
| Native Bearer with wrong claims or revoked provider session is denied before scope | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0122-001 | BP-BLUEPRINT-0122-AC-001 | `DART-CASE apps/flutter/test/core/auth/auth_service_test.dart::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0122-AC-001 Native Bearer with wrong claims or revoked provider session is denied before scope` |
| Current-state inventory separates BFF components from the joined migration | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0127-001 | BP-BLUEPRINT-0127-AC-001 | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0127-AC-001 Current-state inventory separates BFF components from the joined migration` |
| Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-SESSION-CREATE-AC-001 | `JEST-CASE backend/src/auth/guard-precedence.spec.ts::graph-web-native-credentials D4 behaviour BP-SESSION-CREATE-AC-001 Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session` |
| Narrowed tenant, role or elevation between login and first request grants no stale access | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0107-R01-AC-001 | `JEST-CASE backend/src/auth/roles.guard.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0107-R01-AC-001 Narrowed tenant, role or elevation between login and first request grants no stale access` |
| Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0117-R01-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/auth.spec.ts::chromium::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0117-R01-AC-001 Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof` |
| Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0121-R01-AC-001 | `JEST-CASE backend/src/auth/bff-request-intake.http.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0121-R01-AC-001 Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected` |
| Simultaneous portal cookie and Bearer is denied as ambiguous | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0136-R01-AC-001 | `JEST-CASE backend/src/auth/supabase.guard.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0136-R01-AC-001 Simultaneous portal cookie and Bearer is denied as ambiguous` |
| Browser login, refresh and business traffic carry only the opaque session and CSRF contract | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0381-R01-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/auth.spec.ts::chromium::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0381-R01-AC-001 Browser login, refresh and business traffic carry only the opaque session and CSRF contract` |
| Elevation is not reusable across purpose, expiry, rotation or factor removal | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-SESSION-ELEVATE-AC-001 | `JEST-CASE backend/src/auth/mfa-session-proof.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-SESSION-ELEVATE-AC-001 Elevation is not reusable across purpose, expiry, rotation or factor removal` |
| A recent factor cannot serve another purpose and a notification authorizes nothing | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0118-R01-AC-001 | `JEST-CASE backend/src/auth/auth-reauth.integration.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0118-R01-AC-001 A recent factor cannot serve another purpose and a notification authorizes nothing` |
| No automatic weaker fallback when the stronger factor is unavailable | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0149-R02-AC-001 | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0149-R02-AC-001 No automatic weaker fallback when the stronger factor is unavailable` |
| Factor enrolment cannot be swapped across browser, subject or tenant | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0150-R02-AC-001 | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0150-R02-AC-001 Factor enrolment cannot be swapped across browser, subject or tenant` |
| Session list exposes privacy-safe facts only and never another principal's sessions | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-LIST-001 | BP-SESSION-LIST-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-SESSION-LIST-AC-001 Session list exposes privacy-safe facts only and never another principal's sessions` |
| Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-SESSION-REFRESH-AC-001 | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::graph-web-native-credentials D4 behaviour BP-SESSION-REFRESH-AC-001 Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation` |
| Altered session limits fail the release comparison at the exact boundary | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0119-R01-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0119-R01-AC-001 Altered session limits fail the release comparison at the exact boundary` |
| Refresh racing revoke on separate instances never creates two successors | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0120-R01-AC-001 | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0120-R01-AC-001 Refresh racing revoke on separate instances never creates two successors` |
| A lost refresh response is never replayed through a raw fallback | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0123-R01-AC-001 | `DART-CASE apps/flutter/test/core/auth/auth_service_extended_test.dart::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0123-R01-AC-001 A lost refresh response is never replayed through a raw fallback` |
| Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0126-R01-AC-001 | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0126-R01-AC-001 Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state` |
| Refresh traffic shows only the opaque session and CSRF contract | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0381-R02-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/auth.spec.ts::chromium::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0381-R02-AC-001 Refresh traffic shows only the opaque session and CSRF contract` |
| Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0419-FRESH006-AC-002 | `DART-CASE apps/flutter/test/core/auth/auth_service_extended_test.dart::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0419-FRESH006-AC-002 Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics` |
| Replay capture is default off and captures nothing outside the allowlist | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/auth.spec.ts::chromium::graph-web-native-credentials D4 behaviour BP-SESSION-REPLAY-CAPTURE-AC-001 Replay capture is default off and captures nothing outside the allowlist (BP-SESSION-REPLAY-001)` |
| Allowlisted low-risk replay only, with consent and kill switch | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-SESSION-REPLAY-CAPTURE-AC-001 Allowlisted low-risk replay only, with consent and kill switch (BP-SESSION-REPLAY-CAPTURE-001)` |
| Operational counters do not enable crash payloads or replay | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0433-R04-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0433-R04-AC-001 Operational counters do not enable crash payloads or replay` |
| Withdrawing analytics consent stops queued replay events by their own inventory | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0455-R04-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0455-R04-AC-001 Withdrawing analytics consent stops queued replay events by their own inventory` |
| Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0456-R03-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0456-R03-AC-001 Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay` |
| Two instances, refresh races, event polls, push registration and offline replay all observe revocation | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-SESSION-REVOKE-AC-001 | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::graph-web-native-credentials D4 behaviour BP-SESSION-REVOKE-AC-001 Two instances, refresh races, event polls, push registration and offline replay all observe revocation` |
| Altered limits fail comparison and revocation timing holds at the boundary | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0119-R02-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0119-R02-AC-001 Altered limits fail comparison and revocation timing holds at the boundary` |
| Password reset or suspension revokes sessions at the configured scope without erasing history | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0124-R01-AC-001 | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0124-R01-AC-001 Password reset or suspension revokes sessions at the configured scope without erasing history` |
| Revocation on instance A is denied on instance B despite a cached authorization | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0125-R01-AC-001 | `JEST-CASE backend/src/auth/bff-session-store.integration.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0125-R01-AC-001 Revocation on instance A is denied on instance B despite a cached authorization` |
| Faults during revocation leave one chain or an explicit terminal state with generic reauthentication | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0126-R02-AC-001 | `JEST-CASE backend/src/auth/bff-session-lifecycle.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0126-R02-AC-001 Faults during revocation leave one chain or an explicit terminal state with generic reauthentication` |
| Lost completion response reconciles recovery and revocation once | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0147-R02-AC-001 | `JEST-CASE backend/src/auth/auth-reauth.integration.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0147-R02-AC-001 Lost completion response reconciles recovery and revocation once` |
| List, revoke one or all during refresh and offline work | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0154-R01-AC-001 | `JEST-CASE backend/src/auth/session-tracking.helper.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0154-R01-AC-001 List, revoke one or all during refresh and offline work` |
| Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0155-R01-AC-001 | `JEST-CASE backend/src/auth/roles-guard-cross-tenant-resource-target.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0155-R01-AC-001 Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity` |
| At effective exit access is revoked at the next boundary and exit work is reported separately | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0243-R01-AC-001 | `JEST-CASE backend/src/auth/revoke-role-ceiling.spec.ts::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0243-R01-AC-001 At effective exit access is revoked at the next boundary and exit work is reported separately` |
| Revoking the exact browser session clears its cookie and denies replay of prior session material | PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0381-R03-AC-001 | `PLAYWRIGHT-CASE apps/portal/e2e/auth.spec.ts::chromium::graph-web-native-credentials D4 behaviour BP-BLUEPRINT-0381-R03-AC-001 Revoking the exact browser session clears its cookie and denies replay of prior session material` |
| Disabled ceremony or substituted state yields no token or session | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0112-001 | BP-BLUEPRINT-0112-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0112-AC-001 Disabled ceremony or substituted state yields no token or session` |
| Native Bearer with wrong claims or revoked provider session is denied before scope | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0122-001 | BP-BLUEPRINT-0122-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0122-AC-001 Native Bearer with wrong claims or revoked provider session is denied before scope` |
| Current-state inventory separates BFF components from the joined migration | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-BLUEPRINT-0127-001 | BP-BLUEPRINT-0127-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0127-AC-001 Current-state inventory separates BFF components from the joined migration` |
| Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-SESSION-CREATE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-SESSION-CREATE-AC-001 Credential confusion, fixation, stale authority and concurrent creation cannot issue a foreign session` |
| Narrowed tenant, role or elevation between login and first request grants no stale access | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0107-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0107-R01-AC-001 Narrowed tenant, role or elevation between login and first request grants no stale access` |
| Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0117-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0117-R01-AC-001 Browser state across login, refresh, offline and logout holds only the opaque cookie and CSRF proof` |
| Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0121-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0121-R01-AC-001 Wrong Origin, Fetch Metadata, stale CSRF or cookie plus Authorization is rejected` |
| Simultaneous portal cookie and Bearer is denied as ambiguous | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0136-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0136-R01-AC-001 Simultaneous portal cookie and Bearer is denied as ambiguous` |
| Browser login, refresh and business traffic carry only the opaque session and CSRF contract | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-CREATE-001 | BP-BLUEPRINT-0381-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0381-R01-AC-001 Browser login, refresh and business traffic carry only the opaque session and CSRF contract` |
| Elevation is not reusable across purpose, expiry, rotation or factor removal | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-SESSION-ELEVATE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-SESSION-ELEVATE-AC-001 Elevation is not reusable across purpose, expiry, rotation or factor removal` |
| A recent factor cannot serve another purpose and a notification authorizes nothing | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0118-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0118-R01-AC-001 A recent factor cannot serve another purpose and a notification authorizes nothing` |
| No automatic weaker fallback when the stronger factor is unavailable | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0149-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0149-R02-AC-001 No automatic weaker fallback when the stronger factor is unavailable` |
| Factor enrolment cannot be swapped across browser, subject or tenant | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-ELEVATE-001 | BP-BLUEPRINT-0150-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0150-R02-AC-001 Factor enrolment cannot be swapped across browser, subject or tenant` |
| Session list exposes privacy-safe facts only and never another principal's sessions | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-LIST-001 | BP-SESSION-LIST-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-SESSION-LIST-AC-001 Session list exposes privacy-safe facts only and never another principal's sessions` |
| Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-SESSION-REFRESH-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-SESSION-REFRESH-AC-001 Concurrent refresh, replay, theft, outage and lost response leave one chain or explicit revocation` |
| Altered session limits fail the release comparison at the exact boundary | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0119-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0119-R01-AC-001 Altered session limits fail the release comparison at the exact boundary` |
| Refresh racing revoke on separate instances never creates two successors | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0120-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0120-R01-AC-001 Refresh racing revoke on separate instances never creates two successors` |
| A lost refresh response is never replayed through a raw fallback | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0123-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0123-R01-AC-001 A lost refresh response is never replayed through a raw fallback` |
| Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0126-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0126-R01-AC-001 Provider outage, partial storage failure, rotation race and response loss end in one chain or a terminal state` |
| Refresh traffic shows only the opaque session and CSRF contract | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0381-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0381-R02-AC-001 Refresh traffic shows only the opaque session and CSRF contract` |
| Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REFRESH-001 | BP-BLUEPRINT-0419-FRESH006-AC-002 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0419-FRESH006-AC-002 Two-instance refresh race, lost response and cross-device revocation end deterministically without elevation from biometrics` |
| Replay capture is default off and captures nothing outside the allowlist | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-SESSION-REPLAY-CAPTURE-AC-001 Replay capture is default off and captures nothing outside the allowlist (BP-SESSION-REPLAY-001)` |
| Allowlisted low-risk replay only, with consent and kill switch | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-SESSION-REPLAY-CAPTURE-AC-001 Allowlisted low-risk replay only, with consent and kill switch (BP-SESSION-REPLAY-CAPTURE-001)` |
| Operational counters do not enable crash payloads or replay | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0433-R04-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0433-R04-AC-001 Operational counters do not enable crash payloads or replay` |
| Withdrawing analytics consent stops queued replay events by their own inventory | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0455-R04-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0455-R04-AC-001 Withdrawing analytics consent stops queued replay events by their own inventory` |
| Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REPLAY-CAPTURE-001 | BP-BLUEPRINT-0456-R03-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0456-R03-AC-001 Sensitive canaries in a crash or replay payload are denied and withdrawal stops queued replay` |
| Two instances, refresh races, event polls, push registration and offline replay all observe revocation | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-SESSION-REVOKE-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-SESSION-REVOKE-AC-001 Two instances, refresh races, event polls, push registration and offline replay all observe revocation` |
| Altered limits fail comparison and revocation timing holds at the boundary | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0119-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0119-R02-AC-001 Altered limits fail comparison and revocation timing holds at the boundary` |
| Password reset or suspension revokes sessions at the configured scope without erasing history | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0124-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0124-R01-AC-001 Password reset or suspension revokes sessions at the configured scope without erasing history` |
| Revocation on instance A is denied on instance B despite a cached authorization | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0125-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0125-R01-AC-001 Revocation on instance A is denied on instance B despite a cached authorization` |
| Faults during revocation leave one chain or an explicit terminal state with generic reauthentication | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0126-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0126-R02-AC-001 Faults during revocation leave one chain or an explicit terminal state with generic reauthentication` |
| Lost completion response reconciles recovery and revocation once | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0147-R02-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0147-R02-AC-001 Lost completion response reconciles recovery and revocation once` |
| List, revoke one or all during refresh and offline work | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0154-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0154-R01-AC-001 List, revoke one or all during refresh and offline work` |
| Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0155-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0155-R01-AC-001 Stolen handle, fixation, stale instance and narrowing deny new access but keep recovery identity` |
| At effective exit access is revoked at the next boundary and exit work is reported separately | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0243-R01-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0243-R01-AC-001 At effective exit access is revoked at the next boundary and exit work is reported separately` |
| Revoking the exact browser session clears its cookie and denies replay of prior session material | PRODUCT-D5-BPA-WEB-NATIVE-CREDENTIALS | BP-SESSION-REVOKE-001 | BP-BLUEPRINT-0381-R03-AC-001 | `JEST-CASE backend/src/common/graph-web-native-credentials-acceptance.spec.ts::graph-web-native-credentials acceptance BP-BLUEPRINT-0381-R03-AC-001 Revoking the exact browser session clears its cookie and denies replay of prior session material` |

**Anchor files added to task write scope (`new_paths`):**

- PRODUCT-D4-BPA-WEB-NATIVE-CREDENTIALS: `apps/flutter/test/core/auth/auth_service_test.dart`, `apps/portal/e2e/auth.spec.ts`, `apps/flutter/test/core/auth/auth_service_extended_test.dart`

---

## Agent implementation request

Copy this block when asking an agent to implement the feature (`@` this file and its anchors file):

```text
Implement feature 42 (Web and Native Credentials, Sessions and Step-up) from features/feature-42-web-native-credentials.md on branch `feature/42-web-native-credentials`.

Layer order: (1) specification and traceability (PRODUCT-D1) -> (2) backend policy helper and domain rules (D2) ->
(3) generated contract: DTOs, OpenAPI, TypeScript and Dart projections (D3) -> (4) portal / native surface behaviour (D4) ->
(5) acceptance suite and evidence (D5). Do not start a layer before the previous one is green.
Implement every FR in order. For each row of the Test Coverage Map author the named case in the named file and run it in its canonical check
(`node scripts/canonical-backend-verification.mjs run` then `check` for backend rows; Vitest for portal rows; `flutter test` for Dart rows).
Honour CLAUDE.md: tenant plus school/resource predicate on every query (service_role bypasses RLS), validated DTOs with Swagger decorators,
pages of at most 100, durable idempotency on every effectful mutation, MUI v7 on web, native Flutter widgets on mobile, no direct Supabase business calls.
Do not enable `BFF_WEB_SESSION_ENABLED` or `BFF_CEREMONIES_ENABLED` outside staging evidence; never place a secret or key in a file, test fixture or log.
Do not implement behaviour that is not in this spec, and do not enable any operation that FIRST_SCHOOL_PORTAL_V1 does not list as ENABLED.
Record the round in scripts/masterpiece/state.json with spec_clauses; never hand-edit generated files.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`: `backend/src/auth/web-native-credentials.controller.ts`, `backend/src/auth/web-native-credentials.helper.ts`, `backend/src/auth/dto/web-native-credentials.dto.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated (`cd backend && npm run swagger:export`, then the pinned generators)
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong relationship, revoked grant, disabled operation)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] storage-inspection canary test passes on the exact production artifact (no provider token in any browser-visible location)
- [ ] each AUTH-WEB-AC-010 enforcement boundary reverted and restored with the named anchor failing then passing
- [ ] browser `persistSession` Supabase client, client-generated CSRF and direct browser OAuth call removed; `/api` rewrite precedes the SPA fallback

---

## Out of Scope

- Employment exit decisions, payslip document access and handover: `features/feature-43-work-and-leave.md`, BPA-PAYROLL and BPA-EMPLOYMENT-PROTECTED-DECISIONS (this feature owns only session and access revocation).
- Surface admission, state model and token rules for the UI: `features/feature-41-ux-journeys.md`.
- The authentication ceremonies themselves (password policy, recovery wording, invitation acceptance, forced password change): BPA-AUTH-CEREMONIES.
- Native custody ADR and the native release profile: BPA-NATIVE-SESSION-CUSTODY.
- OAuth, passkeys, magic links, OTP sign-in, identity link/unlink, account-status transitions, age transition and multi-tenant switching (disabled in release 1).
- Telemetry, analytics and crash diagnostics beyond the default-off replay controls: BPB-SECURITY-PRIVACY-TELEMETRY and LB-26.
- Key custody operations and backups: OPS-KEYS-001-CUSTODY and OPS-BACKUP-001/002.
- Rate-limit calibration for the school NAT population: LB-34 and D3-SESSION-NAT-BUDGETS.
- A self-service session management screen in release 1 (BP-SESSION-LIST-001 is not enabled).

---

## Release Status

| Item | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|------|-----------------------------------|-------|
| BP-SESSION-CREATE-001 (row 7), BP-SESSION-REFRESH-001 (row 8), BP-SESSION-REVOKE-001 (row 9) | **proposed ENABLED (draft, unapproved), list A** | Via BFF cookie only; implementation is an open release blocker (D3-SESSION); `BFF_WEB_SESSION_ENABLED` unset until key custody and staging smoke exist. |
| BP-SESSION-ELEVATE-001 and BP-IDENTITY-MFA-001 | **List B of the draft profile (disabled unless the packet enables them); named in the 54-row operation set by OWNER-IDENTITY-001 / LB-06-F08 (DECIDED, AMENDED), effective only after receipt R1 and the governed rebind** | TOTP only, operator and school-administrator principals defined by live grants; no SMS/email fallback; if staging cannot prove principal-scoped MFA by 2026-11-28 the decision's own reversal rule applies (tenant-wide MFA or a moved date, never MFA-off). |
| BP-SESSION-LIST-001 | **Disabled** | Revocation by operator/administrator path (rows 9 and 14); revisit in a later profile. |
| BP-SESSION-REPLAY-001 and BP-SESSION-REPLAY-CAPTURE-001 | **Disabled (list C / kept off)** | Specified as default-off controls; LB-26 keeps replay and analytics off. |
| Native Bearer validation (BP-BLUEPRINT-0122-001) | **N/A candidate with receipt (RG-C6)** | Bearer to enabled operations is denied at stage two (ADR-007-A7); native custody ADR pending. |
| Browser/native credential non-conformances (0127) | **Release blockers** | Persisted portal Supabase session, client CSRF, missing /api rewrite, Flutter whole-session persistence. |
| Control prerequisite 0112 | Applies to every enabled ceremony | PRE_PRINCIPAL class in the publication baseline (J-C11). |
| SameSite policy, calibrated lifetimes | **Waiting on owner review / staging** | OPEN items 10 and the OPS-KEYS-001 calibration. |

**Activation blockers from the register (generated).** 10 of the 10 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The answers below are falsifiable; where evidence is missing the item is open, not assumed.

### 1. Specification integrity

Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:

- Reconciled sources: PRODUCT_SPEC rows for the ten requirements (CONTROL_PREREQUISITE and ATOMIC, full-scope unapproved set, with list A rows 7 to 9 and the LB-05/LB-06-F08 additions); BLUEPRINT.md 4.3, 4.4 and 16.6 (spans BP-SPAN-0166 to 0249, 0600, 0657, 0677, 0717, 0718); accepted ADR-005 with AUTH-WEB-AC-001 to 010; BFF_SESSION_STORAGE_SPEC.md; owner decisions OWNER-IDENTITY-001, LB-06-F08, AUTH-CEREMONY-LIFETIMES, OPS-KEYS-001, ADR-007-A7, LB-18, LB-26.
- Current-state evidence read on 2026-10-09: additive BFF files and specs in `backend/src/auth`; `apps/portal/src/integrations/supabase/client.ts` with `persistSession: true`; `apps/portal/vercel.json` has only the SPA fallback rewrite; `apps/flutter/lib/core/auth/secure_supabase_local_storage.dart` persists the whole Supabase session string in the platform keystore; existing `POST /auth/session/login` records a Bearer login.
- Limits: the owner decisions are agent-made under delegation and unsigned (TRUST-R1/R2, PROFILE-R1/R2); lifetimes are provisional until a staging run; no joined end-to-end BFF proof exists; the native custody clause is a proposed NEW-CLAUSE.

Evidence that would prove this specification wrong (falsifiers) and what happens if one is observed:

- The joined two-instance proof shows two live successors, a resurrected session or a possibly consumed token replayed: the CAS/fencing model is wrong.
- The Vercel `/api` rewrite cannot forward the client address and Cookie without degrading per-identifier budgets or cookie semantics (D3-SESSION-FORWARDING): the routing assumption is wrong.
- The selected Flutter SDK cannot avoid persisting a full access-token-bearing session: the native profile must remain disabled and the native custody clause is falsified for that SDK.
- Staging shows more than 1 percent login 429s or refresh failures with the provisional lifetimes, or counsel requires a shorter idle limit: the numbers change by recorded decision.
- A school operator cannot complete TOTP enrolment on two devices: the mandatory two-factor enrolment rule needs an approved alternative, not silent relaxation.
- A seeded token canary is readable from browser state after any ceremony: the whole web boundary is non-conforming.

A falsifier returns the work to the earliest affected phase and repairs the clause before any test or code is made green against it.

### 2. Implementation conformance

Chain per requirement: requirement -> AC -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control.

| Requirement | AC | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----|----------|-------------------------|----------------------|-------------------|------------------|
| BP-BLUEPRINT-0112-001 | BP-BLUEPRINT-0112-AC-001 | `DECISION::BP-BLUEPRINT-0112-001` (BP-CAND-0112) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/auth.controller.spec.ts`; `backend/src/auth/bff-request-intake.http.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-BLUEPRINT-0112-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | disabled ceremony invocation. | Invalidate attempt and show approved recovery. |
| BP-BLUEPRINT-0122-001 | BP-BLUEPRINT-0122-AC-001 | `DECISION::BP-BLUEPRINT-0122-001` (BP-CAND-0122) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/supabase.strategy.spec.ts`; `apps/flutter/test/core/auth/auth_service_test.dart` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-BLUEPRINT-0122-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | token/principal mismatch. | Pause transport and reauthenticate safely. |
| BP-BLUEPRINT-0127-001 | BP-BLUEPRINT-0127-AC-001 | `DECISION::BP-BLUEPRINT-0127-001` (BP-CAND-0127) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/auth.module.spec.ts`; `backend/src/auth/bff-session-store.integration.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-BLUEPRINT-0127-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | stale architecture warning or credential exposure. | Correct inventory and retain activation blockers. |
| BP-SESSION-CREATE-001 | BP-SESSION-CREATE-AC-001, BP-BLUEPRINT-0107-R01-AC-001, BP-BLUEPRINT-0117-R01-AC-001, BP-BLUEPRINT-0121-R01-AC-001, BP-BLUEPRINT-0136-R01-AC-001, BP-BLUEPRINT-0381-R01-AC-001 | `DECISION::BP-SESSION-CREATE-001` (BP-CAND-0107, BP-CAND-0117, BP-CAND-0121, BP-CAND-0136, BP-CAND-0381, BP-CAND-0419) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/bff-session-authenticator.spec.ts`; `backend/src/auth/guard-precedence.spec.ts`; `backend/src/auth/current-user-authority.helper.spec.ts`; `backend/src/auth/roles.guard.spec.ts`; `backend/src/auth/bff-http-policy.helper.spec.ts`; `apps/portal/e2e/auth.spec.ts`; `backend/src/auth/bff-request-intake.http.spec.ts`; `backend/src/auth/supabase.guard.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-SESSION-CREATE-AC-001, BP-BLUEPRINT-0107-R01-AC-001, BP-BLUEPRINT-0117-R01-AC-001, BP-BLUEPRINT-0121-R01-AC-001, BP-BLUEPRINT-0136-R01-AC-001, BP-BLUEPRINT-0381-R01-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | initial authority denial. | Restart principal/context resolution. |
| BP-SESSION-ELEVATE-001 | BP-SESSION-ELEVATE-AC-001, BP-BLUEPRINT-0118-R01-AC-001, BP-BLUEPRINT-0149-R02-AC-001, BP-BLUEPRINT-0150-R02-AC-001 | `DECISION::BP-SESSION-ELEVATE-001` (BP-CAND-0118, BP-CAND-0149, BP-CAND-0150) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/recent-reauth.guard.spec.ts`; `backend/src/auth/mfa-session-proof.helper.spec.ts`; `backend/src/auth/auth-reauth-proof.helper.spec.ts`; `backend/src/auth/auth-reauth.integration.spec.ts`; `backend/src/auth/mfa-policy.guard.spec.ts`; `backend/src/auth/auth-verification.service.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-SESSION-ELEVATE-AC-001, BP-BLUEPRINT-0118-R01-AC-001, BP-BLUEPRINT-0149-R02-AC-001, BP-BLUEPRINT-0150-R02-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | stale/wrong-purpose elevation. | Require fresh ceremony and retain prior intent. |
| BP-SESSION-LIST-001 | BP-SESSION-LIST-AC-001 | `DECISION::BP-SESSION-LIST-001` (BP-CAND-0154) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/auth-session.controller.spec.ts`; `backend/src/auth/session-tracking.helper.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-SESSION-LIST-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | session-revocation lag. | Fence generation and reconcile ambiguous provider logout. |
| BP-SESSION-REFRESH-001 | BP-SESSION-REFRESH-AC-001, BP-BLUEPRINT-0119-R01-AC-001, BP-BLUEPRINT-0120-R01-AC-001, BP-BLUEPRINT-0123-R01-AC-001, BP-BLUEPRINT-0126-R01-AC-001, BP-BLUEPRINT-0381-R02-AC-001, BP-BLUEPRINT-0419-FRESH006-AC-002 | `DECISION::BP-SESSION-REFRESH-001` (BP-CAND-0119, BP-CAND-0120, BP-CAND-0123, BP-CAND-0126, BP-CAND-0381, BP-CAND-0419) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/bff-session-lifecycle.helper.spec.ts`; `backend/src/auth/bff-session-store.integration.spec.ts`; `backend/src/auth/session-tracking.helper.spec.ts`; `backend/src/auth/bff-session.store.spec.ts`; `backend/src/auth/bff-provider-exchange.helper.spec.ts`; `apps/flutter/test/core/auth/auth_service_extended_test.dart`; `backend/src/auth/bff-request-intake.http.spec.ts`; `apps/portal/e2e/auth.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-SESSION-REFRESH-AC-001, BP-BLUEPRINT-0119-R01-AC-001, BP-BLUEPRINT-0120-R01-AC-001, BP-BLUEPRINT-0123-R01-AC-001, BP-BLUEPRINT-0126-R01-AC-001, BP-BLUEPRINT-0381-R02-AC-001, BP-BLUEPRINT-0419-FRESH006-AC-002; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | session-policy drift. | Fence affected session chains and require reauthentication. |
| BP-SESSION-REPLAY-001 | BP-SESSION-REPLAY-CAPTURE-AC-001 | `DECISION::BP-SESSION-REPLAY-001` (BP-CAND-0433) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/auth.controller.spec.ts`; `apps/portal/e2e/auth.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-SESSION-REPLAY-CAPTURE-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | privacy_capture_denied, rights_request_age and copy_reconciliation_incomplete by safe data class | Stop affected collection/dispatch, revoke future access, reconcile each copy and publish a minimal completed or lawful-denial rights receipt. |
| BP-SESSION-REPLAY-CAPTURE-001 | BP-SESSION-REPLAY-CAPTURE-AC-001, BP-BLUEPRINT-0433-R04-AC-001, BP-BLUEPRINT-0455-R04-AC-001, BP-BLUEPRINT-0456-R03-AC-001 | `DECISION::BP-SESSION-REPLAY-CAPTURE-001` (BP-CAND-0433, BP-CAND-0455, BP-CAND-0456) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/dto/auth.dto.spec.ts`; `backend/src/auth/session-tracking.helper.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-SESSION-REPLAY-CAPTURE-AC-001, BP-BLUEPRINT-0433-R04-AC-001, BP-BLUEPRINT-0455-R04-AC-001, BP-BLUEPRINT-0456-R03-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | privacy_capture_denied, rights_request_age and copy_reconciliation_incomplete by safe data class | Stop affected collection/dispatch, revoke future access, reconcile each copy and publish a minimal completed or lawful-denial rights receipt. |
| BP-SESSION-REVOKE-001 | BP-SESSION-REVOKE-AC-001, BP-BLUEPRINT-0119-R02-AC-001, BP-BLUEPRINT-0124-R01-AC-001, BP-BLUEPRINT-0125-R01-AC-001, BP-BLUEPRINT-0126-R02-AC-001, BP-BLUEPRINT-0147-R02-AC-001, BP-BLUEPRINT-0154-R01-AC-001, BP-BLUEPRINT-0155-R01-AC-001, BP-BLUEPRINT-0243-R01-AC-001, BP-BLUEPRINT-0381-R03-AC-001 | `DECISION::BP-SESSION-REVOKE-001` (BP-CAND-0119, BP-CAND-0124, BP-CAND-0125, BP-CAND-0126, BP-CAND-0147, BP-CAND-0154, BP-CAND-0155, BP-CAND-0243, BP-CAND-0381, BP-CAND-0419) | `backend/src/common/graph-web-native-credentials-policy-helper.ts`; `backend/src/auth/bff-session.store.spec.ts`; `backend/src/auth/bff-session-store.integration.spec.ts`; `backend/src/auth/bff-session-lifecycle.helper.spec.ts`; `backend/src/auth/session-tracking.helper.spec.ts`; `backend/src/auth/auth-verification.controller.spec.ts`; `backend/src/auth/auth-verification.service.spec.ts`; `backend/src/auth/bff-session-authenticator.spec.ts`; `backend/src/auth/bff-provider-exchange.helper.spec.ts`; `backend/src/auth/auth-reauth.integration.spec.ts`; `backend/src/auth/auth-session.controller.spec.ts`; `backend/src/auth/current-user-authority.helper.spec.ts`; `backend/src/auth/roles-guard-cross-tenant-resource-target.spec.ts`; `backend/src/auth/role-context-delete.helper.spec.ts`; `backend/src/auth/revoke-role-ceiling.spec.ts`; `apps/portal/e2e/auth.spec.ts` | `graph-web-native-credentials-acceptance.spec.ts` cases for BP-SESSION-REVOKE-AC-001, BP-BLUEPRINT-0119-R02-AC-001, BP-BLUEPRINT-0124-R01-AC-001, BP-BLUEPRINT-0125-R01-AC-001, BP-BLUEPRINT-0126-R02-AC-001, BP-BLUEPRINT-0147-R02-AC-001, BP-BLUEPRINT-0154-R01-AC-001, BP-BLUEPRINT-0155-R01-AC-001, BP-BLUEPRINT-0243-R01-AC-001, BP-BLUEPRINT-0381-R03-AC-001; `features/anchors/BPA-WEB-NATIVE-CREDENTIALS.json` | session-policy drift. | Fence affected session chains and require reauthentication. |

**Detect, contain, reverse.** Detection: the signals listed under Security plus login 429 rate, refresh failure rate, revocation lag and the stale-instance probe. Containment: `BFF_WEB_SESSION_ENABLED`/`BFF_CEREMONIES_ENABLED` off; per-operation absence from the ENABLED set; Bearer denied at stage two; disabling portal cookie auth and forcing re-login without affecting Flutter validation; `ReleaseAdmissionGuard` as outer containment (not conformance evidence; the compiled additive BFF code and the legacy browser path remain in audit scope until verified or removed). Reversal: revoke BFF rows and cookies, promote the last known-good artifact/configuration, show auth-unavailable; the browser localStorage path is never a fallback; key rotation with explicit retained versions.

### 3. Completion path

| State | What makes this feature reach it |
|-------|----------------------------------|
| IMPLEMENTED | Joined BFF login/callback/refresh/logout/recovery/MFA endpoints, portal routing and UI, and removal of the persisted browser session written; anchors authored for all 36 `ac_map` entries. |
| VERIFIED | All anchors green on the exact tree (Docker battery `run` then `check`, coverage 99/99/99/81, Vitest/Playwright for portal rows, `flutter test` for Dart rows) with revert-fail-restore-pass proof of each AUTH-WEB-AC-010 boundary and the two-instance real-PostgreSQL proof. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H. |
| RELEASE-READY | Exact artifact, staging smoke, key custody and rotation rehearsal, anti-enumeration timing evidence, `/api` rewrite review, calibrated lifetimes recorded, ADR-007 accepted (TRUST-R2) and PROFILE-R1/R2 signed; rollback drill evidence retained. |
| PRODUCTION-COMPLETE | Deployed to the first school; sign-in, refresh, step-up and revoke critical journeys healthy through the observation window; no canary exposure; follow-ups owned. Until then nothing here is described as live. |

Owned follow-ups and FIXED-NOT-LIVE rules:

- FIXED-NOT-LIVE rule: repository work on the BFF is never called deployed while key custody, the staging smoke, the rewrite review, the Resend sender or the profile receipts are missing.
- Owner actions: generate and paste session keys per OPS-KEYS-001-CUSTODY (2026-11-24 session), review the /api rewrite and SameSite policy before merge, calibrate lifetimes on staging, sign TRUST-R1/R2 and PROFILE-R1/R2, perform operator-assisted MFA reset procedure rehearsal.
- Owned: platform operator (signals, runbooks), security reviewer (native custody ADR), BPA-NATIVE-SESSION-CUSTODY owner (native profile).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
