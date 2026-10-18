# D3-SESSION: independent-review fix round (2026-10-07)

Status: implementation, unit, HTTP and real-PostgreSQL evidence only.
D3-SESSION remains OPEN; AUTH-WEB-AC-001 is not closed; no clause, finding or
ADR criterion is CLOSED by this document. Lane clone `lane-d3-session-bff`,
branch `feature/d3-session-bff`, from `c52a887a8`. The live repository,
Vercel, managed Supabase and production were not touched; PostgreSQL runs
used disposable local PostgreSQL 17 containers with isolated test data.

An independent reviewer found four major and five minor defects in the
activation and portal-transport commits. Every finding matched an existing
clause (no NEW-CLAUSE): INV-SEC-034, INV-SEC-027 and INV-SEC-028 were amended
in the same commits as their fixes, and the evidence-reporting finding falls
under INV-VERIFY-014 (the canonical receipt is the lane's backend evidence).

## Findings, fixes and proofs

| # | Severity | Clause | Defect | Fix commit |
| --- | --- | --- | --- | --- |
| F1 | major | INV-SEC-028 | `/auth` (`pages/Auth.tsx`) signs in through `loginWithUsernameOrEmail`, which still called the browser provider client; the guard refused it, so every valid credential showed "Invalid email or password" and the BFF login route was never requested | `c7ea4f899` |
| F2 | major | INV-SEC-034, INV-SEC-028 | the web-session `User` had no `email_confirmed_at`, so every production build (`VITE_ENV=production`) stopped every signed-in user at the verification gate | `8f6100e67` |
| F3 | major | INV-SEC-028 | the store published a 401/403 refusal as signed-out before re-reading; a lost cross-tab rotation flushed the shared offline queue, read stores and query cache and dropped the user, and a reload after access expiry flashed signed-out | `a8100cb26`, `d8bd8dc62` |
| F4 | major | INV-SEC-027 | intake runs before the throttler and every cookie request wrote a device-session row (interactive transaction, advisory lock, `user_sessions` update), so 429'd cookie traffic still wrote; Limits understated the cost | `4c07e5b2c` |
| F5 | minor | INV-SEC-028 | the guard test looped over the guard's own set; exhaustive classification then found unrefused session-acquiring members in supabase-js 2.111.0 | `6d2eb7fb8` |
| F6 | minor | INV-SEC-028 | `cache: 'no-store'`, `redirect: 'error'` and 403 handling were unpinned | `a8100cb26` |
| F7 | minor | INV-SEC-027 | the `/api` rewrite may collapse every address-keyed budget onto the portal proxy's address; preview planning gaps | `4c07e5b2c` (Limits) and this checkpoint |
| F8 | minor | INV-SEC-027 | the disabled-runtime case claimed a cookie-only fallback it never metered | `4c07e5b2c` |
| F9 | minor | INV-VERIFY-014 | the handoff's battery log digest did not match the receipt's `logSha256` | this checkpoint |

### F1: the shipped sign-in screen

`loginWithUsernameOrEmail` now runs the same exchange as `AuthContext.signIn`
in web-session mode: `passwordLogin()` (the store's login), identity-opaque
`GENERIC_LOGIN_FAILURE` for invalid credentials, the user-safe
throttled/unavailable copy, then `recordSuccessfulLogin()` over the cookie
transport; no provider user lookup and no `updateLastReauth`. The legacy
branch is byte-identical. `web-session-auth-ui.test.tsx` renders the real
`pages/Auth.tsx` inside the real `AuthProvider`, types and submits; it asserts
the login route was called once, the store and AuthProvider hold the
principal, the provider client was never called, the login record was posted,
the redirect hook left `/auth`, and nothing token-shaped is script-readable.
Sweep: every other `signInWithPassword` caller is a ceremony INV-SEC-028 Limits
lists as refused, or the settings password change; Limits now name the reset
form, the settings change, the gate's resend and reauth-gated operations.

### F2: provider-confirmed email instant

`BffWebPrincipalDto.emailConfirmedAt` (required, nullable `date-time`) is read
by `BffSessionLifecycle.emailConfirmedAt()` from `auth.users.email_confirmed_at`
(`deleted_at IS NULL`) at login, refresh and the principal read only, inside
the lifecycle's existing failure cleanup (a failed read issues no cookie and
revokes the new session). `profiles.email_verified` is not used: it defaults to
false and nothing synchronises it. The portal parser requires the field and
`webSessionUser` maps it to `email_confirmed_at`; ProtectedRoute is unchanged.
`backend/openapi.json` and `packages/dart-sdk` were regenerated through the
canonical scripts (only `dart format` routed through the `dart:3.12` image);
`regenerate_contract_apis.sh --check`, `mobile-dart-sdk.sh --check` and
`check-openapi-freshness.mjs` pass.

### F3 and F6: final outcomes only, the REFRESHING window, pinned fetch init

`#settle` is called only with final outcomes. `#refresh` re-reads `current`
after a 401/403 before settling. `#bootstrap` carries the outcome through
`current`, then the CSRF probe and refresh, and re-reads `current` after a
refused refresh, because a concurrent reload may have won the claim. A refused
principal read is final (signed-out). Subscriber-observed tests cover: a lost
rotation (no notification), reload after expiry (exactly `["signed-in"]`),
concurrent reloads (both signed-in, one rotation), refused principal read,
refused refresh confirmed by a refused read, refresh outage. Every transition
request is checked for `credentials: 'same-origin'`, `cache: 'no-store'` and
`redirect: 'error'`. Through the real AuthProvider, a lost rotation causes no
`offlineQueue.clearAll`, no null-user render, and adopts the fresh CSRF value.

Self-review then found that `a8100cb26` alone was not enough against the real
server (`d8bd8dc62`). `bff_claim_refresh` marks the row REFRESHING and
`bff_read_session` serves ACTIVE rows only, so while the winning tab's
provider call is in flight, another tab's refresh and its re-read of `current`
both get 401. The single re-read then published signed-out inside that window.
The fake backend had rotated atomically and hidden it. The store now re-reads
on a bounded backoff (250, 500, 1000, 2000, 4000 ms, about 7.75 s) while
`current` answers 401. A session, a 403 or an outage is final at once. A peer
notice is read once, because it follows a completed rotation or login. The fake
backend's `holdNextRefresh()` now models the claim. Tests cover a held
rotation (one 250 ms wait, no notification), concurrent reloads with a held
winner, and a revoked session exhausting the exact schedule into one
signed-out. Through the real AuthProvider on the real clock, another tab's
provider answers 100 ms into this tab's first wait with no flush and no
null render. The schedule is a module-private array rather than an exported
`Object.freeze`. Resolving `Object.freeze`'s lib overloads changed which
string literal TypeScript created first, which reprinted a pre-existing
`StaffDirectoryTab.tsx` TS2322 union as `"teacher" | "all" | …` and made the
portal typecheck ratchet report it as a new identity. A probe that reverted
only that expression restored the baseline order (`"all" | "teacher" | …`,
digest `f6450992…` present in the baseline).

### F4 and F8: intake validates without writing

`SupabaseStrategy.validateProviderAccessToken(token, { recordSession })` makes
recording explicit on the BFF path. The Passport (Bearer) path still records
per request. Cookie intake and the principal read pass `false`; login and
refresh pass `true`, so the provider session is recorded once at sign-in and
re-recorded at each rotation. Guard order is unchanged. Measured cost of a
refused cookie request: in AppModule's guard chain over HTTP, five 429'd cookie
requests caused five profile, five tenant and five revocation reads and zero
writes (one Bearer request still records). On real PostgreSQL across two
instances, the `user_sessions` row is byte-equal after admitted and refused
cookie traffic, `current` and a CSRF-bound effect, and refresh advances
`last_active_at`. Gate `[17]`'s BFF HTTP floor rose from 14 to 15. While the runtime is
disabled, cookie-only requests are metered by address (401, 401, 429), an
anonymous caller from that address shares the budget (429), and a Bearer
principal keeps its own.

### F5: exhaustive guard

The test now uses an independent 27-method refusal list. It classifies every
public method and namespace of the installed GoTrueClient as refused, or as
reviewed harmless with a stated reason. That found real gaps: `signInWithPasskey`,
`signInWithEthereum`, `signInWithSolana`, `registerPasskey`,
`linkIdentityIdToken`, `linkIdentityOAuth`, `unlinkIdentity` and the `passkey`
namespace were live, nested namespace members (`mfa.webauthn.register`)
crashed, and TypeScript-private session machinery (`_refreshAccessToken`,
`_saveSession`) was reachable at runtime. No portal code calls these today.
The guard now refuses all of them, plus `getClaims`/`fetchJwk`
(provider-token verification that reaches the network). supabase-js itself
reaches only `getSession`, `onAuthStateChange` and `signOut` from outside.

### F7: Vercel rewrite and owner preview checklist

The `/api` rewrite proxies to the backend's own Vercel deployment. Vercel's
request-headers documentation (`vercel.com/docs/headers/request-headers`)
says of `x-forwarded-for`: "Vercel overwrites this header and does not forward
external IPs to prevent spoofing, unless a trusted proxy is enabled for
Enterprise customers."
 Express trusts one hop
(`app-setup.ts`), so `req.ip` may become the portal proxy's egress address for
every user. That would collapse every address-keyed budget (login at 5/min,
the transition routes, anonymous public routes) across the platform. INV-SEC-027
Limits now state this. The owner-authorized preview must not proceed until:

1. **Non-production target.** Both rewrites hard-code
   `https://brightpath-backend-delta.vercel.app`, so a portal preview built
   from this branch proxies `/api` to the production backend. Point the
   preview at a non-production backend deployment (a preview-only rewrite or
   a dedicated preview project). Never use a production configuration.
2. **Build prerequisite.** Both `buildCommand`s run
   `scripts/portal-typecheck-ratchet.sh`, which fails on base and branch on
   `lib/monitoring/errorReporting/reporter.ts` `Sentry.setLevel` (2825
   diagnostics on both). Schedule the owner's Sentry repair before the
   preview, or no Vercel build can succeed.
3. **Checklist.** On the preview, prove: `/api/*` is served by the backend
   before the SPA fallback; `Set-Cookie` (`__Host-bp_session`, `Secure`,
   `HttpOnly`, `SameSite=Lax`, no `Domain`) survives the proxy; the backend
   receives exactly one `Cookie` header and one `Origin`; the
   backend-observed client address (`req.ip`, `X-Forwarded-For`) is the real
   client, not the portal proxy. Measure the last one from two distinct
   client networks. If it fails, no address-keyed budget may be relied on,
   and the rewrite or the trust-proxy model must change first.

### F9: battery evidence

The previous handoff reported "Run log sha256 `1a3801c3…`". The receipt for
that run (`.git/brightpath-verification/backend.json`, head `c52a887a8`)
records `logSha256`
`037f6eb5a497ac3ccf5fc74584143a656c1033489732180237fb609fb1631995`, and
`backend.log` hashes to exactly that. No retained artifact in the session
scratch trees hashes to `1a3801c3…`, so what it covered cannot be established.
It is withdrawn. Battery results are now reported only as the receipt's
`check` line plus its `logSha256`.

## Verification

- Backend: focused BFF suites (projection, lifecycle, service, authenticator,
  strategy, global intake HTTP, in-memory HTTP, runtime); auth, common and
  cache unit suites 127 files / 1937 tests; `tsc --noEmit` (build and full
  configs) exit 0; zero-warning `lint:ci`; `prisma validate`;
  `check-openapi-freshness.mjs` PASS (also an out-of-tree `nest build`);
  `regenerate_contract_apis.sh --check` PASS (98 APIs, 961 models);
  `mobile-dart-sdk.sh --check` PASS.
- Real PostgreSQL 17 (gate `[17]`'s template replay in a session-owned
  container): BFF HTTP 15/15 and BFF store 32/32. Gate `[17]`'s canonical runner
  stopped twice on this HEAD, at host load about 21-23, on the untouched
  finance-writer suite (two installment cases whose Prisma interactive
  transactions expired after 10 s). A run on a `c52a887a8` worktree fails
  identically. A scratch copy that records that section and continues passed
  every later section, BFF store 32/32 and BFF HTTP 15/15 included. The gate
  `[17]` wrapper itself was not re-run this round.
- Portal: the full suite in gate `[21]`'s exact environment on the final code,
  2,400 files / 22,856 tests in three shards (floor 22,591), all exit 0
  (shard logs `fae3d2b8…`, `a4d37c34…`, `4dbc8c2d…`). The web-session and
  legacy sign-in suites pass 19 files / 180 tests. ESLint shows zero warnings
  on touched files. The typecheck ratchet is unchanged at 2825 diagnostics;
  its only new identity is the pre-existing `reporter.ts` `Sentry.setLevel`.
  The first REFRESHING-window revision did add one, a reprint of a
  pre-existing `StaffDirectoryTab.tsx` union caused by `Object.freeze`, and
  was corrected by amending that commit before it was pushed (see F3).
- Gates: [1] [2] [3] [8] (semgrep 0/0) [11] [33] [34] [34b] [36] [41] [42]
  [44] [46] [52] [54] [56], plus the direct-DB, query-drift, cross-surface
  and resolved-error scans, all PASS. Gate [43] fails identically on
  `c52a887a8` and this HEAD (the pending `20260906020000` BFF RPCs).
- Canonical backend battery: it passed at `daa2d0356` (1733/1733 suites,
  25,231/25,231 tests, coverage 99.31/99.00/99.24/85.00; receipt `logSha256`
  `3a50f80d1bb2daecf8ad4bf950185e6e486621e28f2f81214f196170886fcc43`). That run
  is superseded because the receipt binds the exact HEAD. It is re-run once on
  the final HEAD after this documentation commit, and its `check` line and the
  receipt's `logSha256` are reported in the handoff, never a separately
  computed digest.

## Mutation proofs

Each mutant was applied as one exact replacement and run against its test
(expected failure). The file was then restored and checked byte-identical
by SHA-256, and the test re-run (expected pass). All 32 were killed:

| Mutant | Result |
| --- | --- |
| F1 `/auth` web-session branch removed | 2 failed / 2 |
| F1 non-generic credential failure message | 1 failed / 2 |
| F1 login record skipped | 1 failed / 2 |
| F2 `webSessionUser` drops `email_confirmed_at` | 1 failed / 10 |
| F2 parser accepts a projection without the field | 1 failed / 9 |
| F2 projection omits the field | 5 failed / 26 |
| F2 any non-null column read as confirmed | 2 failed / 34 |
| F2 `current()` projects a fixed null | 2 failed / 45 |
| F2 (real PostgreSQL) confirmation read cast to text | 1 failed / 15 |
| F3 refresh publishes the refusal before re-reading | 2 failed / 19 |
| F3 bootstrap publishes the expired-access 401 | 2 failed / 19 |
| F3 bootstrap does not re-read after a refused refresh | 1 failed / 19 |
| F3 (REFRESHING) no bounded re-read loop | 4 failed / 21 |
| F3 (REFRESHING) schedule shortened to one wait | 1 failed / 21 |
| F3 (REFRESHING) bootstrap's lost claim read once | 1 failed / 21 |
| F3 (REFRESHING) in-session refresh read once | 3 failed / 21 |
| F4 cookie intake records again | 2 failed / 36 |
| F4 (real PostgreSQL) cookie intake records again | 1 failed / 15 |
| F4 strategy ignores the flag | 2 failed / 59 |
| F4 login no longer records | 1 failed / 34 |
| F5 `setSession` unrefused | 1 failed / 4 |
| F5 `exchangeCodeForSession` unrefused | 1 failed / 4 |
| F5 `signInWithPasskey` unrefused | 1 failed / 4 |
| F5 `passkey` namespace live | 1 failed / 4 |
| F5 private machinery reachable | 1 failed / 4 |
| F5 nested namespace members unrefused | 1 failed / 4 |
| F5 installed method unclassified (simulated upgrade) | 1 failed / 4 |
| F6 `cache: 'no-store'` dropped | 1 failed / 19 |
| F6 `redirect: 'error'` dropped | 1 failed / 19 |
| F6 `credentials: 'include'` | 1 failed / 19 |
| F6 `#settle` keeps state on 403 | 2 failed / 19 |
| F8 tracker keys cookie-bearing requests on the raw cookie | 1 failed / 9 |

Five of these are the mutants the reviewer reported surviving: no-store,
redirect, settle-on-refused, `setSession`, `exchangeCodeForSession`.

## Exact sources

| Source | SHA-256 |
| --- | --- |
| `backend/src/auth/dto/bff-web-session.dto.ts` | `3e6ef0908999feb1706dfedcc12abdc3e7f33c488f66bcb7e8e6683448f4bb01` |
| `backend/src/auth/bff-session-lifecycle.helper.ts` | `2cf46d409145d375d66c747e34b5b65cca642bddcc6bf9b444709a54da606ee7` |
| `backend/src/auth/bff-web-session-projection.helper.ts` | `491dec4616a15b91e353cbbc2af711cc10b158d8a08e093a9dd9f977f6a85316` |
| `backend/src/auth/bff-web-session.service.ts` | `8060bb50493cb45a1730727a915d3e5c128d86138b0bb0cfaffbf16b8bc617d6` |
| `backend/src/auth/bff-session-authenticator.ts` | `7d898203bab996fd93348cb1e58538f80cd42e6e48eb13848b03354cfc49d627` |
| `backend/src/auth/supabase.strategy.ts` | `71fd2ba10bf1b2040bd928c782e83169ebdaa28471b1299c9eabd20f673d370a` |
| `backend/openapi.json` | `8260fbadc0c941fe108ace4b79e9e58962103be1d4fea8b112c0e564874a3185` |
| `packages/dart-sdk/lib/src/model/bff_web_principal_dto.dart` | `b62a07e467de2810e2f33304c6b4f6459c3558c564aceba513a0c3d0dc35ebb6` |
| `apps/portal/src/lib/auth/usernameAuth.ts` | `a931de0fdb69c79a5ee96175c66275736ad3e3abc4e87b4ac2c75edb0ccf9ccf` |
| `apps/portal/src/lib/auth/web-session/store.ts` | `61f699adbb2662d81d3fb8536f91c76222afb2152b0712125a6eb0d5290731d4` |
| `apps/portal/src/lib/auth/web-session/contract.ts` | `4613bec6ec4c008b6299e40a5511283b12f9bb3ba3a93942b8e5591d6db32967` |
| `apps/portal/src/lib/auth/web-session/user.ts` | `2d387bee0a105cc61ccd5c789898ef2bbd3c7fe33f1ca846b9553962b0b5f4c1` |
| `apps/portal/src/lib/auth/web-session/supabase-guard.ts` | `147d9a62847764ab8e1654e437572467bc39e5b945a5209da1ebc7203144774f` |
| `scripts/run-r124-finance-postgres-regression.sh` | `9578d24d8122186a2e0073011010dbaec7d7f4f1e99234c5d7073fd66ac8ecf4` |

## Remaining proof and recovery

No real browser, Vercel proxy, client-address preservation, `Set-Cookie`
preservation, real identity provider or production configuration is claimed.
A refused cookie request still costs up to five indexed reads. Dropping excess
before any read needs a pre-intake meter (by address with a NAT-sized budget,
or by session) that is not built. `user_sessions.last_active_at` for portal
sessions now reflects login and refresh only. Recovery is unchanged: build
without `VITE_ENABLE_BFF_WEB_SESSION` (legacy transport) or leave
`BFF_WEB_SESSION_ENABLED` unset. Never re-enable browser-persisted provider
tokens as a production fallback.
