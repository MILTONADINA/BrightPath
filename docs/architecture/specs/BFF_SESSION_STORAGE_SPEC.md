# BFF session custody and durable transitions

Implementation contract for accepted ADR-005, AUTH-WEB-AC-003/007/010 and
INV-CONTRACT-012. This is an additive, non-activated D3-SESSION slice, not
evidence that portal authentication has migrated.

## Credential custody

- Generate 32 random bytes per opaque handle. An explicit key-version prefix
  selects an allowlisted server-only HMAC-SHA-256 key; retain only the keyed
  digest, never the handle, in PostgreSQL. The digest is not a credential.
- Encrypt the provider access/refresh pair with AES-256-GCM, a fresh 12-byte
  nonce and a 16-byte tag. Independent 32-byte keys are supplied by trusted
  server configuration, not derived from user input or the database. There is
  no fallback to the application's legacy encryption service or key.
- Authenticate the envelope version, key version, session ID, verified user ID,
  explicitly tagged identity/tenant scope and generation as associated data.
  Moving ciphertext between rows, scopes or generations must fail.
- Write with the active key; read only explicitly retained versions. Removing
  an old version fails closed. Never guess another key after authentication
  failure. Production custody, overlap retirement and disaster recovery remain
  release gates; unit tests do not approve production keys.
- Accept only canonical bounded encodings and the exact provider token-pair
  shape. Each token is a nonempty string of at most 16 KiB. Failures contain no
  input, credential, key, cookie or underlying cryptographic error.

## Durable authority

Use a separate server-authentication table, not the advisory `user_sessions`
audit table. A pretenant row is explicitly `identity` scoped and grants no
business authority; a `tenant` row must have the server-derived tenant ID.
Missing scope never means all tenants. Every use must revalidate live principal
and applicable resource authority before effects.

Refresh claims ACTIVE → REFRESHING with one generation/attempt CAS before
provider I/O, without holding a transaction across the network. Only the same
attempt may finalize, before idle/absolute expiry and absent revocation. Rotate
the handle and encrypted token generation together. Another instance must not
reuse the old refresh token. A failed or ambiguous provider exchange requires
reauthentication; a lease timeout is not permission to replay it. Revocation is
terminal and wins over late finalization. Missing/corrupt rows deny.

The additive migration uses an identity-scoped principal epoch and single-use,
expiring login attempts captured before the provider ceremony. Session creation
must match the attempt's verified user and current epoch. Global BFF logout
increments the epoch under the same principal row lock as creation/refresh;
it does not alter native provider-session tracking. Every session read and
refresh checks the epoch. A fresh authentication attempt is required after a
fenced attempt; never relabel an old attempt with the new epoch.

All mutations lock the principal before session state. Refresh has a bounded
attempt deadline and finalizes only the exact generation/attempt. Expired
claims never become reusable. Successful rotation retains the prior keyed
handle digest solely as a revocation locator: it may revoke that one session
after a refresh/logout race, but can never authenticate or refresh. The HTTP
adapter must still validate exact Origin/Fetch Metadata and session-bound CSRF
before using this logout-only lookup. No plaintext handle is retained.

State changes and minimal typed events commit in one transaction; event-write
failure rolls back authority changes. Terminal rows erase their encrypted
credential material. Scope/identity/absolute expiry never change in place.
Lifetime and attempt deadlines are supplied by the reviewed server policy,
validated against database time; this storage layer grants no default lifetime.
Privileged store arguments are never accepted directly from a browser DTO.
No client role may access these tables or functions. RLS is enabled, but the
service role's explicit predicates and transitions are the server boundary.

The new tables form a closed **server-managed identity-session** data class.
Principal epochs and login attempts have no tenant because they grant identity
ceremonies only. Sessions carry an explicit identity/tenant tag; events inherit
their verified user/session binding. Expired attempt/history/event cleanup and
backup/retention policy require operational approval and evidence before this
secret-bearing storage is activated. Existing native/session tables are not
backfilled or changed by this migration.

## Backend adapter and identity validation

### Provider exchange and orchestration

Password and refresh exchange use one explicit POST to the configured provider's
`/auth/v1/token` password or refresh_token grant. Configuration is server-owned:
one canonical HTTPS project origin, API key and bounded timeout. Never forward
browser headers, Authorization, cookies, redirect targets or provider URLs.
Disable redirect following, credential inclusion, persistence, auto-refresh and
application retries. The timeout covers response headers and streamed body;
bound decoded response bytes to 256 KiB and each token to the custody limit.
Treat the returned JSON as untrusted; retain only the nonempty bounded access
and refresh token pair with bearer token type. Verify the access JWT separately
through the canonical validator before using any identity or creating authority.
Provider user metadata and unsigned expires_in fields do not establish identity
or session lifetimes. Never surface raw provider payloads, transport errors or
credentials. Denied credentials yield a generic authentication failure;
transport, rate-limit, timeout, redirect and malformed-response failures yield
generic unavailability. Ambiguous refresh never triggers another exchange.

The initial password operation is email/password only; other already-required
ceremonies remain separate open work, not removed from delivery scope. Before
the password exchange, resolve at most two matching non-deleted, non-anonymous,
non-SSO auth identities privately from the canonical auth schema and require an
unambiguous ID. Capture its durable login-attempt epoch before provider I/O and
require the verified provider subject to match it. This is not a public email
or account-discovery API. Unknown/ambiguous identity receives the same generic
authentication failure; anti-enumeration timing and rate-limit behaviour require
joined endpoint/provider evidence before activation.
Case-insensitive identity lookup must use literal equality, never unescaped
LIKE/ILIKE patterns: `_`, `%` and backslash in an address are data, not selectors.

Refresh must claim the current handle before provider I/O and validate the new
provider principal against the claim's immutable user/tenant scope before CAS
finalization. It does not authenticate the expired old access token as a
prerequisite. A provider/validation/finalization failure attempts the exact
claim's terminal transition; failure to record it does not allow retry or reuse.
If finalization committed before its acknowledgement was lost, the old attempt
can no longer fence the now-ACTIVE row. Also attempt revocation through the
original handle's historical locator on refresh failure. If session creation
commits before acknowledgement is lost, the store adapter retains its generated
handle long enough to attempt revocation before propagating failure. Cleanup
outage can leave undisclosed server custody until expiry/operational cleanup;
it never permits a success response, automatic retry or publication of a handle.
Uncommitted refresh failures remain durably fenced. Do not swallow a durable failure and
claim refresh succeeded. Idle/absolute expiry and claim deadline are bounded by
the stored lifetimes and explicit reviewed server policy, not browser input or
provider JSON. Return only the new handle and backend principal internally;
HTTP must use a separate allowlisted browser DTO. Logout uses the store's
revocation-only locator; no provider access-token validity or ordinary ACTIVE
read is required, and the HTTP CSRF boundary is still mandatory.

Provider contract reference: [Supabase Auth OpenAPI](https://github.com/supabase/auth/blob/master/openapi.yaml).

`BffSessionStore` must parameterize all routine calls, derive handle digests
server-side, require exact acknowledgement types/cardinality, bind returned
rows to the requested hash/state/attempt and authenticate ciphertext before
releasing private material. It never returns database rows as browser DTOs.
An undecodable claimed refresh remains fenced; it cannot trigger an automatic
retry of possibly consumed provider credentials. Missing functions/tables yield
the identified pending-migration response; other database failures yield a
redacted storage-unavailable response, never raw query/driver details.

`BffSessionAuthenticator` verifies the provider token's signature, configured
issuer/audience/algorithm, expiry and required session claims before reaching
the same `SupabaseStrategy.validate` account/tenant/provider-revocation boundary
as native Bearer intake. Verification uses one constructor-time, runtime-frozen
configuration, kept in a runtime-private field. The validated user and current
tenant must match the stored binding. After asynchronous account validation,
reload durable authority and require the same session/user/scope/tenant/generation;
logout or rotation during validation cannot preserve the earlier grant.

The result is a backend principal only, not a browser projection. The runtime
registers these classes only when it is enabled; the application-wide intake
that consumes them is mounted under INV-SEC-027 (see the HTTP request boundary
section) and is inert while the runtime is disabled.
Impersonation/context-switch, onboarding elevation and all other ceremonies
need their own joined adapter integration; the base identity intake does not
implicitly enable them or bypass their authorization.

## Evidence and recovery

### HTTP request boundary (AUTH-WEB-AC-002/004/010)

The ordinary BFF API accepts browser fetch/XHR requests, not document, image,
form, or OAuth callback navigation. Configure one exact canonical HTTPS portal
origin per deployment; never infer it from Host, Forwarded, Referer, an arbitrary
preview URL or a caller header. Require `Sec-Fetch-Site: same-origin`,
`Sec-Fetch-Mode: cors` or `same-origin`, and `Sec-Fetch-Dest: empty` for every
cookie API request. GET/HEAD may omit Origin (normal same-origin browser
behaviour); if present it must match. Every other method requires exact Origin
and the custom `X-BP-CSRF` header. OPTIONS is a transport preflight, never an
authenticated business request. Unsupported/missing metadata fails closed;
compatibility must be proved on admitted browsers rather than relaxed silently.

Require one canonical unquoted `__Host-bp_session` cookie. Reject duplicates,
malformed encodings and any accompanying Authorization header (including empty
or non-Bearer forms); never choose between competing credentials. Sensitive
header multiplicity must be checked against Node's raw headers, not a cookie
parser that discards duplicate names. Bound header parsing before store I/O.

The CSRF value is an HMAC-SHA-256 over a domain-separated, unambiguous tuple of
the exact origin and opaque handle using that handle version's server-only
HMAC key. This is not the stored handle digest. It reveals neither cookie nor
provider credentials, changes on handle rotation, and is compared in constant
time. A value from another handle, origin or key version cannot authorize a
write. Obtain it only through a validated no-store session response; keep it in
memory, not a cookie, URL or persistent queue. A prior handle plus its matching
CSRF may request logout only via the existing revocation-only history lookup;
it must not pass normal authentication. No automatic refresh is performed by
request intake. Provider ceremonies and callbacks require their separate
single-use preauthentication/state contracts, not an exemption from this policy.

The implementation candidate uses explicit `SameSite=Lax` with Secure,
HttpOnly, Path=/ and no Domain. Lax permits a separate top-level OAuth return;
it does not authorize that callback or relax API request checks. Issuance
requires an explicit bounded expiry and configured maximum age; deletion uses
the identical scope and flags with Max-Age=0. Session responses require private,
no-store plus CDN no-store headers. These helpers do not establish HTTPS/proxy
trust, CORS, cache or routing conformance in Vercel; exact production routing,
cookie attributes, lifetime policy and browser compatibility remain activation
gates. No lifetime default or production origin is introduced by this slice.

Credential intake must run before subscription, forced-password and MFA global
guards. Its principal remains subject to all existing resource/role guards and
sync replay identity checks. A helper/component test never proves this ordering
in the composed application; the joined HTTP integration must do so explicitly.
AppModule mounts it as `BffGlobalIntakeGuard` immediately after release
admission and before the throttler and those policy guards (INV-SEC-027); with
the runtime disabled it is inert. `bff-global-intake.http.spec.ts` instantiates
AppModule's own APP_GUARD providers in declaration order and proves the order
through outcomes that only that order can produce, and the two-instance
PostgreSQL proof below runs the same provider list against real tables.

Design reference: [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

### Transition endpoints and runtime configuration (AUTH-WEB-AC-001/002/003/004/007)

`POST auth/web-session/login`, `GET auth/web-session/current`,
`GET auth/web-session/csrf`, `POST auth/web-session/refresh` and
`POST auth/web-session/logout` are the explicit transition routes
(`@BffTransition()`). The ordinary intake guard skips exactly those routes and
no others; each applies its own contract through the reviewed policy:

- Ceremony intake (login, logout, CSRF probe): single sensitive headers, no
  `Authorization` header at all, `Sec-Fetch-Site: same-origin`, `cors`/
  `same-origin` mode, `empty` destination, exact Origin on writes (and when
  present on reads), and `application/json` whenever a Content-Type is
  declared. A presented cookie is never authority; one that no longer parses
  (for example a retired key version) counts as absent so login can replace it
  and logout can clear it. Login revokes a presented, replaced handle only after
  the new session exists, best effort.
- Ordinary session intake (current, refresh): canonical cookie, mixed
  credentials denied, CSRF mandatory on refresh. Refresh does not authenticate
  the expired access token; `current` does, so a browser that reloads after
  access expiry obtains the CSRF value from the probe and then refreshes.
- Logout with a usable cookie requires the CSRF value and revokes through the
  historical locator; with no usable cookie it only clears the cookie.
- The CSRF probe computes the handle-bound value with no storage or provider
  I/O; it is useless without the HttpOnly cookie the caller already holds.
- The browser DTO is an explicit allowlist: user id, email, tenant id, scope,
  forced-password flag, CSRF value and access/idle/absolute expiries. No token,
  handle, raw claim or provider metadata is ever projected.
- A denied refresh keeps the cookie: a losing concurrent claim is
  indistinguishable from revocation and must not evict the winner's cookie.
  Login replaces the cookie; logout clears it.

Runtime configuration is server-owned and read once from the environment:
`BFF_WEB_SESSION_ENABLED` (exactly `true`), `BFF_PORTAL_ORIGIN`,
`SUPABASE_URL` (provider origin), `BFF_PROVIDER_API_KEY` (publishable key,
never the service role), `BFF_PROVIDER_TIMEOUT_MS`, `BFF_SESSION_ACTIVE_KEY_ID`,
`BFF_SESSION_KEYS` (`id:handleKey:encryptionKey` base64url 32-byte pairs, at
most eight), `BFF_SESSION_IDLE_SECONDS`, `BFF_SESSION_ABSOLUTE_SECONDS`,
`BFF_LOGIN_ATTEMPT_SECONDS` and `BFF_REFRESH_ATTEMPT_SECONDS`. No default
exists for any of them; bounds are safety rails, not approved lifetimes. An
unset flag yields a disabled runtime whose routes answer 503; an enabled but
invalid configuration refuses to start. Refusals name the variable, never the
value. The cookie maximum age equals the absolute lifetime. Approved production
values, key custody and rotation rehearsal remain release evidence.

Rate limits are declared per route. The global throttler keys an ordinary
request on its validated cookie principal (only through the intake's private
request/principal bridge), otherwise on a verified Bearer subject, otherwise on
the client address (INV-SEC-027); one principal has one budget across portal
and native credentials. The five transition routes are not authenticated by
the intake, so login, CSRF probe, current, refresh and logout remain metered by
client address and their budgets are still shared behind one school NAT; their
sizing against measured cohort NAT populations is open.

Custody tests exercise real Node cryptography: independent instances, key
overlap/removal, fresh nonces, tampering, row/scope/generation substitution,
malformed/bounded inputs and redacted failure. Durable transitions additionally
need a real isolated PostgreSQL test with independent clients and refresh vs
revocation/expiry races. Browser/provider/routing evidence belongs to the joined
journey and remains open until implemented.

Gate `[17]`'s owned PostgreSQL runner executes
`backend/src/auth/bff-session-store.integration.spec.ts` with a separate BFF
database and a floor of 32 cases (31 actual database cases plus one no-network
admission case), then `backend/src/auth/bff-web-session.postgres.integration.spec.ts`
with a floor of 15 (14 two-instance HTTP/database cases plus one admission
case). For the latter the runner replays a hermetic bootstrap, the vendored
baseline, the applied ledger, the platform service-role grants and then this
migration into `brightpath_bff_http_template`; every run copies the template
into a generated database, never connecting to the template itself. An
unprovisioned generic Jest run checks admission only and cannot meet either
floor or prove SQL behavior. The owning runner is shared by the local CI mirror
and code-quality CI.

Cookie authentication stays off until a release profile sets
`BFF_WEB_SESSION_ENABLED=true` with approved origin, lifetimes and keys; the
installed routes answer 503 and the global intake is inert until then. Recovery
from compromised/unavailable custody is session revocation and re-login, never
restoring browser-persisted provider tokens. Redacted creation/rotation/denial/
revocation metrics and production key/backup runbooks remain open ADR-005 work.

Cryptographic API reference: [Node.js authenticated encryption](https://nodejs.org/api/crypto.html#ciphersetaadbuffer-options).
