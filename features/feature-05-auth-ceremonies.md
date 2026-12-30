# Feature: Identity Ceremonies: Password, Recovery, MFA, Account Linking, OAuth, Passkeys, Repair and Application Intake

**Feature ID:** 05
**BrightPath feature:** BPA-AUTH-CEREMONIES
**Branch pattern:** `feature/05-auth-ceremonies`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Give each surface exactly the credential ceremonies its release profile approves (password, identity-opaque recovery, TOTP MFA in release 1; link, unlink, OAuth and passkeys disabled), each single-use, origin-bound, abuse-bounded and owned by the provider and the surface-specific session authority, so that authentication, principal binding and authorization never collapse into one claim and a contact record is never an identity.
**Graph tasks:** PRODUCT-D1-BPA-AUTH-CEREMONIES (spec) · PRODUCT-D2..D5-BPA-AUTH-CEREMONIES (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-14](feature-14-domain-persistence.md) `PRODUCT-D3-BPA-DOMAIN-PERSISTENCE` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-36](feature-36-tenancy-lifecycle.md) `PRODUCT-D3-BPA-TENANCY-LIFECYCLE` (before this feature's D4/D5); [feature-42](feature-42-web-native-credentials.md) `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 14, 15, 18, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [feature-08-cohort-profiles.md](feature-08-cohort-profiles.md) (graph: PRODUCT-D3-BPA-COHORT-PROFILES supplies profile and manifest evidence); graph tasks PRODUCT-D3-BPA-DOMAIN-PERSISTENCE, PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS, PRODUCT-D3-BPA-TENANCY-LIFECYCLE and PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS must be proved before this feature's D4/D5; GRAPH-SETUP and BLUEPRINT-SEMANTICS. [feature-04-admissions.md](feature-04-admissions.md) depends on this feature for application submission.
**Related:** PRODUCT_SPEC: BP-BLUEPRINT-0100-001, BP-IDENTITY-PASSWORD-001, BP-IDENTITY-RECOVERY-001, BP-IDENTITY-MFA-001, BP-IDENTITY-OAUTH-001, BP-IDENTITY-PASSKEY-001, BP-IDENTITY-LINK-001, BP-IDENTITY-UNLINK-001, BP-IDENTITY-REPAIR-001, BP-APPLICATION-SUBMIT-001. ADR-005 (web session BFF), ADR-006, ADR-007; SECURITY_SPEC section 1.6; INV-SEC-012/014/015/020. OWNER_DECISIONS_2026-10-07 OWNER-IDENTITY-001, LB-06-F08, AUTH-CEREMONY-LIFETIMES, LB-06-F11, OWNER-PROVIDER-001, LB-05.

---

## User Stories

### US-05.1: Keep authentication, principal binding and authorization as separate authority
**As a** security owner  
**I want** a valid provider subject, a live BrightPath principal and an exact operation capability to be three separate checks  
**So that** a valid sign-in with no live school/resource capability gets no business access and neither a parent requirement nor a token role label can enable an operation

**Priority:** P1  
**Independent test:** Authenticate a valid provider subject with no live capability and call a protected operation: denied; add a role label to the token: still denied; grant the exact capability: allowed.  
**Acceptance scenarios:** see US-05.1 under Acceptance Criteria

### US-05.2: Sign in with a password through the provider and the BFF
**As a** school staff member  
**I want to** sign in with my password through the approved ceremony  
**So that** sign-in works for legitimate shared-NAT users, never reveals whether an account exists, never lets BrightPath store password material and survives provider outages predictably

**Priority:** P1  
**Independent test:** Sign in with valid, unknown, disabled and credential-less subjects, then run a distributed attack alongside a legitimate shared-NAT user: identical opaque failures, durable budgets bound the attack, the school is not locked out and no password material is stored.  
**Acceptance scenarios:** see US-05.2 under Acceptance Criteria

### US-05.3: Recover access through an identity-opaque ceremony
**As a** school staff member who lost access  
**I want to** recover or set an initial password by an emailed single-use link  
**So that** enumeration, stolen or replayed links, competing recoveries and provider outages never expose or transfer another account

**Priority:** P1  
**Independent test:** Request recovery for existing and non-existing contacts, replay and swap the link, race two recoveries and drop the response: identical responses, one coherent session transition, no account transfer.  
**Acceptance scenarios:** see US-05.3 under Acceptance Criteria

### US-05.4: Enrol and challenge a TOTP factor for administrators and operators
**As a** school administrator or platform operator  
**I want to** enrol, challenge, replace and remove a provider-owned TOTP factor  
**So that** factor secrets never reach logs, a lost factor never silently downgrades assurance, local biometrics never replace server MFA and removal revokes elevation predictably

**Priority:** P1  
**Independent test:** Enrol two factors, lose one, replay a challenge, request an SMS fallback and remove a factor: assurance only ever drops, no weaker fallback succeeds, sessions are ended on factor change and no secret canary appears anywhere.  
**Acceptance scenarios:** see US-05.4 under Acceptance Criteria

### US-05.5: Submit one minimum-data application with stable identity
**As a** prospective applicant or authorized representative  
**I want to** submit one application with the minimum lawful data and a correction path  
**So that** duplicates, malicious files and lost responses create one visible application without exposing an existing applicant, and a contact record never becomes an account, guardian or payer

**Priority:** P3  
**Independent test:** Submit twice with a lost response, with a quarantined file and with a duplicate contact: one application, no attachment leak, no account or guardian link, protected fields rejected.  
**Acceptance scenarios:** see US-05.5 under Acceptance Criteria

### US-05.6: Link, unlink and repair provider identities without merging people
**As an** account holder or support operator  
**I want to** add or remove a provider identity after fresh proof and to split a mistaken merge with evidence  
**So that** two people are never merged by matching email, the last factor is never stranded, and a mistaken merge is corrected with provenance and session fencing

**Priority:** P3  
**Independent test:** Present equal emails under two provider subjects, unlink the last factor, and split a mistaken merge: no implicit merge, no stranded account, provenance and session fencing recorded.  
**Acceptance scenarios:** see US-05.6 under Acceptance Criteria

### US-05.7: Authenticate through OAuth or passkey only when the profile approves the ceremony
**As a** security owner  
**I want** OAuth and passkey ceremonies to stay disabled until each has its own adverse and recovery evidence  
**So that** state, PKCE, nonce, origin, challenge and counter swaps never bind or log in the wrong principal and a present route never admits an unapproved factor authority

**Priority:** P3  
**Independent test:** With the ceremonies disabled invoke each route directly: denied without SMS fallback; with a test profile enabling one, run swap, replay, expiry, race and outage cases: every case denies before any session exists.  
**Acceptance scenarios:** see US-05.7 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0100-001): The platform MUST keep authentication (a provider subject), canonical principal binding (the surface-specific session contract) and authorization (exact operation, tenant, leaf school, resource, purpose, time, entitlement and elevation) as separate authority. A valid provider subject with no live school/resource capability MUST receive no business access, and a parent requirement or token role label MUST NOT enable an operation. This control prerequisite grants no end-user capability by itself.
  - Acceptance `BP-BLUEPRINT-0100-AC-001`: A valid provider subject with no live school/resource capability receives no business access; a parent requirement or token role label cannot enable the operation.
- **FR-002** (BP-IDENTITY-PASSWORD-001): The platform MUST authenticate through the configured provider password ceremony without BrightPath storing password, TOTP or backup-code material in application tables, logs or diagnostics. Unknown and rejected subjects MUST return identity-opaque outcomes; distributed attacks MUST hit durable bounded budgets while one victim identifier cannot lock the school out; password-manager paste, Unicode and length boundaries MUST follow the selected provider policy without truncation, logging or invented composition rules. A completed password recovery lifts the account-wide sign-in ceiling for unfamiliar addresses only when no other live account shares that ceiling's folded identifier: recovering one subaddressed sibling never lifts another account's ceiling (SEC-120), proved by `backend/src/common/session-custody/login-ceiling-lift.SEC-120.spec.ts`.
  - Acceptance `BP-IDENTITY-PASSWORD-AC-001`: success, unknown/disabled/credential-less subject, enumeration, stuffing/budget, replay, provider outage and recovery are independently exercised without BrightPath storing password material
  - Acceptance `BP-BLUEPRINT-0042-R01-AC-001`: Inspect application schema and writes for password, TOTP and backup-code material; reject parallel provider authentication even if fields are nullable or currently unused.
  - Acceptance `BP-BLUEPRINT-0102-R01-AC-001`: Disable one ceremony and invoke it directly: deny without falling back to SMS; enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims.
  - Acceptance `BP-BLUEPRINT-0104-R01-AC-001`: Unknown subject and rejected credential return identity-opaque outcomes; a native provider ceremony is not falsely listed as a generated NestJS HTTP operation.
  - Acceptance `BP-BLUEPRINT-0113-R02-AC-001`: Run distributed attacks and legitimate shared-NAT recovery concurrently across two instances; attacks hit durable bounded budgets while one victim identifier cannot lock out the school.
  - Acceptance `BP-BLUEPRINT-0143-R01-AC-001`: Authenticate/recover through provider and BFF mediation; inspect application writes so password/hash/reset-token material cannot enter public.users or diagnostics.
  - Acceptance `BP-BLUEPRINT-0144-R01-AC-001`: Retain a redacted column-presence/ACL/value-count inventory, then rehearse approved removal/quarantine with restore and generated-contract refresh; never copy secret values into receipts.
  - Acceptance `BP-BLUEPRINT-0145-R01-AC-001`: Test password-manager paste, Unicode and length boundaries against selected provider policy; truncation/logging or invented composition enforcement fails the ceremony.
- **FR-003** (BP-IDENTITY-RECOVERY-001): The platform MUST recover access through one approved identity-opaque ceremony. Responses for existing and non-existing accounts MUST be indistinguishable; stolen, expired, replayed or swapped artifacts, contact changes, factor loss, competing recoveries and provider outages MUST NOT expose or transfer another account; completion MUST reconcile session rotation, revocation and audit once, and a failed notification MUST NOT mean recovery failed or authorized itself.
  - Acceptance `BP-IDENTITY-RECOVERY-AC-001`: enumeration, stolen/expired/replayed artifact, contact change, factor loss, competing recovery and provider outage do not expose or transfer another account
  - Acceptance `BP-BLUEPRINT-0102-R05-AC-001`: Disable one ceremony and invoke it directly: deny without falling back to SMS; enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims.
  - Acceptance `BP-BLUEPRINT-0113-R01-AC-001`: Run distributed attacks and legitimate shared-NAT recovery concurrently across two instances; attacks hit durable bounded budgets while one victim identifier cannot lock out the school.
  - Acceptance `BP-BLUEPRINT-0116-R01-AC-001`: Exercise disabled, expired, swapped-subject, interrupted and outage attempts: retain deterministic generic refusal/unavailable state with no silent account transfer or retry loop.
  - Acceptance `BP-BLUEPRINT-0143-R02-AC-001`: Authenticate/recover through provider and BFF mediation; inspect application writes so password/hash/reset-token material cannot enter public.users or diagnostics.
  - Acceptance `BP-BLUEPRINT-0146-R01-AC-001`: Compare existing/nonexistent recovery responses, then swap browser/subject on completion: identity-opaque denial without account transfer; shared-NAT legitimate recovery remains available.
  - Acceptance `BP-BLUEPRINT-0147-R01-AC-001`: Lose completion response while another session refreshes: required rotation/revocation and audit reconcile once; failed notification does not mean recovery failed or authorized itself.
  - Acceptance `BP-BLUEPRINT-0454-R03-AC-001`: Conflict an identity link, unlink the current provider and simulate outage/compromise; controls stay unavailable until their exact recovery and revocation cases pass.
- **FR-004** (BP-IDENTITY-MFA-001): The platform MUST enrol, challenge, replace and remove approved MFA factors under the chosen identity authority only (provider-owned TOTP in release 1); BrightPath MUST NOT run a parallel TOTP seed or code verifier. Factor and recovery material MUST never enter logs, telemetry, queues, support views or URLs; replay, downgrade, factor loss, clock/device change, stolen enrolment artifacts, concurrent setup, lost responses and provider outage MUST revoke elevation predictably; a stronger factor being unavailable MUST NOT silently fall back to SMS/email; local biometric success MUST NOT substitute for server-required MFA.
  - Acceptance `BP-IDENTITY-MFA-AC-001`: factor-secret/recovery material never enters logs/client analytics; replay, downgrade, factor loss, clock/device change, provider outage and removal revoke elevation predictably; local biometric success never substitutes for server-required MFA
  - Acceptance `BP-BLUEPRINT-0101-R03-AC-001`: Swap browser OAuth state/PKCE/redirect or provider subject and deny session creation; presence of WebAuthn routes cannot admit an unapproved factor authority.
  - Acceptance `BP-BLUEPRINT-0102-R04-AC-001`: Disable one ceremony and invoke it directly: deny without falling back to SMS; enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims.
  - Acceptance `BP-BLUEPRINT-0144-R02-AC-001`: Retain a redacted column-presence/ACL/value-count inventory, then rehearse approved removal/quarantine with restore and generated-contract refresh; never copy secret values into receipts.
  - Acceptance `BP-BLUEPRINT-0148-R01-AC-001`: Attempt a BrightPath TOTP seed/code verifier under current Security §1.6: reject; a future alternative must explicitly supersede that rule through accepted design before activation.
  - Acceptance `BP-BLUEPRINT-0149-R01-AC-001`: Make stronger factor unavailable and request SMS/email fallback: deny elevation unless that exact recovery path is approved for purpose/principal/risk; no automatic weaker success.
  - Acceptance `BP-BLUEPRINT-0150-R01-AC-001`: Swap factor enrollment across browser/subject/tenant or reuse stale session: deny; authorized replacement rotates/revokes affected assurance under policy.
  - Acceptance `BP-BLUEPRINT-0151-R01-AC-001`: Seed factor/recovery canaries and inspect logs, telemetry, queue, support views and URL emissions; no raw material persists outside the chosen ceremony's explicitly authorized protected custody.
  - Acceptance `BP-BLUEPRINT-0152-R01-AC-001`: Exercise replay, clock/device change, stolen enrollment artifact, concurrent setup, lost response, factor loss, removal and provider outage before any factor support claim.
- **FR-005** (BP-APPLICATION-SUBMIT-001): The platform MUST submit one minimum-data application with stable identity and a correction path. Duplicate identity/contact, malicious files, interruption and a lost response MUST create one visible application without exposing an existing applicant's status; a saved prospective contact MUST NOT create a principal, guardian, payer or tenant membership; protected and proxy fields (religion, health, ethnicity, family finances, photographs) MUST be absent unless a competent owner establishes necessity, basis, timing and audience, and unknown fields MUST reject safely.
  - Acceptance `BP-APPLICATION-SUBMIT-AC-001`: duplicate identity/contact, malicious files, interruption and lost response create one visible application without exposing existing applicant status
  - Acceptance `BP-BLUEPRINT-0109-R01-AC-001`: Save a prospective contact and verify no principal, guardian, payer or tenant membership is created until its distinct authorized ceremony occurs.
  - Acceptance `BP-BLUEPRINT-0192-R03-AC-001`: Convert the same approved lead twice with lost response: one application lineage carries only authorized fields; no account/guardian/payer link, follow-up call or marketing consent is inferred.
  - Acceptance `BP-BLUEPRINT-0193-R01-AC-001`: Submit, request evidence, decide and respond under a defined state graph; an expired/withdrawn offer cannot be treated as an accepted application or enrolment.
  - Acceptance `BP-BLUEPRINT-0194-R01-AC-001`: Submit localized minimum fields for intended period with a quarantined/wrong-scope file: reject attachment without leaking another application; valid USABLE attachment may proceed.
  - Acceptance `BP-BLUEPRINT-0195-R01-AC-001`: Change capacity or policy after submission and present duplicate/shared-contact candidates: do not silently merge or decide from stale evidence; require current scoped review.
  - Acceptance `BP-BLUEPRINT-0200-R01-AC-001`: Inject audit/outbox failure at submission/decision/response/reservation boundaries: reversible state rolls back; external partial work remains explicit pending/indeterminate, never admitted.
  - Acceptance `BP-BLUEPRINT-0201-R01-AC-001`: Without field-specific necessity/basis/timing/audience approval, religion/health/ethnicity/family-finance/photograph inputs are absent from intake, reviewer packet and scoring; unknown fields reject safely.
  - Acceptance `BP-BLUEPRINT-0215-R01-AC-001`: Construct duplicate contacts, conflicted reviewer, revoked relation, capacity race, ambiguous payment and interrupted transfer/batch cases; each atomic row needs explicit applicability and evidence, not blanket N/A.
  - Acceptance `BP-BLUEPRINT-0470-R01-AC-001`: Move an application directly from submitted to enrolled using an opaque score; require the separate human decision, offer and capacity/acceptance transitions.
  - Acceptance `BP-BLUEPRINT-0545-R01-AC-001`: Reuse school admission endpoints for tertiary applications; inquiry, equivalency and waitlist requirements remain open until their own exact criteria are supplied.
- **FR-006** (BP-IDENTITY-LINK-001): The platform MUST add an approved provider identity to an existing principal only after fresh proof and conflict review. Proof loss/replay, an already-linked subject, account collision and session theft MUST fail without merging two people or widening scope; email equality MUST NOT link or merge identities; link conflict, unlink and outage MUST keep controls unavailable until their recovery and revocation cases pass.
  - Acceptance `BP-IDENTITY-LINK-AC-001`: proof loss/replay, already-linked subject, account collision and session theft fail without merging two people or widening scope
  - Acceptance `BP-BLUEPRINT-0048-R01-AC-001`: A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing; retry cannot duplicate people or silently transfer settled history.
  - Acceptance `BP-BLUEPRINT-0115-R02-AC-001`: Present a verified email equal to another principal's contact with a different provider subject: require explicit linking proof and conflict review, not merge.
  - Acceptance `BP-BLUEPRINT-0453-R02-AC-001`: Return identical emails under two distinct provider subjects; no implicit principal merge or school membership is created.
  - Acceptance `BP-BLUEPRINT-0454-R01-AC-001`: Conflict an identity link, unlink the current provider and simulate outage/compromise; controls stay unavailable until their exact recovery and revocation cases pass.
  - Acceptance `BP-BLUEPRINT-0454-FRESH009-AC-001`: Exercise the independently approved portal/PWA and native identity ceremonies. Browser-visible state contains no provider token and web exchange is NestJS-owned; the native ceremony remains owned by the sole native session authority with its approved provider contract. A client cannot switch ceremony/credential mode to borrow another surface authority.
- **FR-007** (BP-IDENTITY-UNLINK-001): The platform MUST remove one provider identity without stranding the account or erasing evidence. Last-factor, active-session, recovery and compromise cases MUST follow approved policy; a removed credential MUST NOT authenticate; another person's identity MUST NOT be detached.
  - Acceptance `BP-IDENTITY-UNLINK-AC-001`: last-factor, active-session, recovery and compromise cases follow approved policy; removed credentials cannot authenticate and another person's identity is not detached
  - Acceptance `BP-BLUEPRINT-0454-R02-AC-001`: Conflict an identity link, unlink the current provider and simulate outage/compromise; controls stay unavailable until their exact recovery and revocation cases pass.
- **FR-008** (BP-IDENTITY-REPAIR-001): The platform MUST support an evidence-reviewed split of a mistaken identity merge with per-record provenance, explicit relationship reassignment and session fencing. A retry MUST NOT duplicate people or silently transfer settled history.
  - Acceptance `BP-IDENTITY-REPAIR-AC-001`: A mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing; retry cannot duplicate people or silently transfer settled history.
- **FR-009** (BP-IDENTITY-OAUTH-001): The platform MUST authenticate through one named configured OAuth/OIDC provider and redirect set only when a profile enables it. State, PKCE, nonce, code, browser, origin and redirect destination MUST be bound and single-use; swapped or replayed values MUST deny before an opaque session is created and never mint a parallel application JWT; identical emails under distinct provider subjects MUST NOT merge principals or create membership.
  - Acceptance `BP-IDENTITY-OAUTH-AC-001`: state/PKCE/nonce, provider/account swap, link collision, cancellation, callback replay and outage cannot bind or log in the wrong principal
  - Acceptance `BP-BLUEPRINT-0101-R01-AC-001`: Swap browser OAuth state/PKCE/redirect or provider subject and deny session creation; presence of WebAuthn routes cannot admit an unapproved factor authority.
  - Acceptance `BP-BLUEPRINT-0102-R02-AC-001`: Disable one ceremony and invoke it directly: deny without falling back to SMS; enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims.
  - Acceptance `BP-BLUEPRINT-0114-R01-AC-001`: Replay or swap state/nonce/PKCE/code/browser/origin and redirect destination; deny before opaque session creation and never mint a parallel application JWT.
  - Acceptance `BP-BLUEPRINT-0453-R01-AC-001`: Return identical emails under two distinct provider subjects; no implicit principal merge or school membership is created.
  - Acceptance `BP-BLUEPRINT-0419-FRESH006-AC-001`: Run a valid surface-specific ceremony plus wrong issuer/audience/expired credential, state/nonce/PKCE/redirect swap and reused callback. Only the valid actor/subject can produce the intended session; matching contact text creates no identity link.
  - Acceptance `BP-BLUEPRINT-0453-FRESH009-AC-001`: Exercise the independently approved portal/PWA and native identity ceremonies. Browser-visible state contains no provider token and web exchange is NestJS-owned; the native ceremony remains owned by the sole native session authority with its approved provider contract. A client cannot switch ceremony/credential mode to borrow another surface authority.
- **FR-010** (BP-IDENTITY-PASSKEY-001): The platform MUST register and authenticate a passkey only through the provider or BrightPath ceremony selected by an accepted security decision, and only when a profile enables it. Origin/relying-party, challenge, user-verification, counter/clone, discoverable-credential, device-loss, replay and recovery cases MUST NOT bypass current account authority; BrightPath MUST NOT introduce a parallel factor verifier absent an accepted design that supersedes SECURITY_SPEC section 1.6.
  - Acceptance `BP-IDENTITY-PASSKEY-AC-001`: origin/RP, challenge, user-verification, counter/clone, discoverable credential, device loss, replay and recovery cases cannot bypass current account authority
  - Acceptance `BP-BLUEPRINT-0101-R02-AC-001`: Swap browser OAuth state/PKCE/redirect or provider subject and deny session creation; presence of WebAuthn routes cannot admit an unapproved factor authority.
  - Acceptance `BP-BLUEPRINT-0102-R03-AC-001`: Disable one ceremony and invoke it directly: deny without falling back to SMS; enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims.
  - Acceptance `BP-BLUEPRINT-0148-R02-AC-001`: Attempt a BrightPath TOTP seed/code verifier under current Security §1.6: reject; a future alternative must explicitly supersede that rule through accepted design before activation.
- **FR-011** (ADR-005, INV-SEC-015): Portal login, refresh, recovery, reauthentication, MFA elevation and logout MUST be mediated by NestJS under the BFF session boundary: the browser receives no provider access or refresh token, only the opaque `__Host-bp_session` cookie; every cookie-authenticated unsafe request MUST pass exact Origin, Fetch Metadata and session-bound CSRF checks; a request carrying both the cookie and a Bearer token MUST be rejected.
- **FR-012** (SECURITY_SPEC 1.6, INV-SEC-020, INV-SEC-014): Primary-authentication failures MUST remain identity-opaque, pre-authentication ceremonies MUST be opaque, isolated and abuse-bounded with durable budgets across instances, and BrightPath MUST NOT keep password, TOTP seed or backup-code verifier material (legacy columns are removed or quarantined without exposing values).
- **FR-013** (BP-IDENTITY-RECOVERY-001, AUTH-CEREMONY-LIFETIMES, OWNER-IDENTITY-001): Release-1 ceremony values are the approved profile values only: recovery link 1800 s, setup link 259200 s (equal to the 72 h invitation expiry), 3 issuances per account and purpose per 3600 s, 3 claim attempts, 3 verifications per 900 s; they are configuration, calibrated only on staging measurements, never code defaults. Live recovery and setup links are bounded by that issue limit, not one-live-row uniqueness; a second issuance below the limit preserves both links, and adding at the live bound retires only the oldest. Database uniqueness MUST agree with this rule (INV-DATA-034). The per-source and platform-wide counts of the native ceremonies (`AUTH_CEREMONY_SOURCE_LIMIT`, `AUTH_CEREMONY_GLOBAL_LIMIT`) MUST also carry count-specific maxima, provisional until an owner approves them: 10000 and 100000 per window; a larger value refuses the configuration by variable name and is never clamped (SEC-105), proved by `backend/src/auth-ceremonies/ceremony-source-global-ceilings.SEC-105.spec.ts`. *Verified by:* `backend/src/auth/web-ceremonies/ceremony-db-bounds.repo-contract.test.ts` (whole-chain issuance, oldest retirement, spent budget and stale-index mutation).
- **FR-014** (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): Every authorization decision after authentication MUST use one immutable per-request snapshot of live user, tenant, leaf school, role, subscription, MFA and revocation state; nothing about authority is taken from a client claim, cached role or token label.
- **FR-015** (INV-CONC-002, INV-CONC-008, INV-CONC-023, INV-CONC-022): One-use credential success MUST replay only its exact operation; ceremony claims MUST use compare-and-swap; security enrolment acknowledgement MUST survive ambiguity; every mutating operation MUST declare `ZERO_OR_ONE` effect cardinality bound to the operation, actor/scope, `intent_id` and effect digest.
- **FR-016** (BP-RELEASE-AC-001): A ceremony that the release profile does not enable (OAuth, passkey, link, unlink, application submit, repair) MUST have no reachable success path: routes, navigation and jobs absent or denied at the server, and a client MUST NOT switch ceremony or credential mode to borrow another surface's authority.
- **FR-017** (BP-RELEASE-AC-001, O-05-2, INV-AUTHZ-351): Support access is absent from release 1: a request presenting an impersonation token, or a browser session holding a live support elevation, MUST be refused before any effective identity is derived, whatever wrote the session row; the impersonation and support-elevation controllers stay unregistered.
- **FR-018** (BP-IDENTITY-PASSWORD-001): The browser MUST NOT author a login-attempt outcome: outcomes are facts the server observes in its own ceremonies, so the portal MUST refuse to write one as not available and send no request. *Verified by:* `apps/portal/src/tests/bindings-1/`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-APPLICATION-SUBMIT-001`, `BP-IDENTITY-LINK-001`, `BP-IDENTITY-MFA-001`, `BP-IDENTITY-OAUTH-001`, `BP-IDENTITY-PASSKEY-001`, `BP-IDENTITY-PASSWORD-001`, `BP-IDENTITY-RECOVERY-001`, `BP-IDENTITY-UNLINK-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 007..013 | 005..006 |
| `BP-BLUEPRINT-0100-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-IDENTITY-REPAIR-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (draft) lists `BP-IDENTITY-PASSWORD-001` and `BP-IDENTITY-RECOVERY-001` in list A (rows 5 and 6); `BP-IDENTITY-MFA-001` is list B but LB-05 and LB-06-F08 enable it (with `BP-SESSION-ELEVATE-001`) for the platform-operator and school-administrator principals, TOTP only; `BP-APPLICATION-SUBMIT-001` is list B and disabled; OAuth, passkey, link and unlink are list C (disabled); `BP-IDENTITY-REPAIR-001` and `BP-BLUEPRINT-0100-001` are full-scope rows with no reachable success path.
- Release-1 decisions (OWNER-IDENTITY-001, decided by the delegated session, ratified only by PROFILE-R1/R2): all ceremonies are BFF-mediated and single-use; self-service sign-up, OAuth, passkeys, magic links, OTP sign-in, identity link/unlink, account-status and contact transitions, age transition and multi-tenant switching are off; MFA population is defined by live grants that issue or revoke authority or change tenant lifecycle, never by role label; other staff are password-only with compensating controls (12-character minimum, provider leaked-password rejection, per-account budgets, revoke-all, idle expiry).
- Live state: the auth module still contains a BrightPath passkey verifier (`passkey-*.helper.ts`, `PasskeyService`) and an `mfa-policy.guard.ts` that reads a BrightPath-owned verified-factor store, both contrary to SECURITY_SPEC 1.6 (provider-owned factors only; LB-06-F08 retires the factor store); `/auth/session/login`, `/auth/verification/*`, `/auth/identity/*` and `/auth/signup-intents/*` exist; ADR-005 BFF implementation is an open release blocker and the portal still persists a Supabase session in browser storage (documented transitional non-conformance). The 67 existing auth spec files were listed; they cover legacy behaviour and, at most, fragments of the 57 acceptance rows, and none is reused as an anchor.
- There is no school-admissions application entity in the live repository; `BP-APPLICATION-SUBMIT-001` has no existing module: `signup-intents` is the pre-tenant owner-onboarding resume flow (a visitor starting a school's own onboarding, off in release 1 with self-service sign-up), not an applicant's admission intake, so its specs prove none of the eleven submission criteria. The criteria are anchored in two new spec files in the declared auth directory (`application-submission.service.spec.ts` at D3, `application-submission.controller.spec.ts` at D4, both under `new_paths`) for a new PRE_PRINCIPAL intake service that reuses the signup-intents pattern of token-only lookup, public throttling and generic bodies without extending it, and the admission chain after submission belongs to feature 04. Application evidence files need the file-custody family (OWNER-FILE-001 keeps uploads off in V1).
- Native ceremonies (Flutter screens `login_screen`, `login_recovery`, `mfa_required_screen`, `password_change_required_screen`, `identity_unavailable_screen`) are declared in the D4 footprint but the native release profile stays disabled until approved; no D4 anchor is a Dart test in this release: the native-specific clause of `BP-IDENTITY-MFA-AC-001` (a local biometric success never substitutes for server-required MFA) is asserted server-side by the D3 and D4 anchors and is to be shown on the device by the Dart test `apps/flutter/test/features/auth/mfa_required_screen_test.dart` once a native profile exists (future evidence, not an anchor), while the browser-observable D4 journeys of the enabled portal rows (password sign-in, recovery, TOTP step-up) are anchored in three new Playwright files under `apps/portal/e2e/` and the data-inspection criteria in `backend/src/auth/auth.integration.spec.ts` (all new files listed in `new_paths`; the portal auth pages are outside the declared D4 footprint, which names only the Flutter screens, so this is recorded as a footprint question); the native session authority and secure storage are owned by BPA-NATIVE-SESSION-CUSTODY and BPA-WEB-NATIVE-CREDENTIALS.
- Capability and operation names are working labels; `catalogue_operation_id` values come from the ADR-007 catalogue (LB-09); pre-authentication ceremonies are a PRE_PRINCIPAL class inside the publication baseline (J-C11).

---

## Edge Cases

- Sign-in for an unknown, disabled or credential-less subject: identical status, body and timing class to a wrong password; no enumeration through recovery, setup, invitation or lookup responses.
- Shared school NAT: legitimate staff sign in and recover while an attacker is throttled per identifier and per source by durable budgets across instances; one victim identifier cannot lock out the school.
- Recovery link replayed, swapped to another browser or subject, expired, or redeemed after a competing recovery: generic refusal, no retry loop, no account transfer; the winner gets one coherent session rotation and all other sessions end.
- Recovery completion response lost while another session refreshes: rotation, revocation and audit reconcile once; a failed notification email does not change the recovery outcome.
- Password manager paste, long passphrases, Unicode and surrogate pairs: accepted per provider policy; no truncation, normalization surprise, logging or invented composition rule.
- Administrator loses their authenticator: the second enrolled factor recovers; otherwise the operator-assisted out-of-band reset (LB-06-F08) revokes all sessions and forces re-enrolment; password recovery never resets or bypasses the second factor; no SMS/email fallback succeeds.
- TOTP enrolment replayed, enrolled from another browser/subject/tenant, or on a stale session: denied; authorized replacement rotates or revokes affected assurance; the BFF re-derives assurance on every refresh and ends sessions when a factor is removed.
- Local device biometric succeeds but server-required MFA is not satisfied: denied; biometrics are never server MFA.
- OAuth/passkey route invoked directly while disabled: denied with no fallback to another ceremony; present routes never admit an unapproved factor authority.
- Two provider subjects return the same verified email: no merge, no membership, explicit linking proof and conflict review required (list C, disabled in release 1).
- Unlinking the last factor or the current provider during an outage or compromise: controls stay unavailable until their recovery and revocation cases pass.
- Mistaken identity merge: evidence-reviewed split with provenance, relationship reassignment and session fencing; retry does not duplicate people or transfer settled history.
- A token role label (`admin`, `teacher`) or a parent requirement id is presented without a live capability: no business access.
- Application submitted twice (lost response), with a quarantined or wrong-scope file, or with a protected field: one application, no leak, unknown or protected fields rejected safely.
- Cookie plus Bearer on one request, missing/null Origin or invalid Fetch Metadata on an unsafe request, or a stale CSRF value: denied before any effect (ADR-005 AUTH-WEB-AC-004).

---

## Success Criteria

- **SC-001**: Every Gherkin scenario in this file has an executable anchor for each of PRODUCT-D1..D5-BPA-AUTH-CEREMONIES (57 rows x 5 tasks = 285 rows).
- **SC-002**: After login, refresh, recovery, MFA, reload and logout, browser storage, application state, logs, telemetry and service-worker caches contain no provider access or refresh token (seeded token-shaped canary stays unreadable; ADR-005 AUTH-WEB-AC-001).
- **SC-003**: The sign-in and recovery responses for existing and non-existing accounts are byte-and-class identical in a comparison test, including under shared-NAT load.
- **SC-004**: Seeded factor and recovery canaries never appear in logs, telemetry, queues, support views or URLs; no BrightPath table holds password, TOTP seed or backup-code material (schema inspection test).
- **SC-005**: Every disabled ceremony route (OAuth, passkey, link, unlink, application submit, repair) answers denied in the deployed artifact with no fallback to another ceremony.
- **SC-006**: An MFA-population principal cannot perform an authority-changing operation without an aal2 session and a fresh step-up bound to the purpose; removing or replacing a factor ends all that principal's sessions.
- **SC-007**: A valid provider subject with no live capability and a token role label receives no business access in every protected-operation inventory test.
- **SC-008**: Second tenant and sibling-leaf actors cannot read or alter another tenant's invitations, sessions, applications or identities (two tenants, two sibling leaves in test).

---

## Data Ownership & Isolation

Scope discriminant: ceremonies before a principal exists are a **PRE_PRINCIPAL** control-plane class (closed catalogue, server-derived scope, abuse-bounded, J-C11); after authentication every operation is **SCHOOL**, **TENANT** (named tenant-level capability) or **PLATFORM** scope with an exact discriminant, never a caller-selected scope (ADR-006 SCHOOL-SCOPE-AC-008).

| Rule | Requirement |
|------|-------------|
| Read scope | A principal reads only their own sessions, factors and linked identities; a school administrator reads staff accounts and invitations within their school leaf; the platform operator reads tenant lifecycle and audit facts without school content. Application data is staff-readable only to assigned reviewers in the leaf. |
| Write scope | Password sign-in, recovery, MFA enrol/challenge/replace/remove, step-up, session revoke, application submit, link, unlink, repair and each OAuth/passkey step are separate operations; none implies another; a role label or rank grants none (INV-AUTHZ-001, gate [37]). |
| Delegation ceiling | An administrator cannot issue or revoke authority above their own grants (OWNER-GRANT-001 ceiling); invitation and grant issuance require aal2 and a fresh step-up bound to purpose for the MFA population. |
| Separation of duties | The operator-assisted MFA reset is performed by the owner after out-of-band verification and notifies the principal and a second administrator; no actor can approve their own authority change. |
| Binding | The BFF binds the opaque session handle to one principal, tenant and CSRF value; the native Bearer token path is separate and never accepted together with the cookie. |
| Cross-scope access | Wrong tenant, wrong leaf, unknown id and unauthorized resource answer an identical denied body (INV-AUTHZ-025). |
| Implementation | One authentication boundary derives one canonical principal from the BFF session or native Bearer token and revalidates live state per request (ADR-005 decision 7, INV-AUTHZ-022); equivalent routes share relationship authority (INV-AUTHZ-007). |

---

## Key Entities

- **ProviderSubject / ProviderIdentity**: the identity provider's stable subject (Supabase Auth) - authentication evidence only.
- **Principal**: the live BrightPath actor bound to one provider subject through an enabled ceremony; separate from any grant.
- **WebSession (BFF)**: keyed-hash handle, encrypted provider refresh material, assurance level, idle/absolute expiry, CSRF binding, revocation state.
- **Ceremony / CeremonyToken**: single-use, time-bounded, origin-bound artifact (recovery, setup, invitation, MFA challenge) claimed by compare-and-swap.
- **MfaFactor (provider-owned TOTP)**: enrolment, challenge and removal state mirrored as assurance only; no BrightPath secret.
- **StepUpProof**: purpose-bound 15-minute fresh ceremony (password plus fresh TOTP).
- **IdentityLink / UnlinkEvent / RepairCase**: explicit, evidence-reviewed identity operations (disabled in release 1).
- **Application / ProspectiveContact**: minimum-data intake record (feature 04 owns the chain after submission); a contact is never an account.
- **AbuseBudget**: durable per-account, per-purpose and per-source counters across instances.
- **Audit fact**: required, redacted, atomic with each protected transition.

---

## API Requirements

Proposed and existing operations (`catalogue_operation_id` assigned by LB-09; ADR-005 BFF implementation is an open release blocker). All mutations require `Idempotency-Key` plus a stable `intent_id`, declare `ZERO_OR_ONE` cardinality and write a required audit fact atomically; browser requests are cookie-authenticated with Origin, Fetch Metadata and CSRF checks. Items marked (disabled) have no reachable success path under FIRST_SCHOOL_PORTAL_V1.

| Method | Path | Requirement | DTO / response | Notable errors |
|--------|------|-------------|----------------|----------------|
| `POST` | `/auth/session/login` (exists; BFF form is the target) | BP-IDENTITY-PASSWORD-001 | `LoginDto` -> session cookie + `{principal, assurance}`; no token in body | 401 identity-opaque, 429 budget (generic), 503 provider unavailable |
| `POST` | `/auth/recovery/request` | BP-IDENTITY-RECOVERY-001 | `RequestRecoveryDto` (email) -> identical 202 | 429 generic |
| `POST` | `/auth/recovery/complete` | BP-IDENTITY-RECOVERY-001 | `CompleteRecoveryDto` (token, new password) | 400 generic refusal; 409 competing recovery |
| `POST` | `/auth/setup/complete` | BP-IDENTITY-RECOVERY-001 | `CompleteSetupDto` (initial password link) | 400 generic refusal |
| `POST` | `/auth/verification/generate`, `/auth/verification/resend`, `/auth/verification/verify` (exist) | BP-IDENTITY-RECOVERY-001 | verification DTOs, budgets per account and purpose | 429 generic |
| `POST` | `/auth/mfa/enroll`, `/auth/mfa/challenge`, `/auth/mfa/replace`, `/auth/mfa/remove` | BP-IDENTITY-MFA-001 | provider-mediated; response never carries secrets after enrolment display | 403 `STEP_UP_REQUIRED`, 409 concurrent setup, 422 no weaker fallback |
| `POST` | `/auth/session/elevate` | (BP-SESSION-ELEVATE-001, owned elsewhere) | fresh password + TOTP, purpose-bound 15 min | 403 stale proof |
| `POST` | `/auth/oauth/start`, `/auth/oauth/callback` (disabled) | BP-IDENTITY-OAUTH-001 | state/PKCE/nonce bound | 403 swap/replay before session |
| `POST` | `/auth/passkeys/registration/{options,verify}` and `/auth/passkeys/authentication/{options,verify}` (exist; disabled) | BP-IDENTITY-PASSKEY-001 | existing passkey DTOs | 403 disabled ceremony |
| `POST` | `/auth/identities/link`, `/auth/identities/unlink` (disabled) | BP-IDENTITY-LINK-001 / UNLINK-001 | `LinkIdentityDto` with fresh proof | 409 collision, 403 last factor |
| `POST` | `/auth/identities/{id}/split` (disabled) | BP-IDENTITY-REPAIR-001 | `SplitIdentityDto` (evidence, reassignment plan) | 409 retry-safe |
| `POST` | `/applications` (disabled) | BP-APPLICATION-SUBMIT-001 | `SubmitApplicationDto` (minimum fields; whitelisted) | 202 generic duplicates; 422 protected field |
| `POST` | `/auth/session/logout`, `/auth/session/revoke` | (BP-SESSION-REVOKE-001, owned elsewhere) | current session or all sessions of one named principal | 403 scope |

**Current-state delta (independent audit, read from the live repo 2026-10-09).** (1) `POST /internal/auth-hooks/login-attempt` (`AuthHookController`, `AuthHookSecretGuard`, `@Public`, excluded from OpenAPI) receives the provider's password-verification result and on every failure calls `SecurityService.checkAndLockAccount(user_id, ip)`, which (`security-lockout.service.ts`) counts failed attempts per user regardless of source, sets `profiles.status = 'locked'` once the tenant threshold is reached, terminates all of that user's sessions and logs the user id and IP in clear text; both calls swallow their own errors. A per-account hard lockout driven by failures that anyone can cause by naming a victim is exactly the victim-lockout lever SECURITY_SPEC 1.2 and BPB-API-PROVIDER-OBSERVABILITY FR-007 forbid, and swallowing budget-store errors is a fail-open outcome. On the target contract a failed attempt MUST only consume the per-account, per-source and per-purpose budgets (slowing further attempts with a generic `429`), MUST NOT disable the account or end its other sessions, MUST NOT lock the shared source of a school NAT out after a single victim is targeted, and a budget-store failure MUST produce the declared degraded outcome (conservative generic throttling of the anonymous route), never "no limit"; any administrative account lock is a separate, audited, capability-gated operation. (2) `POST /auth/impersonation/start`, `/auth/impersonation/:sessionId/end`, `/auth/impersonation/:sessionId/log-action` and `GET /auth/impersonation/logs|stats` (`AuthImpersonationController`) exist in this feature's auth module. RBAC.md states `platform_admin` never impersonates a user and a support tenant-data operation needs its own capability, purpose, target scope, time bound, approval and audit. These routes are not a ceremony of this feature: they MUST be absent from or denied by the release-admission layer in FIRST_SCHOOL_PORTAL_V1 (see Out of Scope and the OPEN item under Dependencies).

Authorization predicate: pre-principal operations are PRE_PRINCIPAL class with durable abuse budgets and identity-opaque bodies; all others require authenticated principal, exact capability, tenant and leaf scope, and for authority-changing operations aal2 plus a fresh purpose-bound step-up. Rate limits: durable, multi-instance budgets per account/purpose/source, calibrated for a school behind one NAT (LB-34). DTOs use class-validator with whitelist and forbidNonWhitelisted; OpenAPI and generated clients are regenerated through the pinned scripts; the native provider ceremony is not listed as a generated NestJS HTTP operation.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7, BFF cookie session) is the surface of the draft profile. Native Material 3 screens exist in the D4 footprint (`login_screen`, `login_recovery`, `mfa_required_screen`, `mfa_enrollment_details`, `password_change_required_screen`, `identity_unavailable_screen`) and become evidence only under a native profile.

| Screen | States that MUST exist |
|--------|------------------------|
| Sign in | idle; submitting (single-flight); generic failure ("We couldn't sign you in. Check your details or reset your password."); throttled (generic); provider unavailable; password-manager friendly fields with paste allowed |
| Recover / set password | request (identical confirmation whether or not the account exists); link landing (single use, expired/used generic refusal); new-password with policy hint; success then forced re-login |
| MFA enrol / challenge | two factors required for the MFA population; QR/secret shown once; clear lost-device path (second factor, then operator-assisted reset); no SMS/email option; challenge errors announced |
| Forced password change / identity unavailable | explicit reason and next step; offline = online-only notice (nothing saved locally) |
| Account security (disabled ceremonies) | link/unlink/passkey/OAuth controls absent, not disabled-looking |
| Application form (disabled) | minimum fields only; attachment states (uploading, quarantined, usable); generic duplicate acknowledgement |

Accessibility: WCAG 2.2 AA including accessible authentication (no cognitive-test-only steps, paste allowed, no CAPTCHA that blocks assistive technology), labels and errors associated with inputs, live-region announcements, keyboard-complete flows, 48 dp native targets. A control that does not execute an enabled ceremony MUST NOT render (INV-TRUTH-003).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only, RLS on every new table, `tenant_id` (and leaf `organization_id` where school-scoped) on tenant data; pre-principal ceremony and session tables are a closed control-plane class with no client grant. ADR-005 durable session schema (`20260906020000_durable_bff_sessions.sql`) is the base.

| Table (proposed or existing) | Key columns and constraints |
|------------------------------|-----------------------------|
| `bff_sessions` (exists in migration; the column contract is owned by feature 42, BPA-WEB-NATIVE-CREDENTIALS) | keyed hash of handle (never plaintext), encrypted provider refresh material with key version, principal, tenant, assurance level, idle/absolute expiry, CSRF binding, revoked_at; rotation by compare-and-swap |
| `auth_ceremonies` | purpose (recovery, setup, invitation, mfa), mailbox/subject binding, origin binding, expiry, single-use claim state, attempt count; claim by CAS |
| `auth_abuse_budgets` | key (account + purpose or source), window, count; atomic increment across instances |
| `identity_links` / `identity_repair_cases` | provider subject, principal, link state, evidence refs, provenance (disabled in release 1) |
| `applications_intake` | minimum fields, file references, `intent_id`, stable identity token; unique `(tenant_id, intent_id)` (feature 04 extends) |

Legacy BrightPath-owned credential columns and tables are removed or quarantined without exposing values: password, hash, reset-token, TOTP seed, backup-code and factor-store columns (BP-BLUEPRINT-0143, 0144) after a redacted column-presence, ACL and value-count inventory and a rehearsed restore with generated-contract refresh; `public.users` carries no credential material. Never hand-edit generated Prisma/Supabase types.

---

## Security, Privacy & Offline

**Threats:** credential stuffing and enumeration, recovery/setup link theft and replay, cross-browser/subject swaps, OAuth/PKCE/nonce and passkey challenge replay, session fixation and handle theft, CSRF and cookie-plus-Bearer confusion, provider outage fallbacks to weaker factors, MFA downgrade and fatigue, parallel BrightPath credential stores, identity merge by email equality, lead/contact promoted to identity, protected-field leakage in applications, malicious attachments, secrets in logs and URLs.

**PII classes:** email and contact data, provider subject ids, session and assurance state, factor enrolment state (no secrets), applicant data (often a minor), IP and user agent only transformed per the approved privacy model. Secret-bearing data class under ADR-005: encrypted provider refresh material (versioned server key in Vercel's secret store, rotation rehearsed).

**Audit events (atomic, redacted):** sign-in success/failure category, recovery requested/completed, setup completed, MFA enrolled/challenged/replaced/removed, step-up granted/denied, session created/rotated/revoked, ceremony refused by reason, link/unlink/repair, application submitted. Identity-opaque in every external response; durable and owned alerts for security telemetry (BP-OPS-SIGNAL-001 cross-reference). A missing required audit write blocks a reversible transition.

**Offline:** none. All ceremonies are online, server-authoritative and revalidated at commit; the portal is online-only with no service worker in the draft profile (LB-18, OWNER-UX-001-Q1); queued intent obtains current session/CSRF state and remains subject to idempotency and authorization checks; the native app keeps credentials in one platform-backed secure adapter (BPA-NATIVE-SESSION-CUSTODY) and never queues a ceremony.

---

## Non-Functional Requirements

Budgets are planning values; thresholds are versioned profile evidence measured on a current, obtainable low-end Android phone and a constrained mobile network (CLAUDE.md rule 7).

| Area | Requirement |
|------|-------------|
| Latency (server, p95) | Password sign-in through the BFF <= 800 ms excluding provider latency; recovery request <= 300 ms; ceremony claim <= 500 ms; session authentication per request <= 50 ms from the durable store. |
| Portal / phone | Sign-in, recovery and MFA screens are a small eager route (no heavy dependencies), usable on 2-3 GB RAM Android over a Slow-4G-or-worse profile; no third-party scripts on auth screens. |
| Scale | Up to 150 staff accounts and 1,500 enrolments in the first profile; recovery issuance 3 per account/purpose/hour caps mail volume (72 per day per mailbox); email provider plan sized for 70% alert (OWNER-PROVIDER-001). |
| Concurrency | Session creation, refresh, rotation and revocation use database compare-and-swap; two Vercel instances can create and consume the same valid session; budgets increment atomically (ADR-005 AUTH-WEB-AC-007). |
| Availability / RPO / RTO | Auth availability depends on the BFF, PostgreSQL and Supabase Auth; degraded behaviour is explicit ("sign-in unavailable") and never pretends a cached session is current; rollback disables BFF session creation and revokes rows. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent. |
| Localisation | English-only UI in the draft profile; no locale-specific password rules; messages are catalogue keys; right-to-left and script readiness verified at locale admission (feature 08). |
| Accessibility | WCAG 2.2 AA including accessible authentication; native 48 dp targets under a native profile. |
| Retention | Session rows follow idle/absolute expiry plus a counsel-set audit period; ceremony tokens are deleted after expiry; security telemetry retention follows the data-class schedule, not a universal two-year number (BP-CAND-0157). |

---

## Observability & Operations

- **Logs:** structured, redacted; operation id, intent id, ceremony purpose, outcome category; no email, phone, IP, user agent, credential, factor or token in clear (hashed/pseudonymous identifiers only).
- **Metrics:** sign-in success/failure categories, throttled attempts, recovery issued/completed/expired, MFA enrol/challenge failures, session rotations, revocation lag, refresh failures, suspected replay, CSRF denials, provider outage rate, ceremony claim conflicts.
- **Traces:** spans for provider exchange, session CAS, budget increment and assurance derivation.
- **Alerts / SLO impact:** page on provider outage affecting sign-in, spikes in replay/CSRF denials, MFA removal storms, refresh failure rate and audit-write failure; the scripted login canary and readiness probes (OPS-ALERTING-001) cover the end-to-end journey; final thresholds are measured values. Recommended starting thresholds until measured (OPEN item below; each proven by a synthetic-fault staging test that must fire it): login canary failing 2 consecutive runs; any audit-write failure on a credential transition (page immediately); more than 2 MFA factor removals within 1 h in one tenant; CSRF or replay denials above 20 in 5 min; refresh failure rate above 5% of refreshes over 15 min; recovery issuance hitting the per-account cap for more than 5 distinct accounts within 15 min (mail-bombing signal).
- **Audit events:** as listed under Security; searchable by authorized audit search (BP-AUDIT-SEARCH-001).
- **Runbook entries:** revoke one/all sessions, disable portal cookie auth and force re-login without affecting native Bearer validation, operator-assisted MFA reset, key rotation of the session encryption key, provider outage, mail-bombing of the recovery route (block source at the platform firewall), suspected credential-store exposure.
- **Support tooling:** operator revoke-all for one named principal (BP-SESSION-REVOKE-001 scope); no session list in release 1 (LB-06-F11); support staff never see tokens, factors or reset links.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Reconciliation / recovery |
|---------|-----------|------------------------|---------------------------|
| Identity provider outage | provider health / exchange errors | "Sign-in is unavailable"; no weaker fallback | retry later; existing valid sessions follow refresh policy; canary alerts |
| Network loss during sign-in or recovery | client timeout | "not confirmed", nothing queued | retry with same `intent_id`; single-use tokens claimed once |
| Lost response after recovery completion | retry with same key | original outcome shown | rotation, revocation and audit reconcile once |
| Concurrent refresh / rotation | CAS on session row | one deterministic winner | loser re-authenticates; no resurrection of terminal sessions |
| Competing recoveries or replayed link | CAS claim | generic refusal | first claim wins; others end |
| Factor lost | user report | second factor recovers; else operator reset | out-of-band verification, revoke all sessions, force re-enrolment, notify principal and second administrator |
| Factor removed or replaced | assurance re-derivation | all that principal's sessions end | re-sign-in with new factor |
| Email provider outage | send status | "if an account exists you will get an email" (unchanged) | durable outbox retry; recovery not marked failed by notification failure |
| Abuse burst on anonymous routes | durable budgets | generic throttling | firewall block of source; legitimate users unaffected |
| Capability revoked mid-session | per-request live authority snapshot | denied on next call | session may continue for other operations; no cached authority |
| Session-encryption key rotation | key version | none | overlap read-old / write-new, rehearsed; revoke on compromise |
| Audit write fails | atomic transaction | transition fails closed | retry; no unaudited credential change |
| Credential-store exposure suspected | alert / report | forced re-login | revoke all, rotate keys, incident procedure (LB-08-RIGHTS-INCIDENT) |

---

## Rollout, Migration & Feature Flags

- **Gating:** `BP-IDENTITY-PASSWORD-001`, `BP-IDENTITY-RECOVERY-001` (list A) and `BP-IDENTITY-MFA-001` (enabled by LB-05/LB-06-F08) ship only with `BFF_WEB_SESSION_ENABLED=true`, `BFF_CEREMONIES_ENABLED=true` and a verified Resend sender, otherwise they stay false (AUTH-CEREMONY-LIFETIMES). OAuth, passkey, link, unlink, repair and application submit stay absent or denied at the server; profile membership is the kill switch and rollback disables new BFF session creation.
- **Migration order (expand / contract):** (1) add the durable BFF session and ceremony schema and backend endpoints; (2) prove refresh/revocation races on two instances against real PostgreSQL; (3) add same-origin Vercel routing (API rewrite ahead of the SPA fallback); (4) switch a non-production portal to BFF sessions; (5) exercise recovery/setup/MFA/offline flows; (6) remove browser Bearer/session persistence and direct Supabase auth calls; (7) retire every pre-existing password credential inside the Supabase quarantine so the first school's users exist only as invited accounts, disable the browser-QA admin whose password is in git history, cancel pending invitations, and retire the BrightPath-owned factor store (OWNER-IDENTITY-001, BP-BLUEPRINT-0144). Dual-stack means the backend authenticates Flutter Bearer tokens and portal BFF sessions; one browser request never uses both.
- **Import from existing systems:** none; no user is imported with a credential.
- **Flags / kill switches:** `BFF_WEB_SESSION_ENABLED`, `BFF_CEREMONIES_ENABLED`, per-ceremony enablement in the manifest; revoke-all and cookie-auth disable without touching native Bearer validation.
- **Rollback:** disable new BFF session creation, revoke BFF rows and cookies, promote the last known-good artifact; if no safe BFF exists the portal shows explicit auth-unavailable/maintenance; the browser `localStorage` session path is never a production fallback.

---

## Dependencies, Risks & Open Questions

| Item | Type | Mitigation / owner |
|------|------|--------------------|
| ADR-005 BFF implementation is an open release blocker; portal still persists a Supabase session in browser storage | release blocker | complete the dual-stack migration; no release evidence may describe the current state as encrypted or complete |
| BrightPath-owned passkey verifier and `mfa-policy.guard.ts` factor store contradict SECURITY_SPEC 1.6 | risk | retire per LB-06-F08 / BP-BLUEPRINT-0144; guard must read provider assurance; fallback is tenant-wide `require_mfa`, never MFA-off |
| Staging cannot prove principal-scoped MFA by 2026-11-28 | schedule risk | fall back to tenant-wide `require_mfa` for all staff or move the date (OWNER-IDENTITY-001) |
| Resend sender not yet verified; free-tier daily cap unsafe for production | dependency | paid plan from the first production invitation; SPF/DKIM/DMARC; send alert (OWNER-PROVIDER-001) |
| Pre-existing credentials and the QA admin password in git history | risk | retire inside the quarantine; treat the password as public (OWNER-IDENTITY-001) |
| Administrators without an authenticator-capable device | owner fact | written risk acceptance via OWNER-DOC-001 receipt, never a silent fallback |
| Operator-assisted MFA reset is the weakest link | risk | out-of-band verification, notify second administrator, record in evidence folder; build a catalogued reset if needed more than once |
| Footprint: live specs target tenant signup intents, not a school application entity | scope risk | anchors within declared files; feature 04 owns the chain |
| Native ceremonies need the native session authority and secure-storage ADR | dependency | BPA-NATIVE-SESSION-CUSTODY; native profile stays disabled |
| Should OAuth/passkey ever be enabled, which provider and which accepted design supersede SECURITY_SPEC 1.6? | open question | owner: security decision with OWNER-IDENTITY-001 revision; default: never in release 1 |
| Should the MFA population widen to finance approvers or all staff? | open question | owner: re-decide after incident or counsel input (OWNER-IDENTITY-001) |
| Existing `/auth/impersonation/*` routes: which feature owns a support/emergency tenant-data operation, and are they reachable in release 1? | open question | owner: accountable owner with security review (RBAC.md "platform_admin is never God mode"; LB-06-F09); recommended default: denied by the release-admission layer in FIRST_SCHOOL_PORTAL_V1 with a negative test, and re-specified as a break-glass operation (own capability, purpose, time bound, second approver, user notification, audit) before any profile enables it |
| Replace failure-driven account lockout in `AuthHookController` with budget-only throttling | open question | owner: engineering lead with security review, before PROFILE-R2; recommended default as stated in the API current-state delta (budget-only, no account disable, degraded-not-open on store failure) |
| Write boundary: no task in `PRODUCT_DEVELOPMENT_TASKS.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, so new tables (`auth_ceremonies`, `auth_abuse_budgets`, credential-column quarantine) cannot be delivered inside the current D3-D5 ceilings | open question | owner: engineering lead (graph lane), before D3; recommended default: add a migration task for this feature sequenced after the ADR-005 session schema |
| Starting alert thresholds before measurement | open question | owner: operations (OPS-ALERTING-001, OWNER-OPS-001); recommended defaults listed under Observability (Alerts) |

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
- **O-05-1** (DECIDED). Should OAuth or passkeys ever be enabled, and which design supersedes SECURITY_SPEC 1.6? **Decided value:** Never in release 1 (OAuth, passkeys, magic links, OTP sign-in all off). Any later enablement needs an accepted ADR superseding SECURITY_SPEC 1.6, a threat model, provider custody under feature 73 and its own profile cells; the BrightPath-owned passkey verifier and factor store are retired, not revived.
- **O-05-2** (DECIDED). Existing /auth/impersonation/* routes and support/exceptional access: owner, reachability in release 1, maximum elevation (05, 78, 82). **Decided value:** Absent from the release-1 build (not merely denied), with a negative test; BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled. Any incident database read is a recorded owner break-glass act disclosed to the school. If a later profile ever lists support impersonation it is re-specified as a break-glass operation with these defaults: own capability, at most 60 minutes per elevation, one active elevation per operator, mandatory closed-list reason plus free text, second approver, start alerts the target tenant's second administrator, no renewal without a new start, expires_at mandatory, full audit. Approver of exceptional access: the platform owner, never the requesting operator.
- **O-05-3** (DECIDED-PENDING-EVIDENCE). Failure-driven account lockout fed by POST /internal/auth-hooks/login-attempt (AuthHookController): replace with budget-only throttling? **Decided value:** Follow J-C10 and J-C22, which govern. (1) The provider hook route POST /internal/auth-hooks/login-attempt is absent from the release-1 publication baseline (J-C10: BFF-native only, no provider hook by default), so failures reported through it never lock an account. (2) Login controls are defined once (J-C22). The route budget is stateless throttling that answers a generic 429 and keeps no account state: per submitted identifier, a coarse per-address ceiling and a global ceiling, all read from configuration. The BFF-native lockout stays as account state from the tenant policy (max_login_attempts, lockout_duration_minutes) with automatic unlock; whichever control is stricter applies, and the UI shows one message. Any administrative lock is a separate, audited, capability-gated operation. (3) Planning values from D3-SESSION-NAT-BUDGETS until LB-34 measures them: 5 attempts per identifier per 15 minutes, 60 per address per minute, 300 per minute globally. The ceremony routes use the same per-identifier plus per-address configuration, sized by the invitation-wave test. (4) If the budget store fails, the declared degraded outcome is conservative generic throttling of the anonymous route, never 'no limit', and an alert fires. Budget-store errors are never swallowed. (5) Still open, and not decided here: whether a BFF-native lockout also ends the account's other sessions. The live security-lockout service does this; J-C22 is silent. The LB-34 run or the first incident settles it. Until then the spec's target holds: a failed attempt alone never ends other sessions. Evidence that changes it: the LB-34 staging load run (150 staff on one address with typos, plus a credential-stuffing test of 1,000 guesses against one account stopped inside the per-identifier limit).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

SEC-086 / FR-003 and FR-015 sibling completion: `backend/src/auth-ceremonies/b68-review-legacy-sibling-completion.spec.ts` retains the recovery/setup regressions and controls; `backend/src/auth/web-ceremonies/fr-016-recovery-revocation.pglite.repo-contract.test.ts` exercises native claims on the migration schema, no-attempt sibling refusal, sibling retirement and web same-intent overlap (INV-SEC-165).

Test pyramid for this feature. Anchor counts come from the Test Coverage Map: D1 57 `SPEC-CASE requirement-trace`; D2 57; D3 57; D4 57; D5 57 (one anchor per `ac_map` entry per task; no AC is closed by another task's evidence).

| Layer | Scope for this feature | Runner / gate |
|---|---|---|
| Unit | Password-policy validator, ceremony-token claim logic, abuse-budget arithmetic, assurance derivation (aal), step-up freshness and purpose binding, identity-opaque response builder, application intake field allow-list (Jest in `backend/src/auth/**` and the D2 policy-helper spec; Dart widget tests for the declared screens). | Jest (backend), Vitest (portal), `flutter test` (only where a Dart anchor exists) |
| Integration (real PostgreSQL) | Real PostgreSQL, two backend instances: session creation/refresh/rotation/revocation CAS (ADR-005 AUTH-WEB-AC-007), ceremony claim races, durable budgets across instances, schema inspection proving no password/TOTP/backup-code columns remain, audit row in the same transaction. | canonical backend verification in Docker (`node scripts/canonical-backend-verification.mjs run` then `check`) |
| Contract (OpenAPI / generated clients) | OpenAPI documents the BFF ceremony routes without any token in portal response bodies; generated TypeScript/Dart projections refreshed; the native provider ceremony is not listed as a generated NestJS HTTP operation. | `pnpm --filter backend swagger:export`; gates [25]-[27] (OpenAPI freshness, deterministic export, Dart SDK match); TypeScript projection typecheck gate [23] |
| End-to-end (Playwright) | Playwright against a fresh production build with the BFF enabled: sign-in, recovery, MFA enrol/challenge, logout, reload and cross-tab, with a seeded token-shaped canary that must stay unreadable (AUTH-WEB-AC-001); scripted login canary on staging (OPS-ALERTING-001). | Playwright chromium against a fresh production build, gate [32] |
| Device (Flutter integration) | Flutter widget/integration tests for the declared auth screens on the named device class once a native profile exists (`apps/flutter/test/features/auth/*_test.dart`); native secure storage proofs belong to BPA-NATIVE-SESSION-CUSTODY. | `flutter test` / integration_test; gate [40] and [58] when a Dart anchor exists |
| Load / performance | Distributed attack on sign-in/recovery across two instances alongside a legitimate shared-NAT user: budgets hold, legitimate user succeeds; ceremony claim p95 <= 500 ms under 50 concurrent claims. | measured against the profile budgets (CLAUDE.md rule 7), thresholds are profile evidence |
| Security (authz / IDOR / isolation negative) | Enumeration comparison (status, body, timing class); replay/swap of state, nonce, PKCE, code, handle, link, browser, origin; CSRF/Fetch-Metadata/cookie-plus-Bearer; MFA downgrade and fatigue; token/factor canaries in logs, telemetry, queues, support views and URLs; direct invocation of disabled ceremonies. | Jest negative suites with two tenants and two sibling leaves; semgrep ratchet gate [8]; gate [37] (role rank is never authorization) |

Anchor files (all new test names; an existing test is never reused as an anchor):

| File | Runner | Anchors by task | Status |
|---|---|---|---|
| `backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts` | jest | D2: 57 | declared write path |
| `backend/src/auth/application-submission.service.spec.ts` | jest | D3: 11 | new file (declared in `new_paths`) |
| `backend/src/auth/supabase.guard.spec.ts` | jest | D3: 1 | declared write path |
| `backend/src/auth/auth-identity.controller.spec.ts` | jest | D3: 9, D4: 9 | declared write path |
| `backend/src/auth/mfa-policy.guard.spec.ts` | jest | D3: 8 | declared write path |
| `backend/src/auth/auth-credential-material-inventory.spec.ts` | jest | D3: 3 | new file (declared in `new_paths`) |
| `backend/src/auth/bff-provider-exchange.helper.spec.ts` | jest | D3: 8 | declared write path |
| `backend/src/auth/passkey-ceremony-commit.spec.ts` | jest | D3: 4 | declared write path |
| `backend/src/auth/password-policy.spec.ts` | jest | D3: 5 | declared write path |
| `backend/src/auth/auth-verification.service.spec.ts` | jest | D3: 8 | declared write path |
| `backend/src/auth/application-submission.controller.spec.ts` | jest | D4: 11 | new file (declared in `new_paths`) |
| `backend/src/auth/auth.controller.spec.ts` | jest | D4: 1 | declared write path |
| `apps/portal/e2e/auth-mfa-totp.spec.ts` | playwright | D4: 4 | new file (declared in `new_paths`) |
| `backend/src/auth/auth.integration.spec.ts` | jest | D4: 22 | declared write path |
| `backend/src/auth/passkey.controller.spec.ts` | jest | D4: 4 | declared write path |
| `apps/portal/e2e/auth-password-signin.spec.ts` | playwright | D4: 2 | new file (declared in `new_paths`) |
| `apps/portal/e2e/auth-recovery.spec.ts` | playwright | D4: 4 | new file (declared in `new_paths`) |
| `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | jest | D5: 57 | declared write path |

**Coverage and mutation expectation.** Mutation proof for each boundary: drop a cookie flag, store the plaintext handle, remove the rotation CAS, skip Origin/CSRF validation, skip the authority re-check, log a token, make the failure body distinguish accounts, accept an SMS fallback, trust email equality; each must make its D3 and D5 anchor fail, then restore and watch them pass. Backend coverage gate stays 99/99/99/81 (lines/statements/functions/branches); a test that cannot fail does not count (gates [11], [34], [34b] reject assertion-free and vacuous specs; gate [44] requires a behavioural proof for an invokable subject).

**Static and structural gates that must pass:** backend lint and the `tsc` build (ts-jest is transpile-only, so type errors are not caught by unit tests; gate [6]); god-file caps (gates [1]-[4]: backend `*.service.ts` <= 200 lines, `*.controller.ts` <= 150, portal src <= 300, Flutter lib <= 200 - extract to `-helper.ts`/`-guard.ts`); no unbounded `findMany` (gate [5]); DTO runtime validation and column bounds (gates [42], [46], [54]); only applied-schema dependencies (gates [43], [52]); schema changes only via migrations (gate [55]); money and calendar semgrep rules (gates [8], [38]); spec-clause gate [41]. Run the whole mirror with `bash scripts/ci-local-gates.sh` before any claim of done.

**Canonical backend battery.** Check `docker info` first (a dead daemon gives an empty-log false green), then run the canonical backend verification and, immediately before reporting, its `check`; the receipt binds PASS to the exact HEAD and tracked/untracked backend inputs. Run the relevant section of `docs/audit/VERIFICATION.md` before marking any register entry closed.

---

## DevSecOps & Supply Chain

**STRIDE per operation group.** Rows below are the threats this feature adds beyond the platform baseline (SECURITY_SPEC, ADR-005 session boundary, ADR-006 scope).

| Operation group | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Password sign-in and recovery | Credential stuffing; recovery link theft | Link swapped between browsers or subjects | User denies a recovery or password change | Account enumeration through bodies or timing; tokens in logs | Mail-bombing and lockout of a school behind one NAT | Recovery used to reset or bypass the second factor |
| MFA enrol, challenge, replace, remove | Attacker enrolling their own factor on a stolen session | Enrolment artifact replayed or swapped across browser/tenant | Administrator denies a factor change | Factor secrets or recovery material in logs, queues or URLs | Challenge flooding / factor fatigue | SMS/email fallback or local biometrics treated as server MFA |
| Session, cookie and CSRF boundary | Handle theft or fixation | Cookie attribute or Origin tampering | Revocation denied by the actor | Provider tokens readable by script | Refresh storms across instances | Cookie plus Bearer confusion; stale role cached as authority |
| Linking, OAuth, passkeys, repair, application intake | Provider subject swap; email-equality takeover | State/PKCE/nonce/challenge manipulation; unknown fields in intake | Operator denies a split | Existing applicant status revealed by a duplicate | Public intake flooding | Contact or lead promoted to principal, guardian or payer; parallel BrightPath verifier |

**OWASP mapping (API Security Top 10 2023 and ASVS 4.0).**

| Item | How this feature addresses it |
|---|---|
| API1 Broken object level authorization | Sessions, factors, identities and applications are addressed only through the authenticated principal and tenant/leaf; foreign ids answer the same denied body. |
| API2 Broken authentication | Provider-owned credentials, single-use origin-bound ceremonies, CAS session rotation, durable budgets, identity-opaque failures, step-up for authority-changing operations (ASVS V2/V3). |
| API3 Broken object property level authorization | Request DTOs are whitelisted (`forbidNonWhitelisted`); no client-supplied role, scope, assurance or consent property is trusted. |
| API4 Unrestricted resource consumption | Per-account/purpose/source budgets across instances; mail volume caps; shared-NAT aware limits (LB-34). |
| API5 Broken function level authorization | Each ceremony and authority-changing operation has its own capability and assurance requirement; disabled ceremonies denied at the server; no role-rank authority (gate [37]). |
| API6 Unrestricted access to sensitive business flows | Recovery, MFA reset and application intake are budgeted, audited and idempotent. |
| API8 Security misconfiguration | Cookie attributes, CORS never wildcard with credentials, singular narrow CSP (INV-SEC-002), BFF env flags fail closed. |
| ASVS V2 / V3 / V4 / V7 / V8 / V13 | Authentication, session management, access control, logging without secrets, data protection, API schema validation. |

**SAST / DAST / semgrep.** Rules touched or relied on in `.claude/semgrep/brightpath-invariants.yml`: `brightpath-tenant-scope-on-service-id-lookups`, `brightpath-tenant-scope-on-skiproles-lookups`, `brightpath-no-success-false-200-in-controllers`, `brightpath-no-unguarded-console-log`, `brightpath-no-unlocked-count-then-cascade-delete`, `brightpath-no-supabase-from-in-clients` (no direct provider data calls from browser code). The finding count may never exceed `.semgrep-baseline` (gate [8]); new invariants are added as rules there, not as one-off scripts. DAST: authorized active scans only against an allowlisted non-production origin (INV-SEC-019).

**Secrets and keys.** No secret, token or provider credential in code, tests, fixtures, logs or migrations (INV-SEC-001, gate [16]); test data is synthetic; any new configuration is read from the environment through the validated config module, and rotation follows OWNER-OPS-001 / OPS-KEYS-001. BFF session encryption keys are versioned server-only secrets in Vercel's secret store with rehearsed rotation (ADR-005); provider keys and the Resend API key are per environment and per consumer, sending-only, held in the matching secret store; the QA admin password found in git history is treated as public and its account disabled; no secret is placed in code, tests, fixtures or logs.

**Dependencies and supply chain.** Resend (email) is the only new subprocessor (OWNER-PROVIDER-001); Supabase Auth MFA/TOTP is provider functionality at no extra cost; any WebAuthn/OIDC library in the existing passkey code is a legacy dependency to be removed or kept dormant, not extended. Generated clients (`backend/openapi.json`, `packages/shared`, `packages/dart-sdk`) are regenerated only through the pinned scripts and never hand-edited.

**Least privilege.** The backend uses `service_role` and bypasses RLS, so least privilege is enforced in code: capability + tenant + school-leaf + resource predicates on every query, no caller-selected scope, no role-rank authority. The BFF session store is a secret-bearing data class: no tenant client grant, a minimal service-role grant, backups and deletion documented; password, TOTP seed and backup-code columns are removed or quarantined.

---

## Code Quality & Consistency

**Layering.** controller (thin: DTO binding, guards, capability decorator, Swagger) -> service (use case, transaction, idempotency, audit) -> helper/guard files (`-helper.ts`, `-guard.ts`, uncapped) -> Prisma with explicit `tenant_id` and school-leaf predicates. DTOs use class-validator with bounds that fit the columns they write (gate [42]) and every input binding is a runtime-validated class (gates [46], [54]). Errors use the shared error envelope and registered error codes (INV-TRUTH-009: a failed mutation has a visible outcome; no `success:false` with HTTP 200).

**Existing modules to reuse (extend, do not duplicate):**

- `backend/src/auth/bff-*.helper.ts`, `bff-session.store.ts`, `bff-session-authenticator.ts` (ADR-005 session boundary)
- `backend/src/auth/auth-verification.service.ts` and `auth-verification-challenge.helper.ts` (ceremony issuance and budgets)
- `backend/src/auth/password-policy.ts` (12-character policy; no BrightPath composition rules)
- `backend/src/auth/mfa-policy.guard.ts`, `mfa-session-proof.helper.ts`, `recent-reauth.guard.ts`, `session-reauth-proof.helper.ts` (assurance and step-up; guard to read provider assurance)
- `backend/src/auth/signup-intents.service.ts` (pattern only: pre-tenant, token-only lookup, public throttling; it is the owner-onboarding resume flow and is not extended for applications)
- `backend/src/auth/auth-identity.controller.ts` and `principal-transfer-role.helper.ts` (identity operations and role transfer)
- `apps/flutter/lib/features/auth/screens/*` (declared native screens)

**Declared write-path footprint of the D3 task** (from `PRODUCT_DEVELOPMENT_TASKS.json`; nothing outside these paths may change): `backend/src/auth/` (82 files); `backend/src/auth/dto/` (7 files).

**New code to add:**

- `backend/src/common/graph-auth-ceremonies-policy-helper.ts` (D2): pure decision functions for ceremony eligibility, assurance and step-up, no I/O
- Ceremony services split into `*-helper.ts` files to respect the 200-line service cap (the auth module already has many helpers; do not duplicate them)
- Typed error classes with identity-opaque external messages and registered internal error codes
- Playwright journeys `apps/portal/e2e/auth-password-signin.spec.ts`, `auth-recovery.spec.ts` and `auth-mfa-totp.spec.ts` for the portal BFF ceremonies (reusing `auth.fixture.ts`, `require-api.ts` and the existing `auth.spec.ts` helpers), `backend/src/auth/auth-credential-material-inventory.spec.ts` (redacted column-presence and write inspection for password, TOTP and backup-code material) and, as future native evidence (not an anchor), the Dart test for the native MFA screen under `apps/flutter/test/features/auth/`

**Naming and consistency.** Files are kebab-case with role suffixes (`*.controller.ts`, `*.service.ts`, `*-helper.ts`, `*.dto.ts`, `*.spec.ts`); DTO class names end in `Dto`; operation vocabulary is `catalogue_operation_id`, `intent_id`, `request_id`, `idempotency_key`, `effect_id` (never a bare `operation_id`); dates are school-calendar days resolved once from the tenant timezone; money (where present) is exact minor units. Web code uses MUI `sx`/`styled()` only (gate [49]); the portal uses `@brightpath/shared/api` and never calls Supabase for business data. Generated code (`backend/openapi.json`, `packages/*` generated files, `apps/portal/src/integrations/supabase/*`, `supabase/config.toml`) is never hand-edited.

- Passkey code stays dormant (list C) and is not extended; `auth-dev.controller.ts` must not be reachable in any hosted runtime.

---

## UX Content, Design System & Accessibility

**Design system.** Web: MUI v7 components with `sx`/`styled()` and the portal theme tokens (spacing, palette, typography); no Tailwind in new web code. Native (later profile only): Flutter Material 3 / Cupertino, no WebView. Information architecture follows `docs/architecture/ROUTE_CLASSIFICATION.md`. Auth screens form the pre-login shell (sign in, recover, set password, MFA) with no navigation to business areas; account-security controls appear only for ceremonies the profile enables.

**Copy and microcopy.** Plain language, one idea per message, every error says what happened and what to do next, no blame, no internal codes in the visible text (codes appear only as a support reference). Registered messages for this feature:

| Situation | User-facing copy (English, draft profile) |
|---|---|
| Sign-in failed (any reason) | We couldn't sign you in. Check your details or reset your password. |
| Recovery requested | If an account exists for that email, we've sent a link. It works once and expires soon. |
| Link expired or used | This link can't be used any more. Request a new one. |
| Too many attempts | Too many attempts. Please wait a few minutes and try again. |
| MFA required | Your role needs a second step to protect your school. Set up your authenticator app to continue. |
| Lost authenticator | Use your second device or app. If you have lost both, contact your school's BrightPath operator to verify you out of band. |
| Sign-in unavailable | Sign-in is unavailable right now. Nothing was changed. Try again shortly. |
| Online only | You're offline. Nothing was saved. Reconnect and try again. |

**Localisation and RTL readiness.** The draft profile is English-only (OWNER-UX-001); all strings live in message catalogues keyed by id so later locales add translations without code changes; layouts use logical properties (`margin-inline`, `padding-inline`) so right-to-left scripts do not need a redesign; names, dates and numbers use locale-aware formatters with the school timezone; no string concatenation of sentence fragments. No language availability is claimed by this file.

**Responsive and low-bandwidth behaviour.** Auth screens are a small eager route with no third-party scripts, no heavy fonts and no analytics; forms submit once and show "not confirmed" with a safe retry on network loss; error text is short and identical for all account states.

**WCAG 2.2 AA checks and how they are tested.**

- Accessible authentication: paste allowed in password fields, no cognitive-test-only steps, visible focus, labels and errors programmatically associated, errors announced in a live region.
- MFA enrolment shows the secret both as a QR code and as text, with the next step stated; native screens meet 48 dp targets and screen-reader semantics under a native profile.
- Keyboard-only walkthrough, visible focus, no focus traps in dialogs, logical tab order, target size >= 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), contrast >= 4.5:1 text and 3:1 UI, status never by colour alone, labels and error text programmatically associated, live regions for async outcomes; verified by Vitest + Testing Library role/label queries, an axe pass in the existing Playwright accessibility spec pattern (`apps/portal/e2e/accessibility.spec.ts`), and a manual screen-reader pass recorded as profile evidence (BP-GLOBAL-AC-008).

---

## Compliance & Data Governance

**Data classes and minimisation.** Collect only what the operation needs; a field absent from the approved data inventory is not collected (FIRST_SCHOOL_PORTAL_V1 section 5 lists what V1 does not collect).

| Data class | Fields | Lawful basis / consent | Retention and deletion | Subject access / export |
|---|---|---|---|---|
| Staff account identity | work email, provider subject id, display name | School/employment purpose; counsel matrix (LB-08) | Account life plus counsel-set period | Through the school as controller |
| Session and assurance state | opaque handle hash, encrypted provider refresh material, assurance level, expiry | Security necessity | Idle/absolute expiry then deletion; encrypted at rest with versioned key | Not exportable |
| Factor enrolment state | factor ids and verification state (no secrets) | Security necessity | Life of the factor; deletion on removal | Through the school |
| Security events | category, redacted/pseudonymous identifiers | Legitimate interest / security (no universal two-year retention) | Counsel-set per data-class schedule | Authorized audit search |
| Applicant intake (disabled) | minimum identity/contact, file references | School admission purpose; protected fields excluded without necessity contract | Counsel-set | Through the school |

**Lawful basis and consent.** Set by the legal and data-class matrix of the school's jurisdiction (LB-08, SECURITY_SPEC section 3); no basis, period or deadline is invented here and no real learner or staff data enters any environment, staging included, until the matrix exists. The school is the controller and BrightPath acts on its written instruction.

**Retention and deletion.** Periods are counsel-set planning values; history is retained by design (no cascading deletes of academic, financial, safeguarding or audit history); deletion periods must exceed the longest backup age-out or the procedure must purge backups on request (LB-08-RIGHTS-INCIDENT).

**Subject access, correction, restriction, erasure.** Handled manually through the school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled), performed through an enabled product operation where one exists and otherwise by holding the record restricted; this is a planning assumption until counsel accepts it, not a legal conclusion.

**Cross-border transfer and processors.** Hosting regions and the subprocessor list are chosen once under LB-08-SUBPROCESSORS after counsel's transfer analysis; this feature adds no new processor beyond Resend for invitation and recovery email (OWNER-PROVIDER-001, listed for counsel under LB-08-SUBPROCESSORS).

**Audit trail.** Every protected mutation writes a required, redacted audit fact atomically with the effect (BP-AUDIT-WRITE-001); audit search is authorized and scope-limited (BP-AUDIT-SEARCH-001); audit retention is a counsel-set value.

- Passwords, TOTP seeds and backup codes are never BrightPath data; the identity provider is a processor listed for counsel (LB-08-SUBPROCESSORS) and credential custody terms are part of the data-processing agreement.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every controller and DTO (`@ApiOperation`, `@ApiResponse` for each typed error); `backend/openapi.json` regenerated with `pnpm --filter backend swagger:export`; generated clients refreshed through the pinned scripts; operation entries carry the `catalogue_operation_id` once LB-09 assigns it.
- Administrator guide: first sign-in, setting a password, enrolling two authenticators, what to do if one is lost.
- Operator runbooks: revoke one/all sessions, disable portal cookie auth, operator-assisted MFA reset, session-key rotation, mail-bombing response, credential-store exposure.
- Staff guide: recovering access, why links expire, what the school will never ask.
- Admin note: OAuth, passkey, link/unlink, repair and application submit are disabled under FIRST_SCHOOL_PORTAL_V1; what enabling each requires.
- **Release notes and living references:** release note entry stating the enabled/disabled state under the active release profile (never an availability claim beyond the profile); `docs/architecture/RBAC.md` and the route/operation inventory updated when capabilities or routes change; register cells changed only through the governed rebind.
- **Support routes:** the school administrator contacts the BrightPath operator through the controlled-release support channel defined with OWNER-OPS-001; operator runbooks above are the escalation path; support staff see operation metadata, never protected content.

---

## Blueprint Reconciliation

BLUEPRINT.md spans behind this feature are section 4 (L837-850 authority separation; L1390-1406 security telemetry controls), the identity ceremony sections 4.1-4.10 (credential custody, ceremonies, recovery, MFA, OAuth, linking), section 2.3 (L424-428 identity correction), the application spans 7 and 7.2 (L1624-1698) and 17.3 (L3804-3809), 20.1 (L4762-4792), and the surface/registration spans (L945-948), reconciled as candidates BP-CAND-0042, 0048, 0100-0102, 0104, 0109, 0113-0116, 0143-0152, 0192-0195, 0200, 0201, 0215, 0419, 0453, 0454, 0470, 0545 and 0546. All spans are NORMATIVE and ACCEPTED; canonical Blueprint admission (`INV-VERIFY-056`) is still pending, so nothing here is canonically approved.

| Candidate | Reviewed outcome | Blueprint spans | Disposition | Requirements in this feature |
|---|---|---|---|---|
| BP-CAND-0109 | Admissions contact is not an authenticated account or guardian. | BP-SPAN-0172 (BLUEPRINT.md L945-948, Registration for Parents) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0192 | Lead conversion cannot silently create identity or consent. | BP-SPAN-0316 (BLUEPRINT.md L1649-1655, 7.1 Public inquiry and lead candidate) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0193 | Applications retain distinct versioned review and offer states. | BP-SPAN-0318 (BLUEPRINT.md L1657-1663, 7.2 Admission state machine) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0194 | Applicants submit minimum accessible data and usable file references. | BP-SPAN-0319 (BLUEPRINT.md L1663-1665, 7.2 Admission state machine) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0195 | Application validation uses current identity, capacity and evidence versions. | BP-SPAN-0320 (BLUEPRINT.md L1665-1667, 7.2 Admission state machine) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0200 | Admission transitions commit required audit and intent atomically. | BP-SPAN-0325 (BLUEPRINT.md L1678-1684, 7.2 Admission state machine) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0201 | Applications exclude protected/proxy data without a specific necessity contract. | BP-SPAN-0326 (BLUEPRINT.md L1684-1693, 7.2 Admission state machine) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0215 | Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths. | BP-SPAN-0348 (BLUEPRINT.md L1803-1812, 7.7 Privacy, files and acceptance evidence) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0470 | Separate application, assessment, offer and enrollment with human decisions and appeal. | BP-SPAN-0740 (BLUEPRINT.md L3804-3809, 17.3 Admission, enrollment, transfer and progression) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0545 | Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps. | BP-SPAN-0901 (BLUEPRINT.md L4762-4771, 20.1 Admission & Program Enrollment) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0546 | Provide auditable admission review and human decisions over exact qualification and programme evidence. | BP-SPAN-0903 (BLUEPRINT.md L4775-4792, Application Process) | ACCEPTED | `BP-APPLICATION-SUBMIT-001` |
| BP-CAND-0100 | Authentication, principal binding and authorization retain separate authority. | BP-SPAN-0154 (BLUEPRINT.md L837-850, 4. Identity, Session & Capability Authorization) | ACCEPTED | `BP-BLUEPRINT-0100-001` |
| BP-CAND-0048 | Mistaken identities can be corrected without orphaning authority. | BP-SPAN-0072 (BLUEPRINT.md L424-428, 2.3 Identity, principal, membership and relationships) | ACCEPTED | `BP-IDENTITY-LINK-001`, `BP-IDENTITY-REPAIR-001` |
| BP-CAND-0115 | Provider subject linking never relies on email equality. | BP-SPAN-0182 (BLUEPRINT.md L995-998, Common ceremony requirements) | ACCEPTED | `BP-IDENTITY-LINK-001` |
| BP-CAND-0419 | Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA. | BP-SPAN-0657 (BLUEPRINT.md L3343-3349, 15.2 Identity and session) | ACCEPTED | `BP-IDENTITY-LINK-001`, `BP-IDENTITY-MFA-001`, `BP-IDENTITY-OAUTH-001`, `BP-IDENTITY-RECOVERY-001` |
| BP-CAND-0453 | Bind social identity through the surface-specific ceremony and explicit stable-subject linking. | BP-SPAN-0714 (BLUEPRINT.md L3659-3670, 16.5 External identity providers) | ACCEPTED | `BP-IDENTITY-LINK-001`, `BP-IDENTITY-OAUTH-001` |
| BP-CAND-0454 | Verify identity link/unlink, conflict, outage and recovery before advertising provider controls. | BP-SPAN-0715 (BLUEPRINT.md L3670-3674, 16.5 External identity providers) | ACCEPTED | `BP-IDENTITY-LINK-001`, `BP-IDENTITY-RECOVERY-001`, `BP-IDENTITY-UNLINK-001` |
| BP-CAND-0101 | Provider credentials and browser ceremony orchestration have distinct owners. | BP-SPAN-0156 (BLUEPRINT.md L852-863, 4.1 Identity-provider and session boundary) | ACCEPTED | `BP-IDENTITY-MFA-001`, `BP-IDENTITY-OAUTH-001`, `BP-IDENTITY-PASSKEY-001` |
| BP-CAND-0102 | Each factor is enabled only with its own adverse and recovery evidence. | BP-SPAN-0157 (BLUEPRINT.md L863-877, 4.1 Identity-provider and session boundary) | ACCEPTED | `BP-IDENTITY-MFA-001`, `BP-IDENTITY-OAUTH-001`, `BP-IDENTITY-PASSKEY-001`, `BP-IDENTITY-PASSWORD-001`, `BP-IDENTITY-RECOVERY-001` |
| BP-CAND-0144 | Legacy password/factor columns are removed or quarantined without exposing secrets. | BP-SPAN-0235 (BLUEPRINT.md L1255-1272, 4.7 Password Management) | ACCEPTED | `BP-IDENTITY-MFA-001`, `BP-IDENTITY-PASSWORD-001` |
| BP-CAND-0148 | Factor ownership remains explicit and does not create a parallel verifier. | BP-SPAN-0240 (BLUEPRINT.md L1299-1307, 4.8 Multi-Factor Authentication (Optional)); BP-SPAN-0253 (BLUEPRINT.md L1387-1390, 4.10 Authentication Security Controls); BP-SPAN-0655 (BLUEPRINT.md L3326-3334, 15.2 Identity and session); BP-SPAN-0699 (BLUEPRINT.md L3587-3594, 16.2 Supabase identity, database and storage) | ACCEPTED | `BP-IDENTITY-MFA-001`, `BP-IDENTITY-PASSKEY-001` |
| BP-CAND-0149 | Factor loss cannot silently downgrade assurance. | BP-SPAN-0241 (BLUEPRINT.md L1307-1316, 4.8 Multi-Factor Authentication (Optional)) | ACCEPTED | `BP-IDENTITY-MFA-001` |
| BP-CAND-0150 | Factor changes bind fresh intent to the current principal/session. | BP-SPAN-0242 (BLUEPRINT.md L1316-1323, 4.8 Multi-Factor Authentication (Optional)) | ACCEPTED | `BP-IDENTITY-MFA-001` |
| BP-CAND-0151 | Secrets stay out of generic records, diagnostics and disclosures. | BP-SPAN-0243 (BLUEPRINT.md L1323-1331, 4.8 Multi-Factor Authentication (Optional)) | ACCEPTED | `BP-IDENTITY-MFA-001` |
| BP-CAND-0152 | Every enabled factor has adverse recovery and downgrade evidence. | BP-SPAN-0244 (BLUEPRINT.md L1331-1337, 4.8 Multi-Factor Authentication (Optional)) | ACCEPTED | `BP-IDENTITY-MFA-001` |
| BP-CAND-0114 | OAuth binds the exact browser, subject and destination. | BP-SPAN-0181 (BLUEPRINT.md L987-995, Common ceremony requirements) | ACCEPTED | `BP-IDENTITY-OAUTH-001` |
| BP-CAND-0042 | BrightPath does not become a parallel provider-secret authority. | BP-SPAN-0066 (BLUEPRINT.md L408-410, 2.3 Identity, principal, membership and relationships) | ACCEPTED | `BP-IDENTITY-PASSWORD-001` |
| BP-CAND-0104 | Approved credential ceremonies bind identity without exposing secrets. | BP-SPAN-0161 (BLUEPRINT.md L891-898, Registration Flow for School Owner (Tenant Creation)) | ACCEPTED | `BP-IDENTITY-PASSWORD-001` |
| BP-CAND-0113 | Anti-abuse controls protect shared networks without enumerating identities. | BP-SPAN-0180 (BLUEPRINT.md L984-987, Common ceremony requirements); BP-SPAN-0252 (BLUEPRINT.md L1383-1387, 4.10 Authentication Security Controls) | ACCEPTED | `BP-IDENTITY-PASSWORD-001`, `BP-IDENTITY-RECOVERY-001` |
| BP-CAND-0143 | Provider password custody stays outside generic BrightPath users data. | BP-SPAN-0234 (BLUEPRINT.md L1247-1255, 4.7 Password Management) | ACCEPTED | `BP-IDENTITY-PASSWORD-001`, `BP-IDENTITY-RECOVERY-001` |
| BP-CAND-0145 | Password handling is usable and resists unsafe local rules. | BP-SPAN-0236 (BLUEPRINT.md L1272-1280, 4.7 Password Management) | ACCEPTED | `BP-IDENTITY-PASSWORD-001` |
| BP-CAND-0116 | Failed ceremonies have explicit safe recovery. | BP-SPAN-0185 (BLUEPRINT.md L1007-1011, Common ceremony requirements) | ACCEPTED | `BP-IDENTITY-RECOVERY-001` |
| BP-CAND-0146 | Recovery cannot enumerate accounts or bind the wrong subject. | BP-SPAN-0237 (BLUEPRINT.md L1280-1288, 4.7 Password Management) | ACCEPTED | `BP-IDENTITY-RECOVERY-001` |
| BP-CAND-0147 | Password recovery produces a coherent session transition. | BP-SPAN-0238 (BLUEPRINT.md L1288-1295, 4.7 Password Management) | ACCEPTED | `BP-IDENTITY-RECOVERY-001` |

### Contradictions and resolutions

| # | BLUEPRINT.md statement / PRODUCT_SPEC position | Conflict with | Resolution | Status |
|---|---|---|---|---|
| 1 | Blueprint 4.x and SECURITY_SPEC 1.6: BrightPath does not become a parallel provider-secret authority; factors and passwords stay with the identity provider. | Live code: `passkey-*.helper.ts` and `PasskeyService` implement a BrightPath passkey verifier; `mfa-policy.guard.ts` reads a BrightPath-owned verified-factor store; legacy password/factor columns exist. | Retire or quarantine the BrightPath factor store and keep passkey disabled (list C); MFA reads provider assurance; redacted column inventory and rehearsed removal (BP-BLUEPRINT-0144). | RESOLVED (decision LB-06-F08); implementation pending D3 |
| 2 | Earlier Blueprint drafts, as recorded in ADR-005, described the access token living only in memory and the refresh token in an HttpOnly cookie, and Supabase encrypting localStorage tokens. | ADR-005 supersedes this: the browser receives no provider token, only the opaque `__Host-bp_session` cookie; the current portal-persisted Supabase session is a documented transitional non-conformance and release blocker. | ADR-005 governs; the effective BLUEPRINT.md (L1014-1112) already states the opaque-cookie target and the `localStorage` non-conformance, so no live Blueprint text conflicts and the row is kept for traceability; this file specifies the ceremonies on top of it. | RESOLVED (ADR-005); implementation is an open release blocker |
| 3 | Blueprint lists OAuth, passkeys, magic links and identity linking as possible ceremonies. | OWNER-IDENTITY-001: release-1 ceremonies are password, recovery/setup, invitation acceptance, forced password change, step-up and TOTP; everything else is off. | OAuth, passkey, link, unlink and repair are specified for later profiles with their own adverse evidence and ship disabled; direct invocation is denied with no fallback. | RESOLVED (decision) |
| 4 | FIRST_SCHOOL_PORTAL_V1 section 3 lists `BP-IDENTITY-MFA-001` and `BP-SESSION-ELEVATE-001` in list B (recommended: enable TOTP MFA). | LB-05 and LB-06-F08 enable both for the operator and school-administrator population, TOTP only, with two enrolled factors and an operator-assisted reset. | This file treats MFA as enabled-by-decision (pending PROFILE-R1) and the profile table is amended by the governed rebind, not by this file. | RESOLVED (decision); OPEN: PROFILE-R1 |
| 5 | Blueprint 4 and ADR-005: sessions revoke one or all; the Blueprint also implies a session list. | LB-06-F11: scope `BP-SESSION-REVOKE-001` to the current session and all sessions of one named principal; no per-session list in release 1. | No session-list operation is specified; users end other sessions by changing the password or recovery. | RESOLVED (decision) |
| 6 | Blueprint 7.2 and 17.3 describe application submission as the start of the admission chain; FIRST_SCHOOL_PORTAL_V1 section 9 notes learners can only enter through the disabled admissions chain. | LB-06-F01 adds two onboarding rows for existing learners; LB-05 keeps admissions disabled. | `BP-APPLICATION-SUBMIT-001` ships disabled; its eleven criteria are kept in this feature for the intake step and feature 04 owns the rest of the chain. | RESOLVED (decision); OPEN: independent reviewer on row structure (J-C25) |
| 7 | CLAUDE.md: native apps own phone ceremonies; the portal uses the BFF; Flutter uses provider Bearer tokens. | FIRST_SCHOOL_PORTAL_V1 is portal-only; the native release profile is disabled. | Native ceremonies are specified as D4 footprint evidence to be produced under a native profile; a client can never switch ceremony or credential mode to borrow another surface's authority. | OPEN: native release profile and BPA-NATIVE-SESSION-CUSTODY ADR |
| 8 | Candidates 0101, 0102, 0113, 0143, 0144, 0192, 0193, 0195, 0200, 0453, 0454 and 0545 are shared by several requirements in this feature. | PRODUCT_DEVELOPMENT_PLAN: each phase requires its own evidence and cannot close another phase. | One scenario per AC with its own anchor in every task, even where the AC text repeats under different requirements. | RESOLVED |

---

## Acceptance Criteria (Gherkin)

### US-05.1 — Keep authentication, principal binding and authorization as separate authority

#### Scenario: Authority separation: a valid provider subject with no live capability gets no business access (`BP-BLUEPRINT-0100-AC-001`, `BP-BLUEPRINT-0100-001`)
*   **Given** a valid provider subject with no live school or resource capability
*   **When** the subject calls a protected business operation, or a parent requirement or token role label is offered as the grant
*   **Then** a valid provider subject with no live school/resource capability receives no business access
*   **And** a parent requirement or token role label cannot enable the operation

---

### US-05.2 — Sign in with a password through the provider and the BFF

#### Scenario: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage (`BP-IDENTITY-PASSWORD-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** the user signs in with a password, including unknown, disabled and credential-less subjects, attack traffic and a provider outage
*   **Then** success, unknown/disabled/credential-less subject, enumeration, stuffing/budget, replay, provider outage and recovery are independently exercised without BrightPath storing password material

#### Scenario: Password sign-in: BrightPath does not become a parallel provider-secret authority (`BP-BLUEPRINT-0042-R01-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** the following case is exercised: Inspect application schema and writes for password, TOTP and backup-code material
*   **Then** the system must reject parallel provider authentication even if fields are nullable or currently unused

#### Scenario: Password sign-in: Each factor is enabled only with its own adverse and recovery evidence (`BP-BLUEPRINT-0102-R01-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** the following case is exercised: Disable one ceremony and invoke it directly
*   **Then** the system must deny without falling back to SMS
*   **And** enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims

#### Scenario: Password sign-in: Approved credential ceremonies bind identity without exposing secrets (`BP-BLUEPRINT-0104-R01-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** an unknown subject or a rejected credential signs in through the web ceremony, and the generated HTTP operation catalogue is inspected for the native provider ceremony
*   **Then** unknown subject and rejected credential return identity-opaque outcomes
*   **And** a native provider ceremony is not falsely listed as a generated NestJS HTTP operation

#### Scenario: Password sign-in: Anti-abuse controls protect shared networks without enumerating identities (`BP-BLUEPRINT-0113-R02-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** distributed attacks and a legitimate shared-NAT sign-in run concurrently across two instances
*   **Then** attacks hit durable bounded budgets
*   **And** one victim identifier cannot lock out the school

#### Scenario: Password sign-in: Provider password custody stays outside generic BrightPath users data (`BP-BLUEPRINT-0143-R01-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** a user authenticates and recovers through provider and BFF mediation and application writes are inspected
*   **Then** password, hash and reset-token material cannot enter `public.users` or diagnostics

#### Scenario: Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets (`BP-BLUEPRINT-0144-R01-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** a redacted column-presence, ACL and value-count inventory is retained and an approved removal or quarantine is rehearsed
*   **Then** the inventory shows no secret values and approved removal or quarantine restores cleanly with the generated contract refreshed
*   **And** secret values are never copied into receipts

#### Scenario: Password sign-in: Password handling is usable and resists unsafe local rules (`BP-BLUEPRINT-0145-R01-AC-001`, `BP-IDENTITY-PASSWORD-001`)
*   **Given** a school staff account at the configured identity provider and the same-origin BFF ceremony
*   **When** password-manager paste, Unicode and length boundaries are tested against the selected provider policy
*   **Then** truncation, logging or an invented composition rule fails the ceremony

---

### US-05.3 — Recover access through an identity-opaque ceremony

#### Scenario: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account (`BP-IDENTITY-RECOVERY-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** an emailed single-use, time-bounded, origin-bound recovery or setup link and the BFF ceremony
*   **When** recovery is requested, redeemed, replayed, swapped between browsers or subjects, raced or interrupted
*   **Then** enumeration, stolen/expired/replayed artifact, contact change, factor loss, competing recovery and provider outage do not expose or transfer another account

#### Scenario: Recovery: Each factor is enabled only with its own adverse and recovery evidence (`BP-BLUEPRINT-0102-R05-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** an emailed single-use, time-bounded, origin-bound recovery or setup link and the BFF ceremony
*   **When** the following case is exercised: Disable one ceremony and invoke it directly
*   **Then** the system must deny without falling back to SMS
*   **And** enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims

#### Scenario: Recovery: Anti-abuse controls protect shared networks without enumerating identities (`BP-BLUEPRINT-0113-R01-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** an emailed single-use, time-bounded, origin-bound recovery or setup link and the BFF ceremony
*   **When** distributed attacks and a legitimate shared-NAT recovery run concurrently across two instances
*   **Then** attacks hit durable bounded budgets
*   **And** one victim identifier cannot lock out the school
*   **And** legitimate shared-NAT recovery remains available

#### Scenario: Recovery: Failed ceremonies have explicit safe recovery (`BP-BLUEPRINT-0116-R01-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** an emailed single-use, time-bounded, origin-bound recovery or setup link and the BFF ceremony
*   **When** disabled, expired, swapped-subject, interrupted and outage attempts are exercised
*   **Then** a deterministic generic refusal or unavailable state is retained
*   **And** there is no silent account transfer or retry loop

#### Scenario: Recovery: Provider password custody stays outside generic BrightPath users data (`BP-BLUEPRINT-0143-R02-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** an emailed single-use, time-bounded, origin-bound recovery or setup link and the BFF ceremony
*   **When** a user authenticates and recovers through provider and BFF mediation and application writes are inspected
*   **Then** password, hash and reset-token material cannot enter `public.users` or diagnostics

#### Scenario: Recovery: Recovery cannot enumerate accounts or bind the wrong subject (`BP-BLUEPRINT-0146-R01-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** an emailed single-use, time-bounded, origin-bound recovery or setup link and the BFF ceremony
*   **When** recovery responses for existing and non-existing accounts are compared and the browser or subject is swapped on completion
*   **Then** the denial is identity-opaque
*   **And** no account is transferred
*   **And** legitimate shared-NAT recovery remains available

#### Scenario: Recovery: Password recovery produces a coherent session transition (`BP-BLUEPRINT-0147-R01-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** an emailed single-use, time-bounded, origin-bound recovery or setup link and the BFF ceremony
*   **When** the completion response is lost while another session refreshes
*   **Then** required rotation, revocation and audit reconcile once
*   **And** a failed notification does not mean recovery failed or authorized itself

#### Scenario: Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls (`BP-BLUEPRINT-0454-R03-AC-001`, `BP-IDENTITY-RECOVERY-001`)
*   **Given** a principal whose recovery depends on a linked provider identity, an emailed single-use recovery link and the BFF ceremony
*   **When** the following case is exercised: Conflict an identity link, unlink the current provider and simulate outage/compromise
*   **Then** controls stay unavailable until their exact recovery and revocation cases pass

---

### US-05.4 — Enrol and challenge a TOTP factor for administrators and operators

#### Scenario: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation (`BP-IDENTITY-MFA-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** a factor is enrolled, challenged, replaced or removed, or a weaker fallback is requested
*   **Then** factor-secret/recovery material never enters logs/client analytics
*   **And** replay, downgrade, factor loss, clock/device change, provider outage and removal revoke elevation predictably
*   **And** local biometric success never substitutes for server-required MFA

#### Scenario: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners (`BP-BLUEPRINT-0101-R03-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** the browser OAuth state, PKCE or redirect, or the provider subject, is swapped
*   **Then** session creation is denied
*   **And** presence of WebAuthn routes cannot admit an unapproved factor authority

#### Scenario: MFA factor: Each factor is enabled only with its own adverse and recovery evidence (`BP-BLUEPRINT-0102-R04-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** the following case is exercised: Disable one ceremony and invoke it directly
*   **Then** the system must deny without falling back to SMS
*   **And** enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims

#### Scenario: MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets (`BP-BLUEPRINT-0144-R02-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** a redacted column-presence, ACL and value-count inventory is retained and an approved removal or quarantine is rehearsed
*   **Then** the inventory shows no secret values and approved removal or quarantine restores cleanly with the generated contract refreshed
*   **And** secret values are never copied into receipts

#### Scenario: MFA factor: Factor ownership remains explicit and does not create a parallel verifier (`BP-BLUEPRINT-0148-R01-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** the following case is exercised: Attempt a BrightPath TOTP seed/code verifier under current Security §1.6
*   **Then** the system must reject
*   **And** a future alternative must explicitly supersede that rule through accepted design before activation

#### Scenario: MFA factor: Factor loss cannot silently downgrade assurance (`BP-BLUEPRINT-0149-R01-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** the following case is exercised: Make stronger factor unavailable and request SMS/email fallback
*   **Then** the system must deny elevation unless that exact recovery path is approved for purpose/principal/risk
*   **And** no automatic weaker success

#### Scenario: MFA factor: Factor changes bind fresh intent to the current principal/session (`BP-BLUEPRINT-0150-R01-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** the following case is exercised: Swap factor enrollment across browser/subject/tenant or reuse stale session
*   **Then** the system must deny
*   **And** authorized replacement rotates/revokes affected assurance under policy

#### Scenario: MFA factor: Secrets stay out of generic records, diagnostics and disclosures (`BP-BLUEPRINT-0151-R01-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** factor and recovery canaries are seeded and logs, telemetry, queues, support views and URL emissions are inspected
*   **Then** no raw factor or recovery material persists outside the chosen ceremony's explicitly authorized protected custody

#### Scenario: MFA factor: Every enabled factor has adverse recovery and downgrade evidence (`BP-BLUEPRINT-0152-R01-AC-001`, `BP-IDENTITY-MFA-001`)
*   **Given** an administrator or operator principal with a provider-owned TOTP factor and a BFF session
*   **When** replay, clock or device change, a stolen enrolment artifact, concurrent setup, a lost response, factor loss, removal and provider outage are exercised before any factor support claim
*   **Then** each case is exercised and its outcome recorded before any factor support claim is made

---

### US-05.5 — Submit one minimum-data application with stable identity

#### Scenario: Application submission: duplicates, malicious files and lost responses create one visible application without leaks (`BP-APPLICATION-SUBMIT-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** the application is submitted with a duplicate identity or contact and a malicious file, is interrupted, or loses its response and is replayed
*   **Then** duplicate identity/contact, malicious files, interruption and lost response create one visible application without exposing existing applicant status

#### Scenario: Application submission: Admissions contact is not an authenticated account or guardian (`BP-BLUEPRINT-0109-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** a prospective contact is saved
*   **Then** no principal, guardian, payer or tenant membership is created until its distinct authorized ceremony occurs

#### Scenario: Application submission: Lead conversion cannot silently create identity or consent (`BP-BLUEPRINT-0192-R03-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** the same approved lead is converted twice with a lost response
*   **Then** one application lineage carries only authorized fields
*   **And** no account, guardian or payer link, follow-up call or marketing consent is inferred

#### Scenario: Application submission: Applications retain distinct versioned review and offer states (`BP-BLUEPRINT-0193-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** a case is submitted, evidence is requested, a decision is made and a response is recorded under the defined state graph
*   **Then** the state graph is respected
*   **And** an expired or withdrawn offer cannot be treated as an accepted application or enrolment

#### Scenario: Application submission: Applicants submit minimum accessible data and usable file references (`BP-BLUEPRINT-0194-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** localized minimum fields for the intended period are submitted with a quarantined or wrong-scope file
*   **Then** the quarantined or wrong-scope attachment is rejected without leaking another application
*   **And** a valid USABLE attachment may proceed

#### Scenario: Application submission: Application validation uses current identity, capacity and evidence versions (`BP-BLUEPRINT-0195-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** capacity or policy changes after submission and duplicate or shared-contact candidates are presented
*   **Then** candidates are not silently merged
*   **And** no decision is made from stale evidence
*   **And** a current scoped review is required

#### Scenario: Application submission: Admission transitions commit required audit and intent atomically (`BP-BLUEPRINT-0200-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** audit or outbox failure is injected at the submission, decision, response and reservation boundaries
*   **Then** reversible state rolls back
*   **And** external partial work remains explicit pending or indeterminate and is never shown as admitted

#### Scenario: Application submission: Applications exclude protected/proxy data without a specific necessity contract (`BP-BLUEPRINT-0201-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** protected or proxy inputs are submitted without field-specific necessity, basis, timing and audience approval
*   **Then** religion, health, ethnicity, family-finance and photograph inputs are absent from intake, the reviewer packet and scoring
*   **And** unknown fields reject safely

#### Scenario: Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths (`BP-BLUEPRINT-0215-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** duplicate contacts, a conflicted reviewer, a revoked relation, a capacity race, an ambiguous payment and an interrupted transfer or batch are constructed
*   **Then** each atomic row needs explicit applicability and evidence, not blanket N/A

#### Scenario: Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal (`BP-BLUEPRINT-0470-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** an application is moved directly from submitted to enrolled using an opaque score
*   **Then** the move is refused
*   **And** the separate human decision, offer and capacity/acceptance transitions are required

#### Scenario: Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps (`BP-BLUEPRINT-0545-R01-AC-001`, `BP-APPLICATION-SUBMIT-001`)
*   **Given** a prospective applicant, minimum localized data for one institution, profile and intended period, and optional file references
*   **When** school admission endpoints are reused for tertiary applications
*   **Then** inquiry, equivalency and waitlist requirements remain open until their own exact criteria are supplied

---

### US-05.6 — Link, unlink and repair provider identities without merging people

#### Scenario: Identity link: proof loss, collisions and session theft never merge two people (`BP-IDENTITY-LINK-AC-001`, `BP-IDENTITY-LINK-001`)
*   **Given** an existing principal, a second approved provider identity and fresh proof
*   **When** the identity is linked after proof loss or replay, for an already-linked subject, in an account collision, or with a stolen session
*   **Then** proof loss/replay, already-linked subject, account collision and session theft fail without merging two people or widening scope

#### Scenario: Identity link: Mistaken identities can be corrected without orphaning authority (`BP-BLUEPRINT-0048-R01-AC-001`, `BP-IDENTITY-LINK-001`)
*   **Given** two people wrongly merged into one principal and an authorized operator who reviews the evidence
*   **When** a mistaken merge of two people is discovered and an authorized reviewer splits it with evidence, then retries the split
*   **Then** a mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing
*   **And** retry cannot duplicate people or silently transfer settled history

#### Scenario: Identity link: Provider subject linking never relies on email equality (`BP-BLUEPRINT-0115-R02-AC-001`, `BP-IDENTITY-LINK-001`)
*   **Given** an existing principal, a second approved provider identity and fresh proof
*   **When** the following case is exercised: Present a verified email equal to another principal's contact with a different provider subject
*   **Then** the system must require explicit linking proof and conflict review, not merge

#### Scenario: Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking (`BP-BLUEPRINT-0453-R02-AC-001`, `BP-IDENTITY-LINK-001`)
*   **Given** an existing principal, a second approved provider identity and fresh proof
*   **When** the following case is exercised: Return identical emails under two distinct provider subjects
*   **Then** no implicit principal merge or school membership is created

#### Scenario: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls (`BP-BLUEPRINT-0454-R01-AC-001`, `BP-IDENTITY-LINK-001`)
*   **Given** an existing principal, a second approved provider identity and fresh proof
*   **When** the following case is exercised: Conflict an identity link, unlink the current provider and simulate outage/compromise
*   **Then** controls stay unavailable until their exact recovery and revocation cases pass

#### Scenario: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls (`BP-BLUEPRINT-0454-FRESH009-AC-001`, `BP-IDENTITY-LINK-001`)
*   **Given** an existing principal, a second approved provider identity and fresh proof
*   **When** the independently approved portal/PWA and native identity ceremonies are exercised
*   **Then** browser-visible state contains no provider token
*   **And** the web exchange is owned by NestJS
*   **And** the native ceremony remains owned by the sole native session authority with its approved provider contract
*   **And** a client cannot switch ceremony or credential mode to borrow another surface's authority

#### Scenario: Identity unlink: last factor, active sessions and compromise follow policy without detaching others (`BP-IDENTITY-UNLINK-AC-001`, `BP-IDENTITY-UNLINK-001`)
*   **Given** a principal with one or more linked provider identities and active sessions
*   **When** a provider identity is removed, including the last factor, during an outage or after compromise
*   **Then** last-factor, active-session, recovery and compromise cases follow approved policy
*   **And** removed credentials cannot authenticate and another person's identity is not detached

#### Scenario: Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls (`BP-BLUEPRINT-0454-R02-AC-001`, `BP-IDENTITY-UNLINK-001`)
*   **Given** a principal with one or more linked provider identities and active sessions
*   **When** the following case is exercised: Conflict an identity link, unlink the current provider and simulate outage/compromise
*   **Then** controls stay unavailable until their exact recovery and revocation cases pass

#### Scenario: Identity repair: a mistaken merge splits with provenance, reassignment and session fencing (`BP-IDENTITY-REPAIR-AC-001`, `BP-IDENTITY-REPAIR-001`)
*   **Given** a mistaken identity merge and an evidence-reviewing authorized operator
*   **When** the merge is split and the operation is retried
*   **Then** a mistaken merge must support evidence-reviewed split with per-record provenance, explicit relationship reassignment and session fencing
*   **And** retry cannot duplicate people or silently transfer settled history

---

### US-05.7 — Authenticate through OAuth or passkey only when the profile approves the ceremony

#### Scenario: OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal (`BP-IDENTITY-OAUTH-AC-001`, `BP-IDENTITY-OAUTH-001`)
*   **Given** one named configured OAuth/OIDC provider and redirect set, enabled by an approved profile
*   **When** the ceremony is run with state, PKCE, nonce, origin, redirect or provider-subject swaps, replay, cancellation or outage
*   **Then** state/PKCE/nonce, provider/account swap, link collision, cancellation, callback replay and outage cannot bind or log in the wrong principal

#### Scenario: OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners (`BP-BLUEPRINT-0101-R01-AC-001`, `BP-IDENTITY-OAUTH-001`)
*   **Given** one named configured OAuth/OIDC provider and redirect set, enabled by an approved profile
*   **When** the browser OAuth state, PKCE or redirect, or the provider subject, is swapped
*   **Then** session creation is denied
*   **And** presence of WebAuthn routes cannot admit an unapproved factor authority

#### Scenario: OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence (`BP-BLUEPRINT-0102-R02-AC-001`, `BP-IDENTITY-OAUTH-001`)
*   **Given** one named configured OAuth/OIDC provider and redirect set, enabled by an approved profile
*   **When** the following case is exercised: Disable one ceremony and invoke it directly
*   **Then** the system must deny without falling back to SMS
*   **And** enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims

#### Scenario: OAuth sign-in: OAuth binds the exact browser, subject and destination (`BP-BLUEPRINT-0114-R01-AC-001`, `BP-IDENTITY-OAUTH-001`)
*   **Given** one named configured OAuth/OIDC provider and redirect set, enabled by an approved profile
*   **When** the following case is exercised: Replay or swap state/nonce/PKCE/code/browser/origin and redirect destination
*   **Then** the system must deny before opaque session creation and never mint a parallel application JWT

#### Scenario: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking (`BP-BLUEPRINT-0453-R01-AC-001`, `BP-IDENTITY-OAUTH-001`)
*   **Given** one named configured OAuth/OIDC provider and redirect set, enabled by an approved profile
*   **When** the following case is exercised: Return identical emails under two distinct provider subjects
*   **Then** no implicit principal merge or school membership is created

#### Scenario: OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA (`BP-BLUEPRINT-0419-FRESH006-AC-001`, `BP-IDENTITY-OAUTH-001`)
*   **Given** one named configured OAuth/OIDC provider and redirect set, enabled by an approved profile
*   **When** a valid surface-specific ceremony is run alongside a wrong issuer or audience, an expired credential, a state/nonce/PKCE/redirect swap and a reused callback
*   **Then** only the valid actor and subject can produce the intended session
*   **And** matching contact text creates no identity link

#### Scenario: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking (`BP-BLUEPRINT-0453-FRESH009-AC-001`, `BP-IDENTITY-OAUTH-001`)
*   **Given** one named configured OAuth/OIDC provider and redirect set, enabled by an approved profile
*   **When** the independently approved portal/PWA and native identity ceremonies are exercised
*   **Then** browser-visible state contains no provider token
*   **And** the web exchange is owned by NestJS
*   **And** the native ceremony remains owned by the sole native session authority with its approved provider contract
*   **And** a client cannot switch ceremony or credential mode to borrow another surface's authority

#### Scenario: Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority (`BP-IDENTITY-PASSKEY-AC-001`, `BP-IDENTITY-PASSKEY-001`)
*   **Given** a passkey ceremony selected by an accepted security decision and enabled by an approved profile
*   **When** a passkey is registered or used with origin, challenge, user-verification, counter, discoverable-credential, device-loss or replay variations
*   **Then** origin/RP, challenge, user-verification, counter/clone, discoverable credential, device loss, replay and recovery cases cannot bypass current account authority

#### Scenario: Passkey: Provider credentials and browser ceremony orchestration have distinct owners (`BP-BLUEPRINT-0101-R02-AC-001`, `BP-IDENTITY-PASSKEY-001`)
*   **Given** a passkey ceremony selected by an accepted security decision and enabled by an approved profile
*   **When** the browser OAuth state, PKCE or redirect, or the provider subject, is swapped
*   **Then** session creation is denied
*   **And** presence of WebAuthn routes cannot admit an unapproved factor authority

#### Scenario: Passkey: Each factor is enabled only with its own adverse and recovery evidence (`BP-BLUEPRINT-0102-R03-AC-001`, `BP-IDENTITY-PASSKEY-001`)
*   **Given** a passkey ceremony selected by an accepted security decision and enabled by an approved profile
*   **When** the following case is exercised: Disable one ceremony and invoke it directly
*   **Then** the system must deny without falling back to SMS
*   **And** enabled ceremony must survive replay/expiry/race/provider-outage cases before support claims

#### Scenario: Passkey: Factor ownership remains explicit and does not create a parallel verifier (`BP-BLUEPRINT-0148-R02-AC-001`, `BP-IDENTITY-PASSKEY-001`)
*   **Given** a passkey ceremony selected by an accepted security decision and enabled by an approved profile
*   **When** the following case is exercised: Attempt a BrightPath TOTP seed/code verifier under current Security §1.6
*   **Then** the system must reject
*   **And** a future alternative must explicitly supersede that rule through accepted design before activation

---

---

## Test Coverage Map

One row per `ac_map` entry of every graph task (anchors are mirrored in `features/anchors/BPA-AUTH-CEREMONIES.json`). `SPEC-CASE requirement-trace` is the only anchor kind allowed for the D1 specification task. Every D2-D5 anchor names a new test case that proves the whole criterion; the existing specs in the declared files cover legacy behaviour and, at most, fragments of a criterion, so none is reused as an anchor. Test name convention: `describe("<FID> <Dn>")` + `it("<AC id>: <scenario title>")`.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Application submission: duplicates, malicious files and lost responses create one visible application without leaks | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-APPLICATION-SUBMIT-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Admissions contact is not an authenticated account or guardian | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0109-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Lead conversion cannot silently create identity or consent | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0192-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Applications retain distinct versioned review and offer states | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0193-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Applicants submit minimum accessible data and usable file references | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0194-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Application validation uses current identity, capacity and evidence versions | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0195-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Admission transitions commit required audit and intent atomically | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0200-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Applications exclude protected/proxy data without a specific necessity contract | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0201-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0215-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0470-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D1 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0545-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Authority separation: a valid provider subject with no live capability gets no business access | D1 | `BP-BLUEPRINT-0100-001` | `BP-BLUEPRINT-0100-AC-001` | `SPEC-CASE requirement-trace` |
| Identity link: proof loss, collisions and session theft never merge two people | D1 | `BP-IDENTITY-LINK-001` | `BP-IDENTITY-LINK-AC-001` | `SPEC-CASE requirement-trace` |
| Identity link: Mistaken identities can be corrected without orphaning authority | D1 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0048-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Identity link: Provider subject linking never relies on email equality | D1 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0115-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D1 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0453-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D1 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D1 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-FRESH009-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation | D1 | `BP-IDENTITY-MFA-001` | `BP-IDENTITY-MFA-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Provider credentials and browser ceremony orchestration have distinct owners | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0101-R03-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Each factor is enabled only with its own adverse and recovery evidence | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0102-R04-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0144-R02-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Factor ownership remains explicit and does not create a parallel verifier | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0148-R01-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Factor loss cannot silently downgrade assurance | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0149-R01-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Factor changes bind fresh intent to the current principal/session | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0150-R01-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Secrets stay out of generic records, diagnostics and disclosures | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0151-R01-AC-001` | `SPEC-CASE requirement-trace` |
| MFA factor: Every enabled factor has adverse recovery and downgrade evidence | D1 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0152-R01-AC-001` | `SPEC-CASE requirement-trace` |
| OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal | D1 | `BP-IDENTITY-OAUTH-001` | `BP-IDENTITY-OAUTH-AC-001` | `SPEC-CASE requirement-trace` |
| OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners | D1 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0101-R01-AC-001` | `SPEC-CASE requirement-trace` |
| OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence | D1 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0102-R02-AC-001` | `SPEC-CASE requirement-trace` |
| OAuth sign-in: OAuth binds the exact browser, subject and destination | D1 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0114-R01-AC-001` | `SPEC-CASE requirement-trace` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D1 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-R01-AC-001` | `SPEC-CASE requirement-trace` |
| OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA | D1 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0419-FRESH006-AC-001` | `SPEC-CASE requirement-trace` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D1 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-FRESH009-AC-001` | `SPEC-CASE requirement-trace` |
| Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority | D1 | `BP-IDENTITY-PASSKEY-001` | `BP-IDENTITY-PASSKEY-AC-001` | `SPEC-CASE requirement-trace` |
| Passkey: Provider credentials and browser ceremony orchestration have distinct owners | D1 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0101-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Passkey: Each factor is enabled only with its own adverse and recovery evidence | D1 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0102-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Passkey: Factor ownership remains explicit and does not create a parallel verifier | D1 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0148-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-IDENTITY-PASSWORD-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: BrightPath does not become a parallel provider-secret authority | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0042-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: Each factor is enabled only with its own adverse and recovery evidence | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0102-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: Approved credential ceremonies bind identity without exposing secrets | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0104-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: Anti-abuse controls protect shared networks without enumerating identities | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0113-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: Provider password custody stays outside generic BrightPath users data | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0143-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0144-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Password sign-in: Password handling is usable and resists unsafe local rules | D1 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0145-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-IDENTITY-RECOVERY-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: Each factor is enabled only with its own adverse and recovery evidence | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0102-R05-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: Anti-abuse controls protect shared networks without enumerating identities | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0113-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: Failed ceremonies have explicit safe recovery | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0116-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: Provider password custody stays outside generic BrightPath users data | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0143-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: Recovery cannot enumerate accounts or bind the wrong subject | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0146-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: Password recovery produces a coherent session transition | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0147-R01-AC-001` | `SPEC-CASE requirement-trace` |
| Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D1 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0454-R03-AC-001` | `SPEC-CASE requirement-trace` |
| Identity repair: a mistaken merge splits with provenance, reassignment and session fencing | D1 | `BP-IDENTITY-REPAIR-001` | `BP-IDENTITY-REPAIR-AC-001` | `SPEC-CASE requirement-trace` |
| Identity unlink: last factor, active sessions and compromise follow policy without detaching others | D1 | `BP-IDENTITY-UNLINK-001` | `BP-IDENTITY-UNLINK-AC-001` | `SPEC-CASE requirement-trace` |
| Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D1 | `BP-IDENTITY-UNLINK-001` | `BP-BLUEPRINT-0454-R02-AC-001` | `SPEC-CASE requirement-trace` |
| Application submission: duplicates, malicious files and lost responses create one visible application without leaks | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-APPLICATION-SUBMIT-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-APPLICATION-SUBMIT-AC-001: Application submission: duplicates, malicious files and lost responses create one visible application without leaks` |
| Application submission: Admissions contact is not an authenticated account or guardian | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0109-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0109-R01-AC-001: Application submission: Admissions contact is not an authenticated account or guardian` |
| Application submission: Lead conversion cannot silently create identity or consent | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0192-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0192-R03-AC-001: Application submission: Lead conversion cannot silently create identity or consent` |
| Application submission: Applications retain distinct versioned review and offer states | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0193-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0193-R01-AC-001: Application submission: Applications retain distinct versioned review and offer states` |
| Application submission: Applicants submit minimum accessible data and usable file references | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0194-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0194-R01-AC-001: Application submission: Applicants submit minimum accessible data and usable file references` |
| Application submission: Application validation uses current identity, capacity and evidence versions | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0195-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0195-R01-AC-001: Application submission: Application validation uses current identity, capacity and evidence versions` |
| Application submission: Admission transitions commit required audit and intent atomically | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0200-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0200-R01-AC-001: Application submission: Admission transitions commit required audit and intent atomically` |
| Application submission: Applications exclude protected/proxy data without a specific necessity contract | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0201-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0201-R01-AC-001: Application submission: Applications exclude protected/proxy data without a specific necessity contract` |
| Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0215-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0215-R01-AC-001: Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths` |
| Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0470-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0470-R01-AC-001: Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D2 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0545-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0545-R01-AC-001: Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Authority separation: a valid provider subject with no live capability gets no business access | D2 | `BP-BLUEPRINT-0100-001` | `BP-BLUEPRINT-0100-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0100-AC-001: Authority separation: a valid provider subject with no live capability gets no business access` |
| Identity link: proof loss, collisions and session theft never merge two people | D2 | `BP-IDENTITY-LINK-001` | `BP-IDENTITY-LINK-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-LINK-AC-001: Identity link: proof loss, collisions and session theft never merge two people` |
| Identity link: Mistaken identities can be corrected without orphaning authority | D2 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0048-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0048-R01-AC-001: Identity link: Mistaken identities can be corrected without orphaning authority` |
| Identity link: Provider subject linking never relies on email equality | D2 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0115-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0115-R02-AC-001: Identity link: Provider subject linking never relies on email equality` |
| Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D2 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0453-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0453-R02-AC-001: Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D2 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0454-R01-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D2 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-FRESH009-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0454-FRESH009-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation | D2 | `BP-IDENTITY-MFA-001` | `BP-IDENTITY-MFA-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation` |
| MFA factor: Provider credentials and browser ceremony orchestration have distinct owners | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0101-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners` |
| MFA factor: Each factor is enabled only with its own adverse and recovery evidence | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0102-R04-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0102-R04-AC-001: MFA factor: Each factor is enabled only with its own adverse and recovery evidence` |
| MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0144-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0144-R02-AC-001: MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| MFA factor: Factor ownership remains explicit and does not create a parallel verifier | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0148-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0148-R01-AC-001: MFA factor: Factor ownership remains explicit and does not create a parallel verifier` |
| MFA factor: Factor loss cannot silently downgrade assurance | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0149-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance` |
| MFA factor: Factor changes bind fresh intent to the current principal/session | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0150-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session` |
| MFA factor: Secrets stay out of generic records, diagnostics and disclosures | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0151-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0151-R01-AC-001: MFA factor: Secrets stay out of generic records, diagnostics and disclosures` |
| MFA factor: Every enabled factor has adverse recovery and downgrade evidence | D2 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0152-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0152-R01-AC-001: MFA factor: Every enabled factor has adverse recovery and downgrade evidence` |
| OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal | D2 | `BP-IDENTITY-OAUTH-001` | `BP-IDENTITY-OAUTH-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-OAUTH-AC-001: OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal` |
| OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners | D2 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0101-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0101-R01-AC-001: OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners` |
| OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence | D2 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0102-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0102-R02-AC-001: OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| OAuth sign-in: OAuth binds the exact browser, subject and destination | D2 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0114-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0114-R01-AC-001: OAuth sign-in: OAuth binds the exact browser, subject and destination` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D2 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0453-R01-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA | D2 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0419-FRESH006-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0419-FRESH006-AC-001: OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D2 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-FRESH009-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0453-FRESH009-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority | D2 | `BP-IDENTITY-PASSKEY-001` | `BP-IDENTITY-PASSKEY-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-PASSKEY-AC-001: Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority` |
| Passkey: Provider credentials and browser ceremony orchestration have distinct owners | D2 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0101-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0101-R02-AC-001: Passkey: Provider credentials and browser ceremony orchestration have distinct owners` |
| Passkey: Each factor is enabled only with its own adverse and recovery evidence | D2 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0102-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0102-R03-AC-001: Passkey: Each factor is enabled only with its own adverse and recovery evidence` |
| Passkey: Factor ownership remains explicit and does not create a parallel verifier | D2 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0148-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0148-R02-AC-001: Passkey: Factor ownership remains explicit and does not create a parallel verifier` |
| Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-IDENTITY-PASSWORD-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage` |
| Password sign-in: BrightPath does not become a parallel provider-secret authority | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0042-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0042-R01-AC-001: Password sign-in: BrightPath does not become a parallel provider-secret authority` |
| Password sign-in: Each factor is enabled only with its own adverse and recovery evidence | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0102-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0102-R01-AC-001: Password sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| Password sign-in: Approved credential ceremonies bind identity without exposing secrets | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0104-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0104-R01-AC-001: Password sign-in: Approved credential ceremonies bind identity without exposing secrets` |
| Password sign-in: Anti-abuse controls protect shared networks without enumerating identities | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0113-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0113-R02-AC-001: Password sign-in: Anti-abuse controls protect shared networks without enumerating identities` |
| Password sign-in: Provider password custody stays outside generic BrightPath users data | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0143-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0143-R01-AC-001: Password sign-in: Provider password custody stays outside generic BrightPath users data` |
| Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0144-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0144-R01-AC-001: Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| Password sign-in: Password handling is usable and resists unsafe local rules | D2 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0145-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules` |
| Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-IDENTITY-RECOVERY-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account` |
| Recovery: Each factor is enabled only with its own adverse and recovery evidence | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0102-R05-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0102-R05-AC-001: Recovery: Each factor is enabled only with its own adverse and recovery evidence` |
| Recovery: Anti-abuse controls protect shared networks without enumerating identities | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0113-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0113-R01-AC-001: Recovery: Anti-abuse controls protect shared networks without enumerating identities` |
| Recovery: Failed ceremonies have explicit safe recovery | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0116-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery` |
| Recovery: Provider password custody stays outside generic BrightPath users data | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0143-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0143-R02-AC-001: Recovery: Provider password custody stays outside generic BrightPath users data` |
| Recovery: Recovery cannot enumerate accounts or bind the wrong subject | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0146-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject` |
| Recovery: Password recovery produces a coherent session transition | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0147-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition` |
| Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D2 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0454-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0454-R03-AC-001: Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity repair: a mistaken merge splits with provenance, reassignment and session fencing | D2 | `BP-IDENTITY-REPAIR-001` | `BP-IDENTITY-REPAIR-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-REPAIR-AC-001: Identity repair: a mistaken merge splits with provenance, reassignment and session fencing` |
| Identity unlink: last factor, active sessions and compromise follow policy without detaching others | D2 | `BP-IDENTITY-UNLINK-001` | `BP-IDENTITY-UNLINK-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-IDENTITY-UNLINK-AC-001: Identity unlink: last factor, active sessions and compromise follow policy without detaching others` |
| Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D2 | `BP-IDENTITY-UNLINK-001` | `BP-BLUEPRINT-0454-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-policy-helper.spec.ts::BPA-AUTH-CEREMONIES D2 BP-BLUEPRINT-0454-R02-AC-001: Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Application submission: duplicates, malicious files and lost responses create one visible application without leaks | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-APPLICATION-SUBMIT-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-APPLICATION-SUBMIT-AC-001: Application submission: duplicates, malicious files and lost responses create one visible application without leaks` |
| Application submission: Admissions contact is not an authenticated account or guardian | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0109-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0109-R01-AC-001: Application submission: Admissions contact is not an authenticated account or guardian` |
| Application submission: Lead conversion cannot silently create identity or consent | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0192-R03-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0192-R03-AC-001: Application submission: Lead conversion cannot silently create identity or consent` |
| Application submission: Applications retain distinct versioned review and offer states | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0193-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0193-R01-AC-001: Application submission: Applications retain distinct versioned review and offer states` |
| Application submission: Applicants submit minimum accessible data and usable file references | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0194-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0194-R01-AC-001: Application submission: Applicants submit minimum accessible data and usable file references` |
| Application submission: Application validation uses current identity, capacity and evidence versions | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0195-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0195-R01-AC-001: Application submission: Application validation uses current identity, capacity and evidence versions` |
| Application submission: Admission transitions commit required audit and intent atomically | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0200-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0200-R01-AC-001: Application submission: Admission transitions commit required audit and intent atomically` |
| Application submission: Applications exclude protected/proxy data without a specific necessity contract | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0201-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0201-R01-AC-001: Application submission: Applications exclude protected/proxy data without a specific necessity contract` |
| Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0215-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0215-R01-AC-001: Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths` |
| Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0470-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0470-R01-AC-001: Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D3 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0545-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0545-R01-AC-001: Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Authority separation: a valid provider subject with no live capability gets no business access | D3 | `BP-BLUEPRINT-0100-001` | `BP-BLUEPRINT-0100-AC-001` | `JEST-CASE backend/src/auth/supabase.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0100-AC-001: Authority separation: a valid provider subject with no live capability gets no business access` |
| Identity link: proof loss, collisions and session theft never merge two people | D3 | `BP-IDENTITY-LINK-001` | `BP-IDENTITY-LINK-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-LINK-AC-001: Identity link: proof loss, collisions and session theft never merge two people` |
| Identity link: Mistaken identities can be corrected without orphaning authority | D3 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0048-R01-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0048-R01-AC-001: Identity link: Mistaken identities can be corrected without orphaning authority` |
| Identity link: Provider subject linking never relies on email equality | D3 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0115-R02-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0115-R02-AC-001: Identity link: Provider subject linking never relies on email equality` |
| Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D3 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0453-R02-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0453-R02-AC-001: Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D3 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-R01-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0454-R01-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D3 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-FRESH009-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0454-FRESH009-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation | D3 | `BP-IDENTITY-MFA-001` | `BP-IDENTITY-MFA-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation` |
| MFA factor: Provider credentials and browser ceremony orchestration have distinct owners | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0101-R03-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners` |
| MFA factor: Each factor is enabled only with its own adverse and recovery evidence | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0102-R04-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0102-R04-AC-001: MFA factor: Each factor is enabled only with its own adverse and recovery evidence` |
| MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0144-R02-AC-001` | `JEST-CASE backend/src/auth/auth-credential-material-inventory.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0144-R02-AC-001: MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| MFA factor: Factor ownership remains explicit and does not create a parallel verifier | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0148-R01-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0148-R01-AC-001: MFA factor: Factor ownership remains explicit and does not create a parallel verifier` |
| MFA factor: Factor loss cannot silently downgrade assurance | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0149-R01-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance` |
| MFA factor: Factor changes bind fresh intent to the current principal/session | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0150-R01-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session` |
| MFA factor: Secrets stay out of generic records, diagnostics and disclosures | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0151-R01-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0151-R01-AC-001: MFA factor: Secrets stay out of generic records, diagnostics and disclosures` |
| MFA factor: Every enabled factor has adverse recovery and downgrade evidence | D3 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0152-R01-AC-001` | `JEST-CASE backend/src/auth/mfa-policy.guard.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0152-R01-AC-001: MFA factor: Every enabled factor has adverse recovery and downgrade evidence` |
| OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal | D3 | `BP-IDENTITY-OAUTH-001` | `BP-IDENTITY-OAUTH-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-OAUTH-AC-001: OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal` |
| OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners | D3 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0101-R01-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0101-R01-AC-001: OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners` |
| OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence | D3 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0102-R02-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0102-R02-AC-001: OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| OAuth sign-in: OAuth binds the exact browser, subject and destination | D3 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0114-R01-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0114-R01-AC-001: OAuth sign-in: OAuth binds the exact browser, subject and destination` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D3 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-R01-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0453-R01-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA | D3 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0419-FRESH006-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0419-FRESH006-AC-001: OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D3 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-FRESH009-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0453-FRESH009-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority | D3 | `BP-IDENTITY-PASSKEY-001` | `BP-IDENTITY-PASSKEY-AC-001` | `JEST-CASE backend/src/auth/passkey-ceremony-commit.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-PASSKEY-AC-001: Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority` |
| Passkey: Provider credentials and browser ceremony orchestration have distinct owners | D3 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0101-R02-AC-001` | `JEST-CASE backend/src/auth/passkey-ceremony-commit.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0101-R02-AC-001: Passkey: Provider credentials and browser ceremony orchestration have distinct owners` |
| Passkey: Each factor is enabled only with its own adverse and recovery evidence | D3 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0102-R03-AC-001` | `JEST-CASE backend/src/auth/passkey-ceremony-commit.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0102-R03-AC-001: Passkey: Each factor is enabled only with its own adverse and recovery evidence` |
| Passkey: Factor ownership remains explicit and does not create a parallel verifier | D3 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0148-R02-AC-001` | `JEST-CASE backend/src/auth/passkey-ceremony-commit.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0148-R02-AC-001: Passkey: Factor ownership remains explicit and does not create a parallel verifier` |
| Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-IDENTITY-PASSWORD-AC-001` | `JEST-CASE backend/src/auth/password-policy.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage` |
| Password sign-in: BrightPath does not become a parallel provider-secret authority | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0042-R01-AC-001` | `JEST-CASE backend/src/auth/auth-credential-material-inventory.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0042-R01-AC-001: Password sign-in: BrightPath does not become a parallel provider-secret authority` |
| Password sign-in: Each factor is enabled only with its own adverse and recovery evidence | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0102-R01-AC-001` | `JEST-CASE backend/src/auth/password-policy.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0102-R01-AC-001: Password sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| Password sign-in: Approved credential ceremonies bind identity without exposing secrets | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0104-R01-AC-001` | `JEST-CASE backend/src/auth/password-policy.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0104-R01-AC-001: Password sign-in: Approved credential ceremonies bind identity without exposing secrets` |
| Password sign-in: Anti-abuse controls protect shared networks without enumerating identities | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0113-R02-AC-001` | `JEST-CASE backend/src/auth/password-policy.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0113-R02-AC-001: Password sign-in: Anti-abuse controls protect shared networks without enumerating identities` |
| Password sign-in: Provider password custody stays outside generic BrightPath users data | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0143-R01-AC-001` | `JEST-CASE backend/src/auth/bff-provider-exchange.helper.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0143-R01-AC-001: Password sign-in: Provider password custody stays outside generic BrightPath users data` |
| Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0144-R01-AC-001` | `JEST-CASE backend/src/auth/auth-credential-material-inventory.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0144-R01-AC-001: Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| Password sign-in: Password handling is usable and resists unsafe local rules | D3 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0145-R01-AC-001` | `JEST-CASE backend/src/auth/password-policy.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules` |
| Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-IDENTITY-RECOVERY-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account` |
| Recovery: Each factor is enabled only with its own adverse and recovery evidence | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0102-R05-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0102-R05-AC-001: Recovery: Each factor is enabled only with its own adverse and recovery evidence` |
| Recovery: Anti-abuse controls protect shared networks without enumerating identities | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0113-R01-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0113-R01-AC-001: Recovery: Anti-abuse controls protect shared networks without enumerating identities` |
| Recovery: Failed ceremonies have explicit safe recovery | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0116-R01-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery` |
| Recovery: Provider password custody stays outside generic BrightPath users data | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0143-R02-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0143-R02-AC-001: Recovery: Provider password custody stays outside generic BrightPath users data` |
| Recovery: Recovery cannot enumerate accounts or bind the wrong subject | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0146-R01-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject` |
| Recovery: Password recovery produces a coherent session transition | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0147-R01-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition` |
| Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D3 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0454-R03-AC-001` | `JEST-CASE backend/src/auth/auth-verification.service.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0454-R03-AC-001: Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity repair: a mistaken merge splits with provenance, reassignment and session fencing | D3 | `BP-IDENTITY-REPAIR-001` | `BP-IDENTITY-REPAIR-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-REPAIR-AC-001: Identity repair: a mistaken merge splits with provenance, reassignment and session fencing` |
| Identity unlink: last factor, active sessions and compromise follow policy without detaching others | D3 | `BP-IDENTITY-UNLINK-001` | `BP-IDENTITY-UNLINK-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-IDENTITY-UNLINK-AC-001: Identity unlink: last factor, active sessions and compromise follow policy without detaching others` |
| Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D3 | `BP-IDENTITY-UNLINK-001` | `BP-BLUEPRINT-0454-R02-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D3 BP-BLUEPRINT-0454-R02-AC-001: Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Application submission: duplicates, malicious files and lost responses create one visible application without leaks | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-APPLICATION-SUBMIT-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-APPLICATION-SUBMIT-AC-001: Application submission: duplicates, malicious files and lost responses create one visible application without leaks` |
| Application submission: Admissions contact is not an authenticated account or guardian | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0109-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0109-R01-AC-001: Application submission: Admissions contact is not an authenticated account or guardian` |
| Application submission: Lead conversion cannot silently create identity or consent | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0192-R03-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0192-R03-AC-001: Application submission: Lead conversion cannot silently create identity or consent` |
| Application submission: Applications retain distinct versioned review and offer states | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0193-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0193-R01-AC-001: Application submission: Applications retain distinct versioned review and offer states` |
| Application submission: Applicants submit minimum accessible data and usable file references | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0194-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0194-R01-AC-001: Application submission: Applicants submit minimum accessible data and usable file references` |
| Application submission: Application validation uses current identity, capacity and evidence versions | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0195-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0195-R01-AC-001: Application submission: Application validation uses current identity, capacity and evidence versions` |
| Application submission: Admission transitions commit required audit and intent atomically | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0200-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0200-R01-AC-001: Application submission: Admission transitions commit required audit and intent atomically` |
| Application submission: Applications exclude protected/proxy data without a specific necessity contract | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0201-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0201-R01-AC-001: Application submission: Applications exclude protected/proxy data without a specific necessity contract` |
| Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0215-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0215-R01-AC-001: Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths` |
| Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0470-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0470-R01-AC-001: Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D4 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0545-R01-AC-001` | `JEST-CASE backend/src/auth/application-submission.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0545-R01-AC-001: Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Authority separation: a valid provider subject with no live capability gets no business access | D4 | `BP-BLUEPRINT-0100-001` | `BP-BLUEPRINT-0100-AC-001` | `JEST-CASE backend/src/auth/auth.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0100-AC-001: Authority separation: a valid provider subject with no live capability gets no business access` |
| Identity link: proof loss, collisions and session theft never merge two people | D4 | `BP-IDENTITY-LINK-001` | `BP-IDENTITY-LINK-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-LINK-AC-001: Identity link: proof loss, collisions and session theft never merge two people` |
| Identity link: Mistaken identities can be corrected without orphaning authority | D4 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0048-R01-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0048-R01-AC-001: Identity link: Mistaken identities can be corrected without orphaning authority` |
| Identity link: Provider subject linking never relies on email equality | D4 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0115-R02-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0115-R02-AC-001: Identity link: Provider subject linking never relies on email equality` |
| Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D4 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0453-R02-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0453-R02-AC-001: Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D4 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-R01-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0454-R01-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D4 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-FRESH009-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0454-FRESH009-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation | D4 | `BP-IDENTITY-MFA-001` | `BP-IDENTITY-MFA-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-mfa-totp.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation` |
| MFA factor: Provider credentials and browser ceremony orchestration have distinct owners | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0101-R03-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-mfa-totp.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners` |
| MFA factor: Each factor is enabled only with its own adverse and recovery evidence | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0102-R04-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0102-R04-AC-001: MFA factor: Each factor is enabled only with its own adverse and recovery evidence` |
| MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0144-R02-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0144-R02-AC-001: MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| MFA factor: Factor ownership remains explicit and does not create a parallel verifier | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0148-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0148-R01-AC-001: MFA factor: Factor ownership remains explicit and does not create a parallel verifier` |
| MFA factor: Factor loss cannot silently downgrade assurance | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0149-R01-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-mfa-totp.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance` |
| MFA factor: Factor changes bind fresh intent to the current principal/session | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0150-R01-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-mfa-totp.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session` |
| MFA factor: Secrets stay out of generic records, diagnostics and disclosures | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0151-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0151-R01-AC-001: MFA factor: Secrets stay out of generic records, diagnostics and disclosures` |
| MFA factor: Every enabled factor has adverse recovery and downgrade evidence | D4 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0152-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0152-R01-AC-001: MFA factor: Every enabled factor has adverse recovery and downgrade evidence` |
| OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal | D4 | `BP-IDENTITY-OAUTH-001` | `BP-IDENTITY-OAUTH-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-OAUTH-AC-001: OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal` |
| OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners | D4 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0101-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0101-R01-AC-001: OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners` |
| OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence | D4 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0102-R02-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0102-R02-AC-001: OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| OAuth sign-in: OAuth binds the exact browser, subject and destination | D4 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0114-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0114-R01-AC-001: OAuth sign-in: OAuth binds the exact browser, subject and destination` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D4 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0453-R01-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA | D4 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0419-FRESH006-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0419-FRESH006-AC-001: OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D4 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-FRESH009-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0453-FRESH009-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority | D4 | `BP-IDENTITY-PASSKEY-001` | `BP-IDENTITY-PASSKEY-AC-001` | `JEST-CASE backend/src/auth/passkey.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-PASSKEY-AC-001: Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority` |
| Passkey: Provider credentials and browser ceremony orchestration have distinct owners | D4 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0101-R02-AC-001` | `JEST-CASE backend/src/auth/passkey.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0101-R02-AC-001: Passkey: Provider credentials and browser ceremony orchestration have distinct owners` |
| Passkey: Each factor is enabled only with its own adverse and recovery evidence | D4 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0102-R03-AC-001` | `JEST-CASE backend/src/auth/passkey.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0102-R03-AC-001: Passkey: Each factor is enabled only with its own adverse and recovery evidence` |
| Passkey: Factor ownership remains explicit and does not create a parallel verifier | D4 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0148-R02-AC-001` | `JEST-CASE backend/src/auth/passkey.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0148-R02-AC-001: Passkey: Factor ownership remains explicit and does not create a parallel verifier` |
| Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-IDENTITY-PASSWORD-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-password-signin.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage` |
| Password sign-in: BrightPath does not become a parallel provider-secret authority | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0042-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0042-R01-AC-001: Password sign-in: BrightPath does not become a parallel provider-secret authority` |
| Password sign-in: Each factor is enabled only with its own adverse and recovery evidence | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0102-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0102-R01-AC-001: Password sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| Password sign-in: Approved credential ceremonies bind identity without exposing secrets | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0104-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0104-R01-AC-001: Password sign-in: Approved credential ceremonies bind identity without exposing secrets` |
| Password sign-in: Anti-abuse controls protect shared networks without enumerating identities | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0113-R02-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0113-R02-AC-001: Password sign-in: Anti-abuse controls protect shared networks without enumerating identities` |
| Password sign-in: Provider password custody stays outside generic BrightPath users data | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0143-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0143-R01-AC-001: Password sign-in: Provider password custody stays outside generic BrightPath users data` |
| Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0144-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0144-R01-AC-001: Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| Password sign-in: Password handling is usable and resists unsafe local rules | D4 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0145-R01-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-password-signin.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules` |
| Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-IDENTITY-RECOVERY-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-recovery.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account` |
| Recovery: Each factor is enabled only with its own adverse and recovery evidence | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0102-R05-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0102-R05-AC-001: Recovery: Each factor is enabled only with its own adverse and recovery evidence` |
| Recovery: Anti-abuse controls protect shared networks without enumerating identities | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0113-R01-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0113-R01-AC-001: Recovery: Anti-abuse controls protect shared networks without enumerating identities` |
| Recovery: Failed ceremonies have explicit safe recovery | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0116-R01-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-recovery.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery` |
| Recovery: Provider password custody stays outside generic BrightPath users data | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0143-R02-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0143-R02-AC-001: Recovery: Provider password custody stays outside generic BrightPath users data` |
| Recovery: Recovery cannot enumerate accounts or bind the wrong subject | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0146-R01-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-recovery.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject` |
| Recovery: Password recovery produces a coherent session transition | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0147-R01-AC-001` | `PLAYWRIGHT-CASE apps/portal/e2e/auth-recovery.spec.ts::chromium::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition` |
| Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D4 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0454-R03-AC-001` | `JEST-CASE backend/src/auth/auth.integration.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0454-R03-AC-001: Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity repair: a mistaken merge splits with provenance, reassignment and session fencing | D4 | `BP-IDENTITY-REPAIR-001` | `BP-IDENTITY-REPAIR-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-REPAIR-AC-001: Identity repair: a mistaken merge splits with provenance, reassignment and session fencing` |
| Identity unlink: last factor, active sessions and compromise follow policy without detaching others | D4 | `BP-IDENTITY-UNLINK-001` | `BP-IDENTITY-UNLINK-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-IDENTITY-UNLINK-AC-001: Identity unlink: last factor, active sessions and compromise follow policy without detaching others` |
| Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D4 | `BP-IDENTITY-UNLINK-001` | `BP-BLUEPRINT-0454-R02-AC-001` | `JEST-CASE backend/src/auth/auth-identity.controller.spec.ts::BPA-AUTH-CEREMONIES D4 BP-BLUEPRINT-0454-R02-AC-001: Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Application submission: duplicates, malicious files and lost responses create one visible application without leaks | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-APPLICATION-SUBMIT-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-APPLICATION-SUBMIT-AC-001: Application submission: duplicates, malicious files and lost responses create one visible application without leaks` |
| Application submission: Admissions contact is not an authenticated account or guardian | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0109-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0109-R01-AC-001: Application submission: Admissions contact is not an authenticated account or guardian` |
| Application submission: Lead conversion cannot silently create identity or consent | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0192-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0192-R03-AC-001: Application submission: Lead conversion cannot silently create identity or consent` |
| Application submission: Applications retain distinct versioned review and offer states | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0193-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0193-R01-AC-001: Application submission: Applications retain distinct versioned review and offer states` |
| Application submission: Applicants submit minimum accessible data and usable file references | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0194-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0194-R01-AC-001: Application submission: Applicants submit minimum accessible data and usable file references` |
| Application submission: Application validation uses current identity, capacity and evidence versions | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0195-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0195-R01-AC-001: Application submission: Application validation uses current identity, capacity and evidence versions` |
| Application submission: Admission transitions commit required audit and intent atomically | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0200-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0200-R01-AC-001: Application submission: Admission transitions commit required audit and intent atomically` |
| Application submission: Applications exclude protected/proxy data without a specific necessity contract | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0201-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0201-R01-AC-001: Application submission: Applications exclude protected/proxy data without a specific necessity contract` |
| Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0215-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0215-R01-AC-001: Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths` |
| Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0470-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0470-R01-AC-001: Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal` |
| Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps | D5 | `BP-APPLICATION-SUBMIT-001` | `BP-BLUEPRINT-0545-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0545-R01-AC-001: Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps` |
| Authority separation: a valid provider subject with no live capability gets no business access | D5 | `BP-BLUEPRINT-0100-001` | `BP-BLUEPRINT-0100-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0100-AC-001: Authority separation: a valid provider subject with no live capability gets no business access` |
| Identity link: proof loss, collisions and session theft never merge two people | D5 | `BP-IDENTITY-LINK-001` | `BP-IDENTITY-LINK-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-LINK-AC-001: Identity link: proof loss, collisions and session theft never merge two people` |
| Identity link: Mistaken identities can be corrected without orphaning authority | D5 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0048-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0048-R01-AC-001: Identity link: Mistaken identities can be corrected without orphaning authority` |
| Identity link: Provider subject linking never relies on email equality | D5 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0115-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0115-R02-AC-001: Identity link: Provider subject linking never relies on email equality` |
| Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D5 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0453-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0453-R02-AC-001: Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D5 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0454-R01-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D5 | `BP-IDENTITY-LINK-001` | `BP-BLUEPRINT-0454-FRESH009-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0454-FRESH009-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation | D5 | `BP-IDENTITY-MFA-001` | `BP-IDENTITY-MFA-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation` |
| MFA factor: Provider credentials and browser ceremony orchestration have distinct owners | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0101-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners` |
| MFA factor: Each factor is enabled only with its own adverse and recovery evidence | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0102-R04-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0102-R04-AC-001: MFA factor: Each factor is enabled only with its own adverse and recovery evidence` |
| MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0144-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0144-R02-AC-001: MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| MFA factor: Factor ownership remains explicit and does not create a parallel verifier | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0148-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0148-R01-AC-001: MFA factor: Factor ownership remains explicit and does not create a parallel verifier` |
| MFA factor: Factor loss cannot silently downgrade assurance | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0149-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance` |
| MFA factor: Factor changes bind fresh intent to the current principal/session | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0150-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session` |
| MFA factor: Secrets stay out of generic records, diagnostics and disclosures | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0151-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0151-R01-AC-001: MFA factor: Secrets stay out of generic records, diagnostics and disclosures` |
| MFA factor: Every enabled factor has adverse recovery and downgrade evidence | D5 | `BP-IDENTITY-MFA-001` | `BP-BLUEPRINT-0152-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0152-R01-AC-001: MFA factor: Every enabled factor has adverse recovery and downgrade evidence` |
| OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal | D5 | `BP-IDENTITY-OAUTH-001` | `BP-IDENTITY-OAUTH-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-OAUTH-AC-001: OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal` |
| OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners | D5 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0101-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0101-R01-AC-001: OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners` |
| OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence | D5 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0102-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0102-R02-AC-001: OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| OAuth sign-in: OAuth binds the exact browser, subject and destination | D5 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0114-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0114-R01-AC-001: OAuth sign-in: OAuth binds the exact browser, subject and destination` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D5 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0453-R01-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA | D5 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0419-FRESH006-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0419-FRESH006-AC-001: OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA` |
| OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking | D5 | `BP-IDENTITY-OAUTH-001` | `BP-BLUEPRINT-0453-FRESH009-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0453-FRESH009-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking` |
| Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority | D5 | `BP-IDENTITY-PASSKEY-001` | `BP-IDENTITY-PASSKEY-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-PASSKEY-AC-001: Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority` |
| Passkey: Provider credentials and browser ceremony orchestration have distinct owners | D5 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0101-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0101-R02-AC-001: Passkey: Provider credentials and browser ceremony orchestration have distinct owners` |
| Passkey: Each factor is enabled only with its own adverse and recovery evidence | D5 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0102-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0102-R03-AC-001: Passkey: Each factor is enabled only with its own adverse and recovery evidence` |
| Passkey: Factor ownership remains explicit and does not create a parallel verifier | D5 | `BP-IDENTITY-PASSKEY-001` | `BP-BLUEPRINT-0148-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0148-R02-AC-001: Passkey: Factor ownership remains explicit and does not create a parallel verifier` |
| Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-IDENTITY-PASSWORD-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage` |
| Password sign-in: BrightPath does not become a parallel provider-secret authority | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0042-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0042-R01-AC-001: Password sign-in: BrightPath does not become a parallel provider-secret authority` |
| Password sign-in: Each factor is enabled only with its own adverse and recovery evidence | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0102-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0102-R01-AC-001: Password sign-in: Each factor is enabled only with its own adverse and recovery evidence` |
| Password sign-in: Approved credential ceremonies bind identity without exposing secrets | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0104-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0104-R01-AC-001: Password sign-in: Approved credential ceremonies bind identity without exposing secrets` |
| Password sign-in: Anti-abuse controls protect shared networks without enumerating identities | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0113-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0113-R02-AC-001: Password sign-in: Anti-abuse controls protect shared networks without enumerating identities` |
| Password sign-in: Provider password custody stays outside generic BrightPath users data | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0143-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0143-R01-AC-001: Password sign-in: Provider password custody stays outside generic BrightPath users data` |
| Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0144-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0144-R01-AC-001: Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets` |
| Password sign-in: Password handling is usable and resists unsafe local rules | D5 | `BP-IDENTITY-PASSWORD-001` | `BP-BLUEPRINT-0145-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules` |
| Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-IDENTITY-RECOVERY-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account` |
| Recovery: Each factor is enabled only with its own adverse and recovery evidence | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0102-R05-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0102-R05-AC-001: Recovery: Each factor is enabled only with its own adverse and recovery evidence` |
| Recovery: Anti-abuse controls protect shared networks without enumerating identities | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0113-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0113-R01-AC-001: Recovery: Anti-abuse controls protect shared networks without enumerating identities` |
| Recovery: Failed ceremonies have explicit safe recovery | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0116-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery` |
| Recovery: Provider password custody stays outside generic BrightPath users data | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0143-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0143-R02-AC-001: Recovery: Provider password custody stays outside generic BrightPath users data` |
| Recovery: Recovery cannot enumerate accounts or bind the wrong subject | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0146-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject` |
| Recovery: Password recovery produces a coherent session transition | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0147-R01-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition` |
| Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D5 | `BP-IDENTITY-RECOVERY-001` | `BP-BLUEPRINT-0454-R03-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0454-R03-AC-001: Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |
| Identity repair: a mistaken merge splits with provenance, reassignment and session fencing | D5 | `BP-IDENTITY-REPAIR-001` | `BP-IDENTITY-REPAIR-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-REPAIR-AC-001: Identity repair: a mistaken merge splits with provenance, reassignment and session fencing` |
| Identity unlink: last factor, active sessions and compromise follow policy without detaching others | D5 | `BP-IDENTITY-UNLINK-001` | `BP-IDENTITY-UNLINK-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-IDENTITY-UNLINK-AC-001: Identity unlink: last factor, active sessions and compromise follow policy without detaching others` |
| Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls | D5 | `BP-IDENTITY-UNLINK-001` | `BP-BLUEPRINT-0454-R02-AC-001` | `JEST-CASE backend/src/common/graph-auth-ceremonies-acceptance.spec.ts::BPA-AUTH-CEREMONIES D5 BP-BLUEPRINT-0454-R02-AC-001: Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls` |

---

## Agent implementation request

Copy when asking the implementing agent to build this feature (`@` this file):

```text
Implement Feature 05 from @features/feature-05-auth-ceremonies.md on branch `feature/05-auth-ceremonies` for graph feature BPA-AUTH-CEREMONIES.

Follow the graph task order: D2 (non-activating policy-input and target-contract boundary in backend/src/common/graph-auth-ceremonies-policy-helper.ts) -> D3 (backend primitives under backend/src/auth, migrations, DTOs, regenerate backend/openapi.json and the client projections through the pinned scripts) -> D4 (joined journey: the portal BFF ceremonies proved by the new Playwright files auth-password-signin, auth-recovery and auth-mfa-totp under apps/portal/e2e, backend controllers and the declared integration spec, the native MFA screen test being future evidence under a native profile) -> D5 (acceptance in backend/src/common/graph-auth-ceremonies-acceptance.spec.ts).
Create every test named in the Test Coverage Map with the exact fullName `<FID> <Dn> <AC id>: <scenario title>` (describe `<FID> <Dn>`, it `<AC id>: <scenario title>`). Run the canonical backend verification (docker-verify), the portal Playwright journeys named in the Test Coverage Map against a fresh production build, and the Flutter suite for the declared screens before finishing.
Follow ADR-005: no provider token in browser JavaScript, opaque HttpOnly session cookie, CSRF and Origin checks, CAS for session and ceremony state, identity-opaque responses, durable multi-instance budgets. BrightPath never stores password, TOTP seed or backup-code material; MFA reads provider assurance; disabled ceremonies stay denied with no fallback.
Do not generate keys, change provider settings, set credentials, retire credentials in any live project, or enable any ceremony in a release profile; those are owner actions (OWNER-IDENTITY-001, LB-06-F08, OWNER-PROVIDER-001) and live Supabase is out of bounds until dev and testing are finished.
Do not implement behaviour not in this spec. Update living references and the graph completion record in the same change.
```

**Reference updates for this feature:** `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md` (evidence only), `docs/architecture/specs/SECURITY_SPEC.md` (only if the factor-ownership rule changes by an accepted design), `docs/architecture/RBAC.md`.

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-AUTH-CEREMONIES.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-AUTH-CEREMONIES`: `backend/src/auth/auth-credential-material-inventory.helper.ts`, `backend/src/auth/application-submission.service.ts`, `backend/src/auth/auth-ceremonies.controller.ts`, `backend/src/auth/auth-ceremonies.helper.ts`, `backend/src/auth/dto/auth-ceremonies.dto.ts`
- `PRODUCT-D4-BPA-AUTH-CEREMONIES`: `backend/src/auth/application-submission.controller.ts`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map implemented and passing in its canonical check (D1 trace; D2-D5 Jest and Playwright; Dart tests for the native screens are future evidence under a native profile)
- [ ] migrations applied and reversible; `backend/openapi.json` and generated projections regenerated and freshness checks green; no token appears in any response body for portal clients
- [ ] isolation / authorization negative tests pass: second tenant, sibling leaf, role-label-only actor, valid subject with no capability, cookie-plus-Bearer, cross-origin and stale-CSRF requests
- [ ] mutation proof for each enforcement boundary (cookie flags, handle hashing, rotation CAS, Origin/CSRF validation, authority re-check, budget increment, identity-opaque body, MFA assurance derivation, log redaction); each makes its anchor fail and is restored
- [ ] seeded token, factor and recovery canaries never appear in storage, logs, telemetry, queues, support views or URLs
- [ ] UX states (idle, submitting, generic failure, throttled, unavailable, expired link, online-only) and WCAG 2.2 AA including accessible authentication verified; no disabled ceremony renders a control
- [ ] docs, runbooks and living reference updated; graph product completion recorded; release-profile status updated (OAuth, passkey, link, unlink, repair and application submit still disabled)
- [ ] a negative test proves that repeated failed sign-ins naming a victim account never disable that account or end its sessions and never lock out a shared source after one victim, and that a budget-store failure yields the degraded throttle, not unlimited attempts
- [ ] a negative test proves every `/auth/impersonation/*` route is refused by the release-admission layer in a FIRST_SCHOOL_PORTAL_V1 build

---

## Out of Scope

- Invitation issue, accept and revoke; grants and delegation ceilings (graph feature BPA-IDENTITY-RELATIONSHIPS; list A rows 10-14).
- Session create, refresh, revoke and elevation primitives and the native session authority (graph features BPA-SESSION-CUSTODY, BPA-WEB-NATIVE-CREDENTIALS, BPA-NATIVE-SESSION-CUSTODY; ADR-005).
- Tenant provisioning, restriction and entitlement activation (graph feature BPA-TENANCY-LIFECYCLE).
- Admission review, decision, offer, capacity and appeal (feature-04-admissions); this feature owns only application intake and the contact-is-not-identity rule.
- Guardian relationship, custody and payer links (graph feature BPA-IDENTITY-RELATIONSHIPS).
- File reservation, upload, scanning and signed URLs for application attachments (BPB-API-FILE-ISSUANCE; OWNER-FILE-001 keeps uploads off in V1).
- Telemetry provider choice and alerting for security events (feature-08-cohort-profiles).
- Self-service sign-up, magic links, OTP sign-in, account-status and contact transitions, age transition and multi-tenant switching (off in release 1 by OWNER-IDENTITY-001).
- Any country, language or provider availability claim.
- Support or emergency impersonation (`/auth/impersonation/*`, existing routes in the auth module): not a ceremony of this feature; denied in FIRST_SCHOOL_PORTAL_V1 and owned by a future break-glass operation (OPEN item under Dependencies).
- PROVISIONAL (J069, 2026-12-23): no client writes a login attempt. A `login_attempts` row is a server fact (the failed rows feed lockout), so no `POST /security/login-attempts` route exists or is published and the portal MUST NOT export a caller for one. The published reads (`GET /security/login-attempts/{userId}`, `GET /security/login-attempts/failed-count`) are unchanged. A login-attempts screen waits for a named holder of the per-user read and a server writer on the BFF sign-in path.

---

## Release Status

| Requirement | Register profile | FIRST_SCHOOL_PORTAL_V1 status |
|---|---|---|
| `BP-APPLICATION-SUBMIT-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it |
| `BP-BLUEPRINT-0100-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-IDENTITY-LINK-001` | PILOT_TEMPLATE_UNAPPROVED | List C: disabled in FIRST_SCHOOL_PORTAL_V1 |
| `BP-IDENTITY-MFA-001` | PILOT_TEMPLATE_UNAPPROVED | List B: OWNER-DECISION candidate, disabled unless the packet enables it. Enabled by decision LB-05 / LB-06-F08 (TOTP only, operator and administrator population); pending PROFILE-R1 |
| `BP-IDENTITY-OAUTH-001` | PILOT_TEMPLATE_UNAPPROVED | List C: disabled in FIRST_SCHOOL_PORTAL_V1 |
| `BP-IDENTITY-PASSKEY-001` | PILOT_TEMPLATE_UNAPPROVED | List C: disabled in FIRST_SCHOOL_PORTAL_V1 |
| `BP-IDENTITY-PASSWORD-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Requires BFF_WEB_SESSION_ENABLED, BFF_CEREMONIES_ENABLED and a verified sender (AUTH-CEREMONY-LIFETIMES) |
| `BP-IDENTITY-RECOVERY-001` | PILOT_TEMPLATE_UNAPPROVED | List A: proposed ENABLED in FIRST_SCHOOL_PORTAL_V1 (draft, unapproved). Requires BFF_WEB_SESSION_ENABLED, BFF_CEREMONIES_ENABLED and a verified sender (AUTH-CEREMONY-LIFETIMES) |
| `BP-IDENTITY-REPAIR-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in FIRST_SCHOOL_PORTAL_V1 (full-scope proposal row, disabled; no reachable success path) |
| `BP-IDENTITY-UNLINK-001` | PILOT_TEMPLATE_UNAPPROVED | List C: disabled in FIRST_SCHOOL_PORTAL_V1 |

FIRST_SCHOOL_PORTAL_V1 (draft, unapproved) lists `BP-IDENTITY-PASSWORD-001` and `BP-IDENTITY-RECOVERY-001` in list A (proposed ENABLED, rows 5 and 6); `BP-IDENTITY-MFA-001` is list B in the draft and is enabled by decision LB-05/LB-06-F08 for the operator and administrator population (pending PROFILE-R1); `BP-APPLICATION-SUBMIT-001` is list B and disabled; `BP-IDENTITY-OAUTH-001`, `BP-IDENTITY-PASSKEY-001`, `BP-IDENTITY-LINK-001` and `BP-IDENTITY-UNLINK-001` are list C (disabled); `BP-IDENTITY-REPAIR-001` and `BP-BLUEPRINT-0100-001` are full-scope rows with no reachable success path. Rows waiting on owner decisions: PROFILE-R1 (2026-11-06 latest) and PROFILE-R2 (2026-11-20), TRUST-R1/R2, the Resend sender and plan (OWNER-PROVIDER-001), the BFF ceremony values on staging measurements (AUTH-CEREMONY-LIFETIMES), principal-scoped MFA proof by 2026-11-28, and the cutover credential retirement. Post-launch: OAuth, passkeys, link/unlink/repair, application submit and applicant/guardian ceremonies in later profiles, each with its own adverse and recovery evidence.

**Activation blockers from the register (generated).** 10 of the 10 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? The three parts below answer it; where the honest answer is "not in this release profile", that is stated rather than implied.

### 1. Specification integrity

What objective evidence shows this file is the correct, current, complete-enough expression of the approved outcome:

| Claim | Objective evidence |
|---|---|
| Requirement and AC text | 10 requirements and 57 acceptance-criterion rows copied from `PRODUCT_SPEC.md` by id (FR list, Gherkin and Test Coverage Map cite every id); their `APPROVED_REQUIREMENT` label is a preparer's label, not approval (independent review of the Blueprint reconciliation is still null, `INV-VERIFY-056`). |
| Blueprint basis | 38 NORMATIVE spans in 34 ACCEPTED candidates of `BLUEPRINT_RECONCILIATION.json`, listed with line ranges in Blueprint Reconciliation; contradictions are resolved or OPEN with a decision id. |
| Owner position | OWNER-IDENTITY-001, LB-06-F08, AUTH-CEREMONY-LIFETIMES, LB-06-F11, OWNER-PROVIDER-001, LB-05 (all decided by the delegated session; ratified only by PROFILE-R1/R2); ADR-005 (accepted, implementation open); SECURITY_SPEC 1.6; PRODUCT_SPEC scenarios BP-CAND-0042 to 0152, 0419, 0453, 0454 and the application scenarios. |
| Observed code reality | `backend/src/auth` (67 specs, BFF helpers, passkey verifier, `mfa-policy.guard.ts`, signup intents), `apps/flutter/lib/features/auth/screens` and the durable BFF session migration were read in the live repo; the portal still persists a Supabase session and the BrightPath-owned factor store has not been retired. |
| Constraints | ADR-005, ADR-006, ADR-007, INV-SEC-002/012/014/015/020, INV-AUTHZ-001/022/025, INV-CONC-022/023, CLAUDE.md rule 3. |

What would prove this specification wrong (falsifiers - any one returns the work to the earliest affected phase before code or tests are made green against it):

- Staging cannot prove principal-scoped MFA or BFF-mediated enrolment without exposing a provider token to browser JavaScript (reopens OWNER-IDENTITY-001 and LB-06-F08).
- Supabase withdraws or charges for TOTP, or its aal behaviour after unenrol differs from the documented refresh-interval lag the BFF must not wait for.
- Staging measurements show recovery-link delivery p95 above the calibrated limit or first-time setups burning more than 5% of links on provider rejection (changes lifetimes and attempts).
- Administrators cannot use an authenticator app (changes the MFA decision to a written risk acceptance).
- Counsel in the school's jurisdiction restricts identity-provider processing or recovery email content.
- The independent Blueprint review re-classifies a candidate in this family or finds password recovery must reset the second factor.

### 2. Implementation conformance

Requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control, per reconciled candidate (the per-AC chain with executable anchors is the Test Coverage Map):

| Candidate | Requirements (acceptance criteria) | Decision | Implementation boundary and independent evidence | Production signal (detect) | Recovery control (reverse) |
|---|---|---|---|---|---|
| `BP-CAND-0109` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | unintended linked authority. | Fence mistaken link and preserve application record. |
| `BP-CAND-0192` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | duplicate conversion/cross-purpose reuse. | Stop conversion and reconcile original lead/application link. |
| `BP-CAND-0193` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-2c9919a724fa896b925a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | invalid application edge. | Retain prior version and correct through authorized transition. |
| `BP-CAND-0194` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-65cdffee7ce0f7cf5cc6` | `PRODUCT-D3-BPA-DURABLE-PROCESS`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | invalid evidence attachment. | Preserve application draft and reconcile file lifecycle. |
| `BP-CAND-0195` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | duplicate/capacity/version conflict. | Retain application and resolve evidence explicitly. |
| `BP-CAND-0200` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-c54fa8d327b27c7b4cea` | `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | audit/state mismatch. | Stop transition and reconcile original attempt. |
| `BP-CAND-0201` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-d6e3eae6dbd403fb0478` | `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | prohibited field collection/disclosure. | Stop collection and minimize under legal authority. |
| `BP-CAND-0215` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-2c9919a724fa896b925a`, `DECISION-1c24a06ac5bad3436bc0` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | missing applicability or unreconciled lifecycle. | Reopen exact transition and invoke scoped recovery. |
| `BP-CAND-0470` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-e96ab5d3140b62fa7424`, `DECISION-49a1faa1712a8ded7b32`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | provisioning_reconciliation_age, invitation_replay and enrollment_conflict | Resume the original intent, expire abandoned invitations/reservations and issue reasoned per-learner review outcomes without bulk history deletion. |
| `BP-CAND-0545` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-783cbd9bc68025ecb690`, `DECISION-ee8f5ad7e668abb05488`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | qualification_unresolved, offer_expired, progression_review_age and award_source_changed | Retain historical offer/enrollment/award facts, reopen the applicable review and issue a linked correction with accessible notice and re-entry path. |
| `BP-CAND-0546` | `BP-APPLICATION-SUBMIT-001` (11 AC) | `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-783cbd9bc68025ecb690`, `DECISION-ee8f5ad7e668abb05488`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-RECORD-BOUNDARIES`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-ADMISSIONS`, `PRODUCT-D3-BPB-TERTIARY-ADMISSION-PROGRESSION`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | qualification_unresolved, offer_expired, progression_review_age and award_source_changed | Retain historical offer/enrollment/award facts, reopen the applicable review and issue a linked correction with accessible notice and re-entry path. |
| `BP-CAND-0100` | `BP-BLUEPRINT-0100-001` (1 AC) | `DECISION-8c91aba2f2220abe30cb`, `DECISION-7331f466381477c13999` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | principal/scope denial. | Route to authorized binding or access recovery. |
| `BP-CAND-0048` | `BP-IDENTITY-LINK-001` (6 AC); `BP-IDENTITY-REPAIR-001` (1 AC) | `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | orphan/contested person links. | Restrict affected access and reconcile per-record ownership. |
| `BP-CAND-0115` | `BP-IDENTITY-LINK-001` (6 AC) | `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | subject collision. | Freeze disputed linkage and recover account without reassignment. |
| `BP-CAND-0419` | `BP-IDENTITY-LINK-001` (6 AC); `BP-IDENTITY-MFA-001` (9 AC); `BP-IDENTITY-OAUTH-001` (7 AC); `BP-IDENTITY-RECOVERY-001` (8 AC) | `DECISION-e96ab5d3140b62fa7424`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`, `PRODUCT-D3-BPB-SECURITY-PRINCIPAL-THREAT`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | redacted authorization_denied and support_grant_expired counters | Revoke compromised sessions/grants, retain minimal denial evidence and perform the independently authorized identity recovery ceremony. |
| `BP-CAND-0453` | `BP-IDENTITY-LINK-001` (6 AC); `BP-IDENTITY-OAUTH-001` (7 AC) | `DECISION-af6e73f855afc55d786c`, `DECISION-49a1faa1712a8ded7b32`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | provider_effect_indeterminate_age, routing_mismatch and identity_link_conflict | Keep original effect/subject identities, reconcile authentic status, revoke compromised credentials and recover identity without automatic email-based merging. |
| `BP-CAND-0454` | `BP-IDENTITY-LINK-001` (6 AC); `BP-IDENTITY-RECOVERY-001` (8 AC); `BP-IDENTITY-UNLINK-001` (2 AC) | `DECISION-af6e73f855afc55d786c`, `DECISION-49a1faa1712a8ded7b32`, `DECISION-783cbd9bc68025ecb690`, `DECISION-bf9e7dddc73cb9b83e46`, `DECISION-ad340e1fc227b38fd4ee` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | provider_effect_indeterminate_age, routing_mismatch and identity_link_conflict | Keep original effect/subject identities, reconcile authentic status, revoke compromised credentials and recover identity without automatic email-based merging. |
| `BP-CAND-0101` | `BP-IDENTITY-MFA-001` (9 AC); `BP-IDENTITY-OAUTH-001` (7 AC); `BP-IDENTITY-PASSKEY-001` (4 AC) | `DECISION-a5c6076d4196b66ae4d8`, `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | ceremony-binding denial. | Invalidate attempt and use fresh approved ceremony. |
| `BP-CAND-0102` | `BP-IDENTITY-MFA-001` (9 AC); `BP-IDENTITY-OAUTH-001` (7 AC); `BP-IDENTITY-PASSKEY-001` (4 AC); `BP-IDENTITY-PASSWORD-001` (8 AC); `BP-IDENTITY-RECOVERY-001` (8 AC) | `DECISION-d6bd6ec903f2c51acc2a`, `DECISION-a7b9c03931989bb688fa` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | unadmitted factor/fallback. | Remove control and restore approved recovery. |
| `BP-CAND-0144` | `BP-IDENTITY-MFA-001` (9 AC); `BP-IDENTITY-PASSWORD-001` (8 AC) | `DECISION-d6bd6ec903f2c51acc2a`, `DECISION-c54fa8d327b27c7b4cea` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-SESSION-CUSTODY`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | reachable legacy secret column. | Block identity activation and use reviewed migration/forward recovery. |
| `BP-CAND-0148` | `BP-IDENTITY-MFA-001` (9 AC); `BP-IDENTITY-PASSKEY-001` (4 AC) | `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | factor-authority mismatch. | Keep affected ceremony disabled and remove competing secret custody. |
| `BP-CAND-0149` | `BP-IDENTITY-MFA-001` (9 AC) | `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | downgrade attempt. | Offer only reviewed recovery/manual support. |
| `BP-CAND-0150` | `BP-IDENTITY-MFA-001` (9 AC) | `DECISION-d6bd6ec903f2c51acc2a`, `DECISION-a5c6076d4196b66ae4d8` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | enrollment binding mismatch. | Invalidate challenge and require fresh proof. |
| `BP-CAND-0151` | `BP-IDENTITY-MFA-001` (9 AC) | `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | factor canary leakage. | Revoke exposed material and contain capture/export. |
| `BP-CAND-0152` | `BP-IDENTITY-MFA-001` (9 AC) | `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | unresolved factor ceremony. | Disable factor and use independently approved recovery. |
| `BP-CAND-0114` | `BP-IDENTITY-OAUTH-001` (7 AC) | `DECISION-a5c6076d4196b66ae4d8` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | OAuth binding/replay denial. | Expire attempt and start fresh ceremony. |
| `BP-CAND-0042` | `BP-IDENTITY-PASSWORD-001` (8 AC) | `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | legacy secret-bearing fields. | Block factor activation and use reviewed quarantine/removal migration. |
| `BP-CAND-0104` | `BP-IDENTITY-PASSWORD-001` (8 AC) | `DECISION-8c91aba2f2220abe30cb`, `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS`, `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | enumeration/contract mismatch. | Disable unsafe ceremony and preserve safe retry. |
| `BP-CAND-0113` | `BP-IDENTITY-PASSWORD-001` (8 AC); `BP-IDENTITY-RECOVERY-001` (8 AC) | `DECISION-357637929ca5e12bd761` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | abuse/refusal and false-positive rate. | Adjust reviewed budget or contain attack without global lockout. |
| `BP-CAND-0143` | `BP-IDENTITY-PASSWORD-001` (8 AC); `BP-IDENTITY-RECOVERY-001` (8 AC) | `DECISION-d6bd6ec903f2c51acc2a`, `DECISION-a5c6076d4196b66ae4d8` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | secret-bearing application field. | Disable dependent ceremony and migrate safely. |
| `BP-CAND-0145` | `BP-IDENTITY-PASSWORD-001` (8 AC) | `DECISION-d6bd6ec903f2c51acc2a` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | rejected valid input or credential logging. | Withdraw unsafe validator and use approved provider policy. |
| `BP-CAND-0116` | `BP-IDENTITY-RECOVERY-001` (8 AC) | `DECISION-8c91aba2f2220abe30cb` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | unresolved ceremony age. | Use fresh permitted ceremony or authorized recovery. |
| `BP-CAND-0146` | `BP-IDENTITY-RECOVERY-001` (8 AC) | `DECISION-a5c6076d4196b66ae4d8`, `DECISION-357637929ca5e12bd761` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | enumeration/binding denial. | Expire attempt and restart authorized recovery. |
| `BP-CAND-0147` | `BP-IDENTITY-RECOVERY-001` (8 AC) | `DECISION-a5c6076d4196b66ae4d8` | `PRODUCT-D3-BPA-AUTH-CEREMONIES`, `PRODUCT-D3-BPA-WEB-NATIVE-CREDENTIALS`; D5 `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts` | recovery/session mismatch. | Fence affected chains and reconcile before retry. |

**Detect, contain, reverse.** Detect: the production signals above plus the feature's observability alerts. Contain: the release profile (disabled ceremonies absent or denied at the server), the BFF flags (disable new BFF session creation, force re-login without affecting native Bearer validation), revoke-one/all sessions, firewall block of an abusing source, and the predecessor artifact staying in force. Reverse: the recovery controls above; every mutation is reversible by a reasoned forward version or by the profile gate, never by deleting history.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | D2-D5 code merged on `feature/05-auth-ceremonies` with every anchor of the Test Coverage Map present (verification may still be open). |
| VERIFIED | Every anchor passes in its canonical check on the exact tree: canonical backend verification receipt current (`check`), portal/Dart suites where an anchor exists, OpenAPI and generated-client freshness, isolation and authorization negative tests, mutation proofs recorded. |
| CODE-CONVERGED | The frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H are valid for the whole contract (graph-level state; this file cannot declare it). |
| RELEASE-READY | The exact artifact, session schema migrations, encryption-key version and rotation rehearsal, BFF routing (API rewrite ahead of the SPA fallback), Resend sender (SPF/DKIM/DMARC) and plan, ceremony values with staging measurements, retired legacy credentials, MFA enrolment rehearsal on target devices, rollback drill and runbooks are ready and bound by digest. |
| PRODUCTION-COMPLETE | The artifact is deployed, the first school's administrators are enrolled with two factors, staff have signed in through invitation/setup ceremonies only, sign-in and recovery canaries and signals are healthy through the 28-day observation window (zero token exposure, zero enumeration differences, zero unaudited credential changes), and follow-ups are owned. |
| FIXED-NOT-LIVE | Repository work verified but a declared owner action remains: Resend account and plan, credential retirement inside the Supabase quarantine, hardware/MFA device availability, PROFILE-R1/R2 and TRUST-R1/R2 receipts, or the production cutover. Never reported as deployed or closed. |

**Critical journeys and SLO signals.** Critical journeys: password sign-in; recovery and initial setup; MFA enrol and challenge; step-up for an authority-changing operation; logout and revoke-all; invitation acceptance (owned elsewhere, same ceremony engine). Signals: sign-in and recovery success/failure categories, throttle rate, replay and CSRF denials, session rotation conflicts, revocation lag, MFA failures, provider outage rate, token-canary exposure (must be zero), audit-write failure rate, p95 latency of sign-in and claim.

**Owned follow-ups (nothing here may stay FIXED-NOT-LIVE without a named owner action):**

- Owner: create the Resend account, verify the sender subdomain and choose the paid plan before the first production invitation (OWNER-PROVIDER-001).
- Owner: ensure every administrator has an authenticator-capable device or sign a written risk acceptance (OWNER-IDENTITY-001); run the staging principal-scoped MFA proof by 2026-11-28.
- Owner and engineering: retire pre-existing credentials and disable the QA admin inside the LB-31 quarantine; cancel pending invitations; retire the BrightPath factor store.
- Owner: sign PROFILE-R1/R2 and TRUST-R1/R2; name the backup contact (OPS-ALERTING-001).
- Engineering: complete the ADR-005 dual-stack migration and remove browser Bearer/session persistence before any release evidence describes sessions as BFF-protected.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---
