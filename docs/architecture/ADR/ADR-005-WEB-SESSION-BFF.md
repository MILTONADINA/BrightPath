# ADR-005: Keep Web Authentication Tokens Behind a Same-Origin BFF

- **Status:** Accepted; implementation is an open release blocker
- **Decision owner:** BrightPath technical owner
- **Accepted:** 2026-09-04
- **Supersedes:** browser-persisted Supabase sessions and the blueprint claim
  that Supabase encrypts tokens in `localStorage`

## Context

The portal currently creates a browser Supabase client with `persistSession:
true` and a storage adapter backed by ordinary `localStorage`. Both the access
token and rotating refresh token are consequently readable by any JavaScript
that executes in the portal origin. JWT signing protects integrity; it does
not encrypt the token or make Web Storage safe from XSS. The blueprint also
claims, incompatibly, that the access token lives only in memory and the
refresh token is in an HttpOnly cookie.

BrightPath already requires all browser business-data access to traverse
NestJS. That makes a backend-for-frontend session boundary practical: the
portal does not need a provider bearer token to query business data. The
production backend and portal run on Vercel, so the design must also avoid
third-party-cookie dependence between unrelated preview or `vercel.app`
origins and must survive disposable backend instances.

## Decision

The production portal will use a **same-origin backend-for-frontend (BFF)
session**. Flutter and explicitly authorized non-browser clients continue to
use short-lived Supabase Bearer tokens; this decision does not weaken their
native secure-storage requirements.

1. Portal login, signup, OAuth completion, refresh, recovery, reauthentication,
   MFA session elevation, and logout are mediated by versioned NestJS auth
   endpoints. Redirecting to an identity provider is not authority; NestJS
   owns the code exchange and resulting session transition.
2. The browser receives no Supabase access token or refresh token. It receives
   a cryptographically random opaque session handle only in a cookie named
   `__Host-bp_session`, with `Secure`, `HttpOnly`, `Path=/`, no `Domain`, and an
   explicitly reviewed `SameSite` policy. The plaintext handle is never stored
   server-side; PostgreSQL stores a keyed hash plus bounded session metadata.
3. Supabase refresh material is encrypted at rest with a versioned server-only
   key held in Vercel's secret store. Key rotation supports an overlap/read-old
   and write-new period, is rehearsed, and never logs token or cookie material.
   Database/RLS access, backup treatment, deletion, and incident recovery are
   documented for this new secret-bearing data class.
4. Session creation, provider refresh-token rotation, concurrent refresh,
   revocation, idle/absolute expiry, MFA elevation, and handle rotation use
   database compare-and-swap or transactions. A failed or ambiguous step fails
   closed and cannot resurrect a terminal session or accept a replayed handle.
5. Portal requests use a same-origin `/api` route before cookie authentication
   is enabled. Vercel routing must place the API rewrite ahead of the SPA
   fallback and preserve response cookies. Production configuration must not
   rely on a cookie shared between unrelated `vercel.app` sites.
6. Every cookie-authenticated unsafe request requires an exact allowed Origin,
   valid Fetch Metadata, and a session-bound unpredictable CSRF value in a
   custom header. Missing/invalid signals fail closed. CORS never uses a
   wildcard with credentials. A request carrying both the portal cookie and a
   Bearer token is rejected as ambiguous.
7. The NestJS authentication boundary derives one canonical principal from
   either the BFF session or the native Bearer token, then revalidates current
   user, tenant, organization scope, role, subscription, MFA, and revocation
   state. Client claims and cached roles never grant authority.
8. Portal code, service workers, offline queues, telemetry, error reports, and
   caches may not persist or expose credentials. On reconnect, queued intent
   obtains current session/CSRF state and remains subject to normal
   idempotency, authorization, and conflict checks.
   This applies to every web authentication flow, including support elevation
   (SEC-039), not just provider access/refresh tokens: no authentication or
   elevation credential may be returned in a script-readable response, cookie,
   application state or browser store. Elevation authority is durably bound to
   the authenticated BFF session. Display state and CSRF proofs are not bearer
   authentication credentials; copying them cannot authenticate or elevate a
   different session. Stop, expiry, logout and session revocation terminate
   that authority server-side. Any retained native token contract must refuse
   the browser channel and cannot redeem a web-only elevation id.
9. The existing browser-persisted Supabase session remains a documented
   non-conformance only during migration. It is not accepted production risk,
   and no release evidence may describe it as encrypted or complete.

## Acceptance criteria

- **AUTH-WEB-AC-001 — No script-readable provider credential:** after login,
  refresh, OAuth, recovery, MFA, reload, cross-tab activity, offline use, and
  logout, browser storage, application state, logs, telemetry, and service
  worker caches contain no Supabase access or refresh token. A browser test
  fails when a seeded token-shaped canary becomes readable.
- **AUTH-WEB-AC-002 — Cookie contract:** the exact production response sets only
  the opaque handle with all required cookie attributes, no `Domain`, bounded
  expiry, and no cacheable credential-bearing response. HTTP, malformed host,
  subdomain injection, and preview-origin misuse are rejected.
- **AUTH-WEB-AC-003 — Session integrity:** stolen database rows without the
  plaintext handle, guessed handles, old rotated handles, revoked sessions,
  expired sessions, duplicate refreshes, and interrupted rotation cannot
  authenticate or resurrect a session.
- **AUTH-WEB-AC-004 — CSRF and credential confusion:** cross-site form, fetch,
  redirect, missing/null/wrong Origin, invalid Fetch Metadata, missing/stale
  CSRF header, wildcard CORS, and cookie-plus-Bearer requests are denied before
  a business effect. A valid same-origin request still succeeds.
- **AUTH-WEB-AC-005 — Live authority:** role, tenant, organization,
  subscription, account-status, MFA, and session revocation changes take effect
  at the next protected boundary; an old portal page or offline queue cannot
  preserve prior authority.
- **AUTH-WEB-AC-006 — OAuth and recovery binding:** PKCE verifier, OAuth state,
  redirect destination, password recovery, invitation, and MFA challenge are
  single-use, time-bounded, origin-bound, and cannot be swapped between users,
  tenants, browsers, or concurrent attempts.
- **AUTH-WEB-AC-007 — Disposable-instance operation:** independent Vercel
  instances can create and consume the same valid session, while concurrent
  refresh/revocation has one deterministic outcome and no process-memory
  correctness dependency.
- **AUTH-WEB-AC-008 — Offline recovery:** offline pages expose only the minimum
  previously authorized local data, clearly show stale/locked state, persist no
  credential, and revalidate session plus authorization before any replay or
  newly sensitive reveal.
- **AUTH-WEB-AC-009 — Detection and containment:** redacted metrics and audit
  events cover creation, rotation, denial reason, revocation lag, refresh
  failure, suspected replay, CSRF denial, and provider outage. Operators can
  revoke one/all sessions, disable portal cookie auth, and force re-login
  without affecting Flutter Bearer validation.
- **AUTH-WEB-AC-010 — Mutation proof:** reverting each enforcement boundary
  (token-storage prohibition, cookie flags, handle hashing, rotation CAS,
  origin/CSRF validation, authority recheck, log redaction, and API-before-SPA
  routing) makes its focused adversarial test fail; restoring it passes.
- **AUTH-WEB-AC-011 — Support elevation custody (SEC-039):** the browser start
  response contains only display state (elevated, target, reason and expiry),
  never an elevation credential or an additional readable cookie. A copied
  response/storage entry cannot elevate another session, even for the same
  actor, or be redeemed through the native contract. Stop, expiry, sign-out and
  revocation end durable authority without removing the start/stop audit trail.
  A non-platform caller cannot start browser support access. The operation
  remains absent from release 1 (O-05-2); local tests do not activate it.

## Migration and recovery

Implementation proceeds as a reversible dual-stack migration: add the durable
server session schema and backend endpoints; prove refresh/revocation races;
add and verify same-origin Vercel routing; switch a non-production portal to
BFF sessions; exercise OAuth/recovery/MFA/offline flows; then remove browser
Bearer/session persistence and its direct Supabase auth calls. Dual-stack means
the backend can authenticate Flutter Bearer tokens and portal BFF sessions; it
does not permit one browser request to use both.

Rollback disables new BFF session creation, revokes BFF rows/cookies and
promotes the last known-good BFF artifact/configuration. If no safe BFF exists,
the portal enters an explicit auth-unavailable/maintenance state while native
Bearer behavior remains independently governed. The browser `localStorage`
provider-session path is permitted only as isolated pre-production migration
evidence; it is never a production fallback or a masterpiece-complete state.
The exact tested artifact, migration status, custom-domain/rewrite behavior,
secret-key version, dashboards, and rollback drill are release evidence.

## Consequences

- The portal gains a materially smaller credential-theft blast radius and one
  backend authorization boundary, at the cost of new state, CSRF controls,
  identity-provider proxy flows, and operational key management.
- Auth availability now depends on the BFF and PostgreSQL as well as Supabase
  Auth. Degraded behavior must be explicit; cached client state cannot pretend
  the session is current.
- This ADR is a design decision, not proof of implementation. BrightPath is not
  production-ready under this decision until every acceptance criterion has
  retained independent evidence in the real target topology.
