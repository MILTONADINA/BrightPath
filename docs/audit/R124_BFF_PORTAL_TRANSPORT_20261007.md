# D3-SESSION: same-origin portal web-session transport (disabled by default)

Status: implementation and unit-canary evidence only; D3-SESSION remains OPEN
and AUTH-WEB-AC-001 is not closed. NEW-CLAUSE INV-SEC-028. Lane clone
`lane-d3-session-bff`, branch `feature/d3-session-bff`; the live repository,
Vercel, managed Supabase and production were not touched.

## Selector and authority

The portal selects the transport at build time: only the exact value
`VITE_ENABLE_BFF_WEB_SESSION=true` enables web-session mode (documented in
`apps/portal/.env.example` as `false`; `.env.production` is unchanged). The
backend's existing `BFF_WEB_SESSION_ENABLED` remains the runtime authority:
while it is unset the web-session routes answer 503 and the portal reports
sign-in as unavailable. There is no runtime fallback to a browser-persisted
provider session (ADR-005 §9), so a web-session build against a disabled
backend cannot sign in; a legacy build is unchanged.

## Changed boundary

- `@brightpath/shared/api` `createWebSessionApiClient`: same-origin relative
  base path only (absolute, protocol-relative, query and backslash bases
  throw); `withCredentials: false`; deletes any caller-supplied
  `Authorization`; adds the in-memory `X-BP-CSRF` value to every unsafe
  method; unwraps the `{ success, data }` envelope; on 401 one single-flight
  session refresh and one retry (the retried 401 stays marked `_retry` for the
  terminal handler); on the backend's generic stale-CSRF refusal, one CSRF
  re-probe and one retry; MFA 403s and safe methods never re-probe.
- `apps/portal/src/lib/auth/web-session/`: strict projection parser (copies
  only principal, CSRF and three instants; UUID and scope/tenant coherence);
  the five transition routes over same-origin `fetch` (`credentials:
  'same-origin'`, `cache: 'no-store'`, `redirect: 'error'`); an in-memory store
  (bootstrap = `current`, then CSRF probe + refresh after access expiry;
  single-flight refresh; a tab that lost a cross-tab rotation re-reads the
  shared cookie's session (**correction, independent review 2026-10-07:** it
  first published signed-out, which through AuthProvider flushed the shared
  offline queue and read stores and dropped the user, and a reload after access
  expiry did the same with a redirect flash; the store test checked only the
  final snapshot. Fixed in the review-fix round, see `DELIVERY_PLAN.md`);
  `logout` clears local state only after the server
  confirms; BroadcastChannel notices carry no credential, CSRF or identity);
  the browser Supabase guard; the token-free `User` shape.
- `supabase-client.ts` in web-session mode: no persistence (no-op storage),
  no auto-refresh, no URL session adoption, and `auth` replaced by a
  non-writable view that refuses every session-acquiring method and the
  `mfa`/`admin`/`oauth` namespaces locally with the supabase-js `{ data, error }`
  shape. `getUser()` answers from the confirmed web-session principal;
  `getSession()` stays empty.
- `backend-api-client.ts` selects the cookie transport and `/api/v1` in
  web-session mode (ignoring `VITE_API_URL`) and never attaches the
  impersonation header there. AuthContext uses `useWebSessionManager` (identity
  from the store, same authority transition and client-data flush on a
  principal change); `AuthContext.signIn` goes through `password-login.ts`
  (invalid credentials stay INV-SEC-020 opaque; throttled/unavailable get
  explicit copy). **Correction (independent review, 2026-10-07):** the screen
  users actually see, `/auth` (`pages/Auth.tsx`), calls
  `loginWithUsernameOrEmail`, which still called the browser provider client;
  the guard refused it and every valid credential showed "Invalid email or
  password". Only tests called `AuthContext.signIn`. Fixed and proven through
  the real `/auth` screen in the 2026-10-07 review-fix round (see
  `DELIVERY_PLAN.md`); sign-out throws unless revocation was confirmed; signup and
  impersonation are refused; the roles loader binds to the current principal
  before and after the request; the terminal-401 handler clears the store;
  `getAuthenticatedUserId` reads the principal.
- `vercel.json` (root, what Vercel applies) and `apps/portal/vercel.json`:
  `/api/:path*` → `https://brightpath-backend-delta.vercel.app/api/:path*`
  before the SPA fallback. Inert for legacy builds, which still call the
  backend cross-origin; the release-admission guard still contains every
  product route on Vercel.

## Executed evidence

Portal Vitest (`npx vitest run --no-coverage`, apps/portal, application
environment cleared): the seven web-session files plus the routing test, 34
tests; directly affected suites (contexts, `lib/auth`, backend-client tests,
runtime, protected route, smoke, auth contract tests, signup) 36 files / 401
tests PASS. Portal ESLint zero warnings on every touched file;
`packages/shared` `tsc --noEmit` exit 0; gates [3] (portal ≤300 lines; largest
touched file `AuthContext.tsx` 281), [36] (orphan tests), [34] portal vacuous
ratchet (1469, identical to base; baseline 1491 untouched) and the CSP gate
pass. The portal typecheck ratchet (P1) fails on one diagnostic in
`lib/monitoring/errorReporting/reporter.ts` (`Sentry.setLevel`), which a run on
a worktree of base `08ef4d273` reproduces; this lane adds none (2825 errors on
both). The full sharded portal suite (gate [21] environment) is reported in the
checkpoint.

| Mutation (restored byte-identical after each) | Result |
| --- | --- |
| caller `Authorization` forwarded by the cookie transport | 1 failed / 8 |
| CSRF header not attached | 3 failed / 10 |
| portal client `persistSession: true` in web-session mode | 1 failed / 3 |
| portal client `detectSessionInUrl: true` | 1 failed / 3 |
| guard no longer refuses `signInWithPassword` | 1 failed / 3 |
| store writes the session to `sessionStorage` | 1 failed / 11 |
| parser spreads the response into state | 1 failed / 9 |
| sign-in routed to the provider in web-session mode | 2 failed / 2 |
| web-session base path follows `VITE_API_URL` | 1 failed / 2 |
| root `vercel.json` SPA rewrite before `/api` | 2 failed / 4 |
| unconfirmed logout clears local state | 1 failed / 9 |
| roles fetched without principal binding | 1 failed / 3 |
| roles cached after a mid-flight identity change | 1 failed / 3 |
| AuthContext keeps the legacy lifecycle | 1 failed / 2 |
| sign-out routed to the provider | 1 failed / 2 |
| `getUser()` not bridged to the principal | 1 failed / 3 |
| impersonation start not refused | 1 failed / 3 |

Mutation logs (`portal-mutant-*.log`, `portal-restored-*.log`) are retained in
the session scratchpad with SHA-256 digests printed by the harness.

## Exact sources

| Source | SHA-256 |
| --- | --- |
| `packages/shared/src/api/web-session-client.ts` | `a938be848ef1818600f267e6c486a3e460a2f5b4043e5328c860aede61c6c9de` |
| `apps/portal/src/lib/auth/web-session/api.ts` | `334cd8ffaba6409dd91a093c9671624b6fe389e44e8eeeeb1ae51e819d4746f3` |
| `apps/portal/src/lib/auth/web-session/contract.ts` | `dc76955e84c0c6310c239ea70ca6acbe168a65aa1ce5b96b7b065644664d2dad` |
| `apps/portal/src/lib/auth/web-session/mode.ts` | `55a63d5899671b2368c812bd1d35212bd776faa6874c719e736ca1dabb9a734a` |
| `apps/portal/src/lib/auth/web-session/store.ts` | `afb8604af41269d20de51d12fdb97a038c4afa1ae29a8ca26b7a1e9e96527d9c` |
| `apps/portal/src/lib/auth/web-session/supabase-guard.ts` | `a2fc15ffbc62a0962d1ed74280e746acf9d417686bc6841fce2e4a5385d00729` |
| `apps/portal/src/lib/auth/web-session/user.ts` | `a89a792ad115bde8f8726096e377058f76f4c7215f915a3051656b4a44ca8fb2` |
| `apps/portal/src/lib/auth/supabase-client.ts` | `b8c1b8420312089ed74a1ea72352dbebb64963558456f95d187567e9ad851ec3` |
| `apps/portal/src/lib/api/backend-api-client.ts` | `7d8603a103efb35a9b141f54e86381eca81decbf4ca4cb2aaee81f8da6331710` |
| `apps/portal/src/contexts/AuthContext.tsx` | `2b4f1209cea6e8cd35b7a747ee9e266fff80b7b19191141022ce9c556d5f4c8d` |
| `apps/portal/src/contexts/useWebSessionManager.ts` | `6da9ca67fbe9a4c152093be950bea56eb660cad3fa63c14734c4bf17afed3a09` |
| `apps/portal/src/contexts/password-login.ts` | `f57829c82d0ba0c9c6a693037428615fdd244bd40c2cfa1503c245a44735a311` |
| `apps/portal/src/contexts/auth-helpers.ts` | `b4a8c02f3ba28499d02288bdec37dd96fad1265122f1f65545e5f28512f35570` |
| `apps/portal/src/contexts/useProfileManager.roles.ts` | `97ee0361661fbca099b98ce612addfb225b30d6bc5731fdc45003a300d1f5238` |
| `vercel.json` | `3a2586b5656bf9d063f04fed9af3dde4212e1dc34b85b0d46e40b210052ae34a` |
| `apps/portal/vercel.json` | `2ac0e90ef8826e2068ead7df71b1444de9de3d13ef1b743a734d0949a68d6b93` |

## Remaining proof and recovery

No real browser, Vercel proxy, Set-Cookie preservation through the rewrite,
real provider or production configuration is claimed; the canaries run in
jsdom against a fake transition backend, and HttpOnly behaviour is modelled,
not observed. In web-session mode signup, OAuth, password recovery,
invitation acceptance, impersonation, reauthentication, MFA, passkeys,
onboarding flows, offline replay (queued intents stay pending, never dropped)
and the Realtime stream are refused or unavailable until their own ADR-005
ceremonies exist; integrations that read a provider token degrade to
unauthenticated. Recovery: build without the flag (legacy transport) or leave
the backend runtime disabled; never re-enable browser-persisted provider
tokens as a production fallback.
