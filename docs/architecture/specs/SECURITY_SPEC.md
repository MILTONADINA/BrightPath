# BrightPath: Security Specification

> **Document ID:** BP-SPEC-SECURITY
> **Version:** 2.0-draft.1
> **Content date:** 2026-09-04
> **Status:** CONTROLLED DRAFT. Baseline prohibitions and trust boundaries apply
> now; optional providers, thresholds and cohort policy require an approved
> release profile. This document is never implementation/readiness evidence by
> itself.
> **Approval receipt:** PENDING — approval must bind these exact bytes.
> **Related:** [PREFLIGHT_CHECKLIST.md](../PREFLIGHT_CHECKLIST.md) ·
> [SURFACE_GUARDRAILS.md](../guardrails/SURFACE_GUARDRAILS.md)

---

## 1. Backend Security (NestJS)

### 1.1 HTTP Response, Browser and Transport Policy

Helmet is the selected NestJS header middleware, but a copied option block is
not the security contract. The policy is defined per response class and tested
on the actual Vercel path, including its proxy/CDN behavior:

- authenticated API responses default to `Cache-Control: no-store`; any
  cacheable public response names its data class, cache key/vary dimensions,
  invalidation and poisoning tests;
- JSON and download responses declare correct content type, disposition and
  sniffing policy; user-controlled filenames cannot inject headers;
- browser-rendered documentation or error surfaces receive a tested CSP and
  anti-framing policy appropriate to the resources they actually load;
- API responses receive the minimum applicable referrer, framing and browser
  isolation/resource policy. COOP, COEP and CORP are not enabled or weakened
  merely because a native client exists—native HTTP clients do not depend on
  browser cross-origin resource policy;
- the static portal host policy is `Cross-Origin-Embedder-Policy:
  credentialless`, matching repository-root `vercel.json` on both self-hosted
  origins (CTO T03 decision). It applies to portal HTML, SPA fallbacks, assets
  and portal-host error/service-worker responses, not proxied JSON API, Auth
  or Storage responses. No broader `require-corp` requirement is inferred.
  Enforced by the FR-009/FR-012 evaluator and drift tests in
  `backend/src/common/security-content/fr-009-header-policy.spec.ts`, the
  self-hosted inventory in gate `[29]`, real Caddy portal response probes in
  `deploy/selfhost/tests/regression.sh`, and local browser preservation cases
  in `apps/portal/e2e/selfhost-headers.spec.ts`. This is policy, not deployed
  release evidence;
- HSTS is enabled only for approved HTTPS hostnames. `includeSubDomains` and
  preload eligibility require evidence that every affected hostname is HTTPS
  owned and recoverable; sending a header is not proof of preload enrollment;
  and
- CORS is an exact browser-sharing policy, never authentication. Credentialed
  origins are explicit, normalized and non-wildcard; disallowed origins receive
  neither an allow-origin nor allow-credentials grant. Non-browser requests
  still require normal authentication, authorization and abuse controls.

The same configuration function applies to local and Vercel NestJS entry
points, with a deterministic comparison preventing security drift. Proxy trust
is derived from the verified Vercel topology; untrusted forwarding headers may
not select an IP, scheme, host, tenant or security decision.

Acceptance criteria:

- `SEC-HTTP-AC-001`: target-path tests cover cache policy, MIME/sniffing,
  framing/CSP where rendered, CORS allowed/disallowed/no-origin cases, duplicate
  headers and malformed host/origin/forwarding input across both entry points.
- `SEC-HTTP-AC-002`: HSTS subdomain/preload settings cannot activate without
  the hostname inventory, recovery owner and HTTPS evidence required by the
  release profile.
- `SEC-HTTP-AC-003`: mutation tests prove a removed no-store, proxy-boundary,
  CORS or applicable browser-header control is detected by the release gate.

### 1.1a School existence opacity

`INV-TENANCY-081` binds the following feature acceptance rows. An authenticated
actor's route admission does not authorize discovery of sibling-school objects.
Compare each route's status and complete error body for sibling-school, absent
and foreign-tenant identifiers; preserve authorized in-school controls. These
are local regression requirements, not claims of staged closure or release.

| Feature boundary | Acceptance row | Executable proof |
| --- | --- | --- |
| Feature 82 FR-009 / Feature 90 grade reads | SEC-068: one not-found for an uncovered learner | `backend/src/auth/school-object-opacity.http.spec.ts` |
| Feature 02 / Feature 30 / student and class reads | SEC-069: named-school guards and delegable-set reads hide uncovered schools; lower-, upper- and mixed-case UUIDs retain the same leaf authority | `backend/src/auth/named-school-opacity.SEC-069.http.spec.ts`, `backend/src/auth/authorization-snapshot.helper.spec.ts` |
| Feature 96 FR-004 no-effect validation | SEC-070: sibling, foreign and absent learner numbers have identical pending findings; existing commit refusals remain | `backend/src/enrollments/learner-batch/learner-number-opacity.SEC-070.spec.ts` |
| Calendar event reads | SEC-093: an uncovered event has the same not-found as an absent event | `backend/src/auth/school-object-opacity.http.spec.ts` |
| Feature 82 administrative aliases | SEC-053: retain the concrete alias regression; do not infer closure for unidentified staged routes | `backend/src/security/b60-review-session-alias-opacity.spec.ts` |

### 1.2 Rate Limiting

Rate and abuse controls are layered by operation and trustworthy identity, not
selected from the caller-controlled `X-BrightPath-Surface` header. Anonymous
traffic is bounded by normalized trusted-proxy IP plus route/operation;
authenticated traffic may additionally use a cryptographically verified
principal/session, tenant and effect identifier. Login, recovery, invitation,
OTP/MFA, contact, exports, uploads, expensive search/reporting, provider
initiation/callbacks and offline replay each require their own abuse model.

Application counters must be atomic and shared across disposable Vercel
instances. Storage failure has an explicit fail-closed/degraded outcome and
cannot reset the caller to zero. Coarse Vercel/platform controls supplement but
do not replace application limits. Responses use stable error/retry semantics
without exposing whether an account or resource exists. Limits account for
shared-NAT schools, IPv4/IPv6 normalization, proxy trust, distributed bursts,
credential stuffing, identifier rotation and intentional storage exhaustion.

The numeric defaults currently configured in `backend/src/app.module.ts` are
provisional implementation values, not approved capacity or security evidence.
Each production release profile records measured normal/burst demand on the
representative device/network/cohort, adversarial results, provider quotas,
false-positive budget, alert and emergency adjustment/rollback ownership.
Load and abuse tests must show legitimate offline catch-up succeeds while an
attacker cannot evade or globally exhaust the bound.

Generic per-handler burst tiers must stay separate from the principal-wide
aggregate ceiling (`INV-SEC-233`, `INV-SEC-124`). A protected-page boot fan-out
must not spend one shared five-per-second principal bucket or double-charge
individual requests. The SEC-104 fixture exercises the real guard and
production counter SQL without raising any defaults; it does not establish
production capacity or identify the cause of a particular staging refusal.

The login per-address ceiling is the configured abuse budget, never a generic
per-request throttle (`INV-SEC-080`). The BFF portal login charges the durable
per-(identifier, source) (5 per 900 s), cross-source identifier ceiling (100 per
900 s, INV-SEC-123), per-address (60 per 60 s) and global (300 per minute)
password-login budgets before the provider call, with
`AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE` (planning 60 per minute) binding once the
LB-34 measurement is recorded, and skips every module throttler tier by name.
The release pre-gate per-address budget (`ReleasePreGateThrottlerGuard`,
`RELEASE_PREGATE_LIMIT` per `RELEASE_PREGATE_TTL_MS`, documented default 120 per
60 s) still counts every route from one address in a release-restricted
runtime: its ceiling must be at least the configured login address budget,
compared as a rate over the two windows, and boot fails closed when it is
tighter. The address budget is a fixed calendar window, so up to twice its
limit (120 provider-bound attempts at planning values) can fall across a
window boundary. A morning rush of staff behind one school NAT must reach the
credential check; a single identifier stays bounded.

### 1.2.2 Backend provider limiter attribution (SEC-087, INV-SEC-196)

Backend password, refresh, recovery, setup, invitation, step-up and online
native logout use SUPABASE_INTERNAL_URL when configured. SUPABASE_URL remains
the public issuer; it is not replaced with a private issuer. On the private
transport, X-BP-Client-IP is a 64-hex HMAC-SHA-256, domain-separated under the
existing AUTH_CEREMONY_HASH_KEY (32+ random bytes, base64url), never an IP or
plaintext identifier. Password and unknown-account probe attribution uses the
SEC-008 normalizeBudgetIdentifier helper (NFKC, trim, lowercase), independently
of tenant. Refresh and authenticated ceremonies use the provider subject id;
invitation subject creation uses the normalized identifier until an id exists.
Server-only request metadata supplies attribution, not an incoming header.
Private exchanges without that metadata or the derivation key fail closed. The
external proxy keeps overwriting X-BP-Client-IP; no client selects a key.

Before and after, at planning configuration, one (identifier, source) can spend
5 failed password attempts per fixed 900-second window; one identifier across
sources has a 100-attempt ceiling per 900 seconds; one source can spend 60 per
fixed 60 seconds; the platform ceiling is 300 per fixed 60 seconds. Success
returns the application budget charges. Refusals stop narrow-to-wide and return
wider charges (INV-SEC-123); boundary bursts may span two windows. No
application budget, release pre-gate or provider limit is raised by SEC-087.
Before, all backend token exchanges also spent one provider bucket: refill 10
per 300 seconds, burst 30. After, those same provider numbers apply separately
to each normalized sign-in identifier / provider subject, not the platform or a
school NAT. There is no new platform-wide provider quota; the unchanged NestJS
global ceiling still bounds failed password work. Refresh keeps its existing
session CAS/attempt guard and is not a password-budget charge. Separate
identifier/subject namespaces do not promise one combined login-plus-refresh
bucket for the account. Anonymous callers can still target one account's bucket;
the fix prevents collateral platform denial, not all account-targeted denial.

Managed deployments omit SUPABASE_INTERNAL_URL and use the same transport to the
provider URL directly, without the self-host-only limiter header. The current
managed documentation offers IP attribution, not arbitrary account keys, and
configurable rate_limit_token_refresh / rate_limit_verify / rate_limit_otp
settings. Deployment owners must size and read back these settings and prove the
cohort's sign-in/refresh burst; a documented burst cap and non-adjustable MFA
limits can still cause shared-egress denial. This is a deployment-only
prerequisite, not established hosted isolation. See DEPLOYMENT_GUIDE section
4.2.3 and docs/ops/PROVIDER_AUTH_SETTINGS.md.

### 1.2.1 Provider-direct Auth controls (SEC-058..065)

Native password and refresh grants remain provider-direct; the BFF's counters
and login events do not cover them. INV-SEC-146 and
[`PROVIDER_AUTH_SETTINGS.md`](../../ops/PROVIDER_AUTH_SETTINGS.md) define the
required self-host literals, hosted configuration, outside-in probe, independent
per-identifier failure alert and residual risks. Provider per-address limits have
a burst of 30 and are not an account-keyed five-attempt lockout. Before native
activation, the security-operations owner MUST prove a provider-log alert for
five failures per normalized identifier in 900 s across addresses, without PII
or credentials in the alert. An alert detects but does not block distributed
guessing; its delivery is not established by BFF login telemetry or config tests.

Production Bearer requests MUST consult provider-owned `auth.sessions` by the
verified subject AND session UUID before business scope, in addition to uncached
BrightPath revocation. Feature 42 FR-015 prohibits a cross-request positive
liveness cache. Read failure or a 1000 ms application wait timeout denies access;
provider-only logout is refused at the next check, not at JWT expiry. Native
logout keeps using the backend cutoff before provider I/O (ADR-012 F10).
The O2 recorded access lifetime remains 3600 s; it is not a revocation control.

Self-host public Auth MUST be an exact method/path allowlist for native token,
logout and user hydration, verification JWKS and deployment settings only.
Recovery/OTP/factor/admin ceremonies go through NestJS and its private provider
transport; public provider password update is refused. Case variants/unknown
routes MUST NOT reach a dashboard or a Basic-auth challenge. Foreign and literal
null Origins on Auth/Storage are refused without CORS grants; absent Origin
preserves native HTTP and the exact portal origin preserves same-origin byte
capabilities. Hosted uniform recovery replies and CORS restrictions are not
claimed when the provider exposes no supported setting. Hosted enumeration,
distributed guessing and provider refresh-parent reuse exceptions remain named
owner-gated residuals; CAPTCHA cannot be claimed without an approved native flow.
Provider MFA-level claims alone MUST NOT establish backend step-up (section 1.6).

Acceptance: parsed compose/Envoy tests plus real isolated Caddy HTTP tests,
the bounded probe/parser suite, production bearer liveness and provider-only
MFA-claim tests MUST fail when each respective protection is removed. Stack-only
behavior, provider alert delivery and p50/p95 added latency require the exact
synthetic-principal probes in the settings runbook before release.

### 1.3 Surface-Specific Session and CSRF Boundary

Flutter and authorized non-browser clients use an explicit `Authorization:
Bearer <JWT>` header. A browser does not attach that credential implicitly, so
CSRF controls are not the protection boundary for those requests. Bearer-token
validation, secure native storage, revocation, authorization, and log
redaction remain mandatory.

Supabase user tokens MUST pass the shared backend verifier under
`INV-SEC-026`. The untrusted header selects exactly one of `ES256`, `RS256`,
or legacy `HS256`; it never supplies a key or key URL. ES256 requires the exact
`kid` from the configured project's JWKS with an EC P-256 public key; RS256
requires that same exact binding to an RSA public key of at least 2048 bits.
A declared JWK algorithm, use or key operations MUST agree with verification.
Supabase documents both asymmetric algorithms in its
[signing-key contract](https://supabase.com/docs/guides/auth/signing-keys).
HS256 is accepted only with the separately configured `SUPABASE_JWT_SECRET`
and only under an explicit `AUTH_JWKS_VALIDATION=dual` in a non-release runtime
(INV-SEC-104; unset means `enforce`);
a JWKS public key MUST NOT serve as an HMAC secret. Missing/unknown asymmetric
kids, unsupported algorithms, invalid signatures and unavailable required keys
MUST fail authentication with 401. Audience `authenticated`, exact project
issuer, expiry and the stricter BFF session-claim checks remain mandatory.

`SUPABASE_URL` is a required server-configured HTTP(S) project origin. The
only JWKS endpoint is its `/auth/v1/.well-known/jwks.json`; redirects and
header-provided discovery locations are refused. The shared per-issuer memory
cache has a ten-minute TTL, one in-flight fetch, a three-second abort timeout,
and at most one refresh attempt per thirty seconds, including failed attempts
and unknown-kid floods. A JWKS response body is read to at most 128 KiB
(declared length and streamed total); larger bodies fail the refresh closed.
Expired keys MUST NOT be used after refresh failure.
Each request's bearer is verified once and the outcome is shared by the global
guards and the Passport strategy, so a JWKS outage or concurrent refresh cannot
give them different answers. A bearer that is present but unverifiable is
refused with 401 by the MFA, forced-password and subscription guards; only a
request with no bearer defers to the authentication guard.
A newly rotated kid may therefore be refused until the refresh interval elapses;
revocation of a cached public key may take up to the TTL. Operators must account
for this cache window during rotation and incident response; process replacement
clears the local cache and forces discovery on the next asymmetric request.

`SUPABASE_JWT_SECRET` is optional for verification when the configured origin
provides JWKS. Its absence disables legacy HS256 rather than changing its key
source. Startup still requires a usable project origin. Event-feed cursor
encryption retains separate symmetric custody: keep the existing JWT secret
for cursor compatibility, or configure `EVENT_FEED_CURSOR_SECRET` for JWKS-only
startup. The existing secret takes precedence, preserving issued cursor keys.
Changing cursor key material invalidates existing cursors and requires clients
to restart feed synchronization. The cursor key never enables HS256 user tokens.

Threat model: attackers control token headers, claims and signatures, including
alg, kid, jku and embedded jwk; they may flood unknown kids or exploit JWKS
outages. Trust is limited to server configuration, the configured Auth origin's
public JWKS and an explicitly configured legacy secret. Algorithm/key binding,
fixed discovery, bounded shared refresh and closed failure preserve that boundary.

The web portal target is cookie-authenticated under
[`ADR-005`](../ADR/ADR-005-WEB-SESSION-BFF.md). Therefore **CSRF protection is
required** for every unsafe portal request. The browser sends only an opaque
host-only session cookie, while the backend requires all of:

- a same-origin `/api` route and exact allowed `Origin` (ADR-005 decision 5,
  `INV-SEC-142`: generate Vercel routing from deployment-day `BACKEND_ORIGIN`
  before config ingestion, API before SPA, `/api/v1` preserved, canonical
  header policy unchanged);
- valid Fetch Metadata for the intended navigation/request class;
- a session-bound, unpredictable CSRF value in a custom header;
- an explicit non-wildcard credentialed-CORS policy; and
- rejection of ambiguous cookie-plus-Bearer credentials.

SEC-039 / ADR-005 decision 8 and AUTH-WEB-AC-011 apply this custody rule to
every web authentication flow: no authentication, session or support-elevation
credential in browser-readable storage, response bodies or readable cookies.
Support authority belongs to the durable BFF session, never a page-attached
header. Non-credential display state cannot authorize a copied session. Native
contracts remain separate and cannot redeem web-only elevation identifiers.

The portal's current `localStorage`-persisted Supabase session is a documented
non-conformance, not evidence that the API can remain JWT-only. The BFF may not
be enabled until its CSRF, routing, rotation, revocation, and adversarial tests
pass. Stable acceptance criteria are `AUTH-WEB-AC-001` through
`AUTH-WEB-AC-010` in ADR-005; the platform invariants spec must cite their
deterministic enforcement before this migration can be closed.

The additive server-side custody/transition implementation contract is
[`BFF_SESSION_STORAGE_SPEC.md`](BFF_SESSION_STORAGE_SPEC.md). Its component
tests do not authorize cookie-auth activation or close the joined web journey.
The activation config (`INV-SEC-035` in `PLATFORM_INVARIANTS_SPEC.md`) uses
`BFF_WEB_SESSION_ENABLED` as both the enable flag and the operator kill switch
(false or unset turns the BFF config off, Bearer is untouched; the cookie guard and the `/auth/web-session/*` routes exist behind this default-off switch and are registered only while it is `true`, so they are absent from the contract otherwise). The draft feature specs match this on
the name and on Bearer being untouched only. Disabling in the activation config turns the BFF config
off and nothing more, because it creates no sessions and so has nothing to revoke.
Feature-42 line 325 also requires that disabling revokes BFF rows and cookies; that
requirement is not met by the activation config and lands with the session-store slice.

### 1.4 Input Sanitization

There is no safe global string-mutating sanitizer. Every endpoint binds a
whitelisted, `forbidNonWhitelisted` DTO and validates the field's type,
encoding, normalization semantics and bounded size before domain logic.
Parameterized database APIs address injection; contextual output encoding
addresses plain-text rendering. Neither is replaced by rejecting SQL keywords,
ASCII-only "safe characters," or stripping arbitrary substrings.

Fields that intentionally support rich text use one centrally configured,
well-maintained allowlist sanitizer for that exact format and are tested
against malformed markup, URL schemes, SVG/MathML, mutation XSS and parser
differences. Plain text remains plain text. Signed provider payloads,
credentials, opaque IDs, filenames, serialized contracts and evidence bytes
must never be silently rewritten before verification; validate or reject them.
Logs, error details and exports apply their own sink-specific encoding and
redaction.

### Machine credential intake (SEC-055 / SEC-056 / SEC-057)

`INV-SEC-143` governs the closed metadata-derived machine-route catalogue.
The user-session/BFF resolver never claims a credential on those routes.
This is not `@Public` or release admission: every route retains its own
authenticator and all release, operation and resource predicates.

| Feature contract | Boundary acceptance criterion | Regression proof |
| --- | --- | --- |
| Scheduled jobs and identity hooks | The configured bearer reaches an enabled handler through the production global chain; wrong, absent, duplicate, cookie and valid user-JWT credentials do not. Disabled operations stay disabled. | `backend/src/common/guards/machine-routes.http.spec.ts` |
| Feature 55 FR-002/003, feature 09 FR-013, feature 72 FR-003 | Provider-owned Bearer headers never invoke user-session verification. Wire authentication/intake refusals project internal reason codes to the registered fixed-size 401 `AUTH.MACHINE.REFUSED`; provider constant ACKs, verified conflicts, rate limits and internal retry failures retain their contracts. | `backend/src/common/guards/machine-routes.http.spec.ts` |
| Feature 86 FR-009 / US-86.8 | The attendance adapter authenticates the capped exact raw bytes before JSON or DTO validation; absent/unknown adapters give the same machine refusal and never create presence. This provider-protocol receiver publishes no application-client JSON request DTO in OpenAPI; the post-authentication DTO is internal to the adapter path. | `backend/src/common/guards/machine-routes.http.spec.ts`; `backend/src/attendance/tertiary-feature-phone.service.spec.ts`; `scripts/check-endpoint-dto-binding.mjs` |

#### First-cohort upload decision (production concern 33)

CTO-delegated decision, 2026-12-08: the first release does not use a third-party
malware-scanning service. This is not a claim that a magic-byte check detects
malware, validates an entire document, or distinguishes every ZIP/OOXML subtype.
Existing scan/promotion admission remains fail-closed; this decision does not
enable a scanner adapter or make quarantined files usable.

Uploads are restricted to the purpose-specific allowed types and size ceilings.
Confirmation checks actual byte signatures against the declared type and exact
reserved size, rechecks purpose admission, and normalizes display filenames
without changing canonical request digests or bytes (INV-STORAGE-031). Files
must be served only as attachments with `X-Content-Type-Options: nosniff` from
a separate private storage origin/bucket, never rendered inline as HTML.

| Acceptance criterion | Proof / remaining work |
| --- | --- |
| SEC-UPLOAD-AC-001: HTML/executable/wrong raster declared as PNG cannot confirm | `backend/src/files/upload-content-contract.spec.ts`; `backend/src/files/lifecycle/upload-content-contract.spec.ts` |
| SEC-UPLOAD-AC-002: exact size and current purpose limits hold at confirmation | Same behavioural suites; INV-STORAGE-031 |
| SEC-UPLOAD-AC-003: filename is normalized display metadata, not a storage address | `backend/src/files/upload-content-contract.spec.ts`, both filename-bearing reservations |
| SEC-UPLOAD-AC-004: attachment plus nosniff on byte responses | Existing `backend/src/files/files-proxy.controller.spec.ts` exercises streamed bytes and both headers; provider-hosted header parity and all-path separate-origin enforcement remain OPEN |

OPEN serving gaps are recorded in `docs/audit/PC_JOBS_UPLOAD_20261208.md`.
Local proxy-header evidence is not proof of the provider's hosted response.
The separate storage authorization/lifecycle work is not changed by this decision.


### 1.5 Idempotency Keys

Applicable state-changing operations use a stable client-generated
`Idempotency-Key` (with `X-Idempotency-Key` accepted only for legacy clients).
The backend MUST reserve and complete the key in PostgreSQL so the result is
shared across disposable Vercel instances. A record is semantically bound to
the canonical `catalogue_operation_id`, stable `intent_id`, the catalogue
entry's normalized trustworthy actor/ceremony/abuse partition, tenant plus
applicable school/resource/purpose scope, and a versioned canonical digest of
every effect-defining input. The binding uses the authenticated principal when
that authentication class has one; pre-auth/public ceremonies, machine work and
provider callbacks instead use their server-established ceremony, machine or
configured provider/effect identity. It never invents a principal or trusts a
caller-selected partition. HTTP method, route/alias and transport are recorded
as provenance but do not create separate dedupe namespaces for the same
canonical effect. Reusing an intent/key for different content or scope is
rejected; submitting the same effect through an equivalent alias cannot reserve
it twice.

The implementation MUST fail closed across concurrent reservations, handler
failure, completion-write failure, timeouts, stale pending records, and
indeterminate outcomes. Expiry cleanup may not delete a live pending or
indeterminate operation merely to make a retry appear safe. Domain operations
with their own natural-key or provider idempotency must preserve those stronger
controls.

Session-ceremony exemption (ADR-005). `POST /auth/web-session/login`,
`/refresh` and `/logout` are exempt from this cache (`@SkipIdempotency()` on
`backend/src/auth/bff-web-session.controller.ts`). This is an explicit exception
to the server-established identity binding above for these three routes only.
Before the ceremony completes the caller has no principal, and refresh and
logout identify the session only by the opaque cookie handle, which the
interceptor does not read. A shared cache key would replay one caller's
response, including a session-bound CSRF value, to another caller. Replay
safety therefore rests on the endpoint's own state: a refresh claims and rotates
the handle, so a replay carrying the spent handle is denied (401) without
another provider call; a logout revokes the stored session idempotently, so a
replay creates no session and issues no new handle; a login replay performs
its own credential check and creates a further session, which expires with the
absolute lifetime and is bounded by the login throttle. These three routes are
the only session-ceremony routes that inherit this exemption; the one-time-link
routes below are a separate, named class. Proof: the session-ceremony idempotency tests in
`backend/src/auth/bff-web-session.http.spec.ts`.

One-time-link exemption (owner ruling O10, email off; INV-SEC-218, INV-SEC-220,
INV-SEC-221). Four authenticated routes return a one-time link to the staff
member who asked for it, in the 201 body, and so carry `@SkipIdempotency()`
(through `OneTimeLinkResponse`, which also sets `Cache-Control: no-store`):
`POST /identity/invitations`, `POST /identity/invitations/:id/reissue`,
`POST /platform/tenants/:tenantId/administrator-invitations` and
`POST /identity/users/:userId/recovery-link`. The shared cache would store the
token and replay it to a later caller. Each keeps its own durable replay
control: an `intent_id` that answers a repeat with `link_shown: false` and no
link, and, for the recovery link, an hourly cap of 3 per account. The token is
never written to the cache, an audit row or a log. No other route inherits this
exemption; a new route that returns a one-time secret must join this list and
carry its own clause.

Video-provider exemption (feature 72). Three routes also carry
`@SkipIdempotency()` because the global response cache would store or replay
the wrong body:

- `POST /lms/lessons` (`lms-video-lessons.controller.ts`) replays the current
  reconciliation state from its durable scheduling intent, not a cached HTTP body.
- `POST /lms/lessons/:id/join` issues a personal short-lived handoff that must
  not be stored in plaintext in the response cache.
- `POST /integrations/video/webhooks/:accountRef` is an unauthenticated
  provider callback. Callers share no principal, and a cached body would replay
  one account's acknowledgement to another. Replay safety is the provider
  event id inside the signed body.

Each of these still requires its own idempotency control (the lesson
`Idempotency-Key` guard, or the webhook's provider event id). No other video
route inherits the exemption.

Replay-declared routes (feature 56) also carry `@SkipIdempotency()` so the
method-keyed interceptor cannot reserve a second identity. Their replay is the
intent primitive (`x-brightpath-replay`), not an exemption from idempotency.
The privacy export redeem routes `POST /privacy/rights-cases/:id/access-export/capabilities`
and `POST /privacy/rights-exports/redeem` (feature 83) carry `@SkipIdempotency()`
because the capability is single-use: a shared interceptor cache would replay
export bytes to a later caller. Redemption itself refuses a spent capability
(`RIGHTS.EXPORT.CAPABILITY_INVALID` / `RIGHTS.EXPORT.ISSUE_REPLAYED`). Grants
for those routes are empty until OWNER-GRANT-001.

Security-record exemption (feature 33, PROVISIONAL). The writes of entry
procedures, retention policies, work-order type drafts, round assignments,
`POST /security-ops/work-orders/:id/safety-decisions` and
`POST /security-ops/guard-rounds/schools/:schoolId` carry `@SkipIdempotency()`.
A replay view has no actor, so a cached answer could outlive the grant, naming
or second factor that admitted it. Each service instead reads the live authority
first and replays from its own stored intent or record id; the same intent with
other content is refused. Proof:
`backend/src/security-ops/security-facilities-b0101.http.spec.ts`.

Expected implementation and evidence surfaces include
`backend/src/common/interceptors/idempotency.interceptor.ts`, its behavioral
spec, `backend/prisma/schema.prisma` (`idempotency_keys`), and the ordered
Supabase migrations. Their presence does not establish conformance; the
release evidence must prove the complete behavior above. This section does not
authorize a process-local or Redis substitute without a new accepted
architecture decision and equivalent cross-instance evidence.

### 1.6 Provider-Owned Authentication Factors

The configured identity provider owns factor enrollment, factor secrets,
challenges, verification, recovery factors/codes, revocation and assurance
state. NestJS MUST NOT generate or store TOTP seeds or backup codes and MUST
NOT implement a parallel factor verifier. A release profile names the enabled
provider factor types, provider configuration/version, recovery ceremony,
assurance mapping, support owner and evidence. A factor advertised by a
provider is not enabled merely because an SDK exposes it.

Portal enrollment, challenge, recovery and step-up ceremonies are mediated by
the ADR-005 BFF; provider tokens and factor secrets never enter browser
JavaScript. Flutter may use the approved provider Auth surface, but the result
is bound by NestJS to the canonical principal and current authorization scope.
NestJS consumes only verified, current provider assurance evidence and applies
operation-specific step-up policy. Missing, stale, replayed, downgraded or
ambiguous assurance fails closed without revealing account or factor
existence. Local device authentication may unlock locally held material but
cannot create provider assurance or backend authority.

Acceptance criteria:

- `SEC-AUTH-AC-001`: a repository scan and migration/schema inspection find no
  BrightPath-owned TOTP seed, recovery-code generation or factor-verification
  path; provider-owned factor state is referenced only through its approved
  adapter.
- `SEC-AUTH-AC-002`: portal and native tests prove their distinct ceremonies,
  including enrollment, challenge, cancellation, expiry, replay, recovery,
  revocation and cross-principal/tenant attempts, without exposing a provider
  token to portal JavaScript.
- `SEC-AUTH-AC-003`: every operation requiring step-up rejects absent, stale,
  insufficient or wrong-principal assurance and records a redacted denial;
  local biometric success alone cannot change the outcome.
- `SEC-AUTH-AC-004` (INV-SEC-217): concurrent consumption of a retained legacy
  backup code has exactly one winner. Browser enrolment verification, MFA
  challenge and purpose step-up rotate the session handle and generation with
  assurance and audit atomically; replaying the prior handle fails, the new
  cookie works, and prior-generation purpose proofs cannot be reused. Native
  challenge routes refuse cookie-session callers rather than elevate without
  rotation. Legacy hardening does not approve a new backup-code ceremony.

---

## 2. Flutter App Security

### 2.1 Transport Trust and Optional Mobile Pinning

Every client first requires normal platform TLS validation: trusted chain,
hostname, validity period, supported protocol/cipher policy and no user-code
certificate override. `badCertificateCallback`, trust-all development hooks,
placeholder fingerprints and acceptance based solely on a leaf certificate
hash are forbidden in every build. TLS failure is never converted into an
offline success or a cached authoritative response.

Mobile pinning is disabled unless an accepted mobile transport-trust ADR names
the pin form and scope, generation/custody process, at least one independently
controlled rotation path, overlap rules, expiry monitoring, staged rollout,
signed recovery/update path, abort thresholds and accountable owners. The ADR
must prove recovery on supported old/offline clients and during CA/provider
rotation without weakening normal TLS. Until that evidence exists, standard
platform TLS is the complete transport policy and fails closed.

The present implementation validates `API_BASE_URL` as absolute HTTPS for both
API requests and health probes, leaves Dio's platform adapter unmodified, uses
only system trust roots in Android without a debug override, and declares no
iOS ATS exception. The retained SPKI parsing/hash/evaluation utilities are
inert design aids: no build define, runtime pinner, socket factory or certificate
callback can activate them. Gate `[58]` prevents those facts from drifting.

Acceptance criteria:

- `SEC-TLS-AC-001`: static checks reject every application/platform trust
  override, and hermetic runtime tests prove the endpoint validator and
  unmodified platform adapter in debug/test builds. Before profile approval,
  real-device evidence for debug, profile and release artifacts must exercise
  invalid chain, hostname, expiry and interception-CA failures.
- `SEC-TLS-AC-002`: when pinning is profile-enabled, tests cover current,
  overlapping-next, expired, unknown and emergency-rotation material against
  the exact accepted ADR and signed artifacts; absence of that ADR prevents
  pin activation.
- `SEC-TLS-AC-003`: network/TLS failure produces a typed unavailable or
  indeterminate outcome and never authorizes replay, mutation, or stale data as
  current truth.

### 2.2 Native Secret Custody

Exactly one native session authority owns provider session persistence and
refresh-token access through the approved platform-backed Keychain/Keystore
adapter. Repositories, Drift, preferences, logs, analytics, crash reports and
generated SDK objects never persist credentials. Access tokens may be exposed
to the authenticated transport only for the lifetime of a request. Storage
bearer URLs/tokens are credentials too: they remain in request-lifetime memory.
Drift may persist only a non-authorizing opaque reservation/session ID and
reconciliation metadata, then reacquire a new current-authority byte capability
from NestJS after restart. Any future encrypted capability persistence requires
a separately accepted custody/threat-model ADR and profile evidence.
Storage
accessibility, backup/restore, device migration, screen-lock change and key
invalidation behavior are named and tested by the release profile; selecting
a package is not evidence that those properties hold.

`SEC-STORE-AC-001`: tests and storage inspection prove one credential store,
no duplicate provider/application persistence, no credential in backup or
diagnostics, and fail-closed handling of locked, invalidated, restored or
unavailable platform keys.

`SEC-STORE-AC-002` (`INV-SEC-024`): legacy-session migration preserves a newer
secure copy, verifies a newly written copy before removing plaintext, and
confirms plaintext removal before Auth initialization. Any storage/cleanup
failure blocks admission and permits an explicit retry. The startup recovery
wireframe is a centered lock indicator, localized generic error title, and
localized Retry button; while retrying, a progress indicator replaces the
enabled action. It exposes no exception details, account data, or session
values. No business app, database drain, or push initialization starts behind
this failed critical gate.

`SEC-SESSION-AC-001` (`INV-SEC-025`): request-triggered refresh preserves
credentials and queued intent on unavailable/indeterminate outcomes, never
falls back to raw Auth HTTP after an SDK failure, and refuses to publish an
SDK-discarded result. Explicit terminal provider codes are interpreted only
with the expected error status; unknown codes and successful-response bodies
are not revocation evidence. Request errors expose a credential-free
`SessionRefreshUnavailable` outcome; the existing 401 sync pause retains each
intent and its retry budget. Cross-engine serialization and SDK automatic
refresh remain part of the unresolved single-authority custody design.

### 2.3 Device-Integrity Signals

Root/jailbreak, attestation and tamper signals are fallible risk inputs, not
identity or authorization. Each profile defines which operation consumes a
signal, its false-positive/accessibility policy, degraded path and server-side
decision. The app does not emit device-integrity data to analytics by default.
Any collection requires approved purpose, minimization, retention, disclosure,
jurisdiction/provider review and an observable disabled state.

`SEC-DEVICE-AC-001`: clean, compromised, unavailable, spoofed and
false-positive signal tests prove that no client signal grants authority and
that profile-disabled telemetry produces no network event.

### 2.4 Release Symbols and Diagnostics

Obfuscation may raise reverse-engineering cost but is not a security boundary.
Release symbols are encrypted, access-controlled release artifacts with
retention and deletion ownership. No Crashlytics, analytics or diagnostic
provider is enabled unconditionally: an approved release profile names the
provider, data fields, sampling, consent/lawful basis where applicable,
redaction, region/transfers, retention and incident access. Authentication,
message, child, health, payment and offline-intent payloads are excluded.

`SEC-DIAG-AC-001`: artifact and target-device tests prove symbols are retained
under the approved owner, prohibited fields are redacted before provider code,
and a profile with diagnostics disabled sends no diagnostic event.

### 2.5 Deep-Link Admission

A syntactically valid URI is untrusted input, not permission. Only schemes,
verified hosts and route kinds enabled by the signed release profile are
parsed. After authentication, NestJS resolves the canonical principal and
current tenant, school, capability and resource predicates before protected
data is fetched or an effect is offered. Unknown, stale, cross-principal,
cross-tenant and revoked links fail to a non-disclosing safe destination.
Push payloads and cached role labels cannot bypass that resolution.

`SEC-LINK-AC-001`: route tests cover malformed/oversized encoding, alternate
schemes/hosts, replay, signed-profile disablement, wrong principal/tenant/school,
revoked capability and inaccessible resource without protected-data leakage.

### 2.6 Local User Presence

Platform biometric/device-credential APIs may unlock an encrypted local cache
or provide a convenience user-presence check. They never establish canonical
identity, current capability, provider MFA assurance or permission for a
backend effect. Sensitive operations still require fresh server authorization
and any provider-owned step-up named by policy. Unsupported, cancelled,
lockout, enrollment-change and platform-error outcomes never silently skip a
required ceremony; the profile supplies an accessible provider-backed
alternative or the operation remains unavailable.

`SEC-PRESENCE-AC-001`: tests prove local success cannot authorize a revoked or
wrong-scope operation and every non-success state follows the profile's named
alternative without a fail-open branch.

---

## 3. Data Privacy and Jurisdiction Activation

`BP-LEGAL-001` in `docs/product/PRODUCT_SPEC.md` is the governing product
requirement. BrightPath does not claim blanket GDPR, POPIA, NDPA/NDPR or
pan-African compliance, and this engineering document is not legal approval.
No country may enter a production release profile until a versioned matrix,
approved by the named qualified owner, records at least:

- effective jurisdiction/law and date, controller/processor roles and all
  relevant subprocessors;
- each purpose/data class, minimum fields, lawful basis, child/guardian and
  sensitive-data conditions;
- residency, transfer mechanism, key/credential custody, recipient and
  provider boundaries;
- identity-verified access, export, correction, objection/restriction and
  erasure workflows, including third-party rights and lawful denial;
- retention trigger/period, legal hold, immutable-record correction, backups,
  tombstones and verified purge behavior; and
- incident threshold, clock origin, regulator/individual deadline and content,
  escalation owner, effective contact/runbook and exercise evidence.

The old US-region assertion, universal consent/guardian rule, generic cascade
delete, 72-hour deadline and 1/2/7/10-year retention numbers were unapproved
examples and are superseded. Runtime configuration and provider receipts must
prove the selected region and controls; vendor marketing language is not
evidence. A missing, expired or contradictory matrix disables only the
dependent data collection/capability and fails closed under `BP-GATE-AC-001`.

Automated tests must exercise cross-tenant/child disclosure, identity and
authority failure, legal hold, immutable financial/academic/audit history,
backup/tombstone handling, provider deletion, partial failure, retry and a
full incident exercise. Production completion additionally requires retained
target-environment evidence and named operational ownership.

---

## 4. Canonical Typed Error Contract

NestJS publishes one discriminated error envelope in OpenAPI, and the
TypeScript and Dart SDKs generate the same operation-specific union from it.
Clients do not infer behavior from free-form messages, raw provider errors or
HTTP status alone. The HTTP status and envelope `status` MUST agree; unknown
codes are safely represented as `UNKNOWN` without discarding the status,
request correlation or reconciliation requirement.

```json
{
  "success": false,
  "error": {
    "code": "SYNC.OPERATION.INDETERMINATE",
    "status": 409,
    "message": "The result is not yet known.",
    "safe_details": {
      "field_errors": [],
      "reason": "UPSTREAM_OUTCOME_UNKNOWN"
    }
  },
  "request": {
    "request_id": "opaque-correlation-id"
  },
  "operation": {
    "catalogue_operation_id": "attendance.mark.v1",
    "intent_id": "client-stable-intent-id",
    "effect_id": "opaque-server-effect-id",
    "state": "INDETERMINATE"
  },
  "reconciliation": {
    "required": true,
    "lookup_intent_id": "client-stable-intent-id",
    "lookup_effect_id": "opaque-server-effect-id",
    "cursor": null
  },
  "retry": {
    "policy": "RECONCILE_BEFORE_RETRY",
    "retryable": false,
    "after_ms": null
  }
}
```

The fields are normative:

- `code` is a stable registry value; removing or changing semantics is a
  versioned breaking contract change.
- `status` is the exact HTTP status. `message` is safe for display but never
  drives program logic.
- `safe_details` is an allowlisted, code-specific generated type. It excludes
  credentials, provider payloads, stack traces and identifiers whose
  disclosure would reveal another principal, tenant, school or resource.
- `operation.catalogue_operation_id` is the immutable operation **type** from
  the release catalogue. `intent_id` is the originating logical mutation
  instance across retries; `effect_id` is the opaque server durable-effect
  identity when one exists. These namespaces are never compared or substituted.
  A classified read or denial retains its known catalogue type even when
  `intent_id` and `effect_id` are null. `operation` is null only when routing
  failed before an operation could be classified.
- `reconciliation` states whether authoritative lookup is required and carries
  only the intent/effect identity or cursor needed by the generated lookup
  catalogue operation. A client
  cannot turn `INDETERMINATE` into retryable by local policy.
- `retry` is the server/generated operation policy:
  `NEVER`, `AFTER_REFRESH`, `AFTER_DELAY`, or `RECONCILE_BEFORE_RETRY`.
  `after_ms` is present only for a bounded server-advised delay. Transport
  libraries may not invent a broader retry class.

Provider-specific causes are mapped at the backend boundary into this registry
without making a provider or payment rail an activation default. Authentication
and authorization errors are non-enumerating. Validation failures use bounded
field identifiers, not reflected rejected values. Every log uses `request_id`
and, where safe, a hashed/internal operation reference rather than copying the
client envelope or provider response.

Acceptance criteria:

- `SEC-ERR-AC-001`: OpenAPI generation and both SDK conformance tests prove one
  exhaustive envelope, exact status agreement, stable code mapping and safe
  unknown-code preservation.
- `SEC-ERR-AC-002`: schema and adversarial tests prove each code exposes only
  its allowlisted `safe_details` and that authentication, tenant, school and
  resource denials do not disclose existence.
- `SEC-ERR-AC-003`: mutation tests prove catalogue type, intent and durable
  effect identities remain distinct and that the intent/effect identity plus
  `RECONCILE_BEFORE_RETRY` survive timeout, process death, duplicate delivery
  and unknown provider outcome; no generic client interceptor resends the
  effect.
- `SEC-ERR-AC-004`: generated web and Dart clients reject malformed envelopes,
  status mismatch, invalid retry combinations and reconciliation identity that
  does not match the authored intent/effect binding.
