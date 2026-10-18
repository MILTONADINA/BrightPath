# D3-SESSION: web session transition endpoints and runtime configuration

Status: component implementation/evidence only; D3-SESSION remains OPEN.
Clause/criteria: new INV-SEC-034; ADR-005 AUTH-WEB-AC-001/002/003/004/007/010;
`BP-SESSION-CREATE/REFRESH/REVOKE-001`; `BFF_SESSION_STORAGE_SPEC.md`
"Transition endpoints and runtime configuration". No clause/finding is CLOSED
and no clean sweep is counted. Work happened in an isolated clone on branch
`feature/d3-session-bff` from `e75af030d`; the live repository was not touched.

## What predates this slice

`bff-provider-exchange.helper.ts` and `bff-session-lifecycle.helper.ts` (with
their specs, 25 lifecycle cases) already existed at the base commit
(`fa097efd1` snapshot) although no DELIVERY_PLAN checkpoint recorded them. They
were not rewritten. The lifecycle result gained one additive field
(`idleExpiresAt`) and the authenticator one additive method
(`authenticateWithMaterial`); `authenticate()` is unchanged.

## Changed boundary

- `bff-runtime-config.helper.ts`: server-owned, bounded, frozen configuration
  read once from the environment. No lifetime, origin or key default. Flag not
  exactly `true` → disabled runtime; enabled plus any invalid value → refuses
  to start; refusals name the variable only.
- `bff-http-policy.helper.ts`: `assertCeremonyRequest` for login/logout/CSRF
  probe (exact Origin, Fetch Metadata, no `Authorization` header at all, JSON
  when a Content-Type is declared, unparseable cookie counts as absent).
  Ordinary `assertRequest` is unchanged.
- `bff-request-intake.guard.ts`: skips ordinary cookie authentication only on
  `@BffTransition()` routes, read through an optional `Reflector`. `@Public()`
  routes keep ordinary intake; the earlier "rejects … including public routes"
  HTTP cases still pass.
- `dto/bff-web-session.dto.ts` and `bff-web-session-projection.helper.ts`:
  allowlisted browser projection (user id, email, tenant id, scope, forced
  password flag, CSRF, access/idle/absolute expiries). No token, handle, raw
  claim or provider metadata.
- `bff-web-session.runtime.ts`, `bff-web-session.service.ts` (168 lines),
  `bff-web-session.controller.ts` (105 lines): `POST auth/web-session/login`,
  `GET …/current`, `GET …/csrf`, `POST …/refresh`, `POST …/logout`; per-route
  `@Throttle`; private no-store headers on every response; the cookie is
  appended only after the projection succeeds; a denied refresh keeps the
  cookie; logout clears it and revokes through the historical locator; the
  CSRF probe performs no storage or provider I/O. Registered in `AuthModule`
  behind the disabled-by-default runtime factory. Routes are `auth/web-session`
  because `auth/session/login` is already the authenticated audit hook.

The CSRF probe is a design addition: CSRF is mandatory on refresh/logout, may
live only in memory, and `current` legitimately 401s once the provider access
token expires, so a reloaded tab needed a handle-bound, storage-free way to
re-obtain the value. It is useless without the HttpOnly cookie.

## Executed evidence

Working directory `backend/`, dependencies from `npm ci` (the canonical
install), application environment cleared:

```sh
env -i PATH="$PATH" LANG=C LC_ALL=C TZ=UTC node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/auth/bff-web-session.http.spec.ts src/auth/bff-web-session.service.spec.ts src/auth/bff-http-policy.helper.spec.ts src/auth/bff-request-intake.http.spec.ts src/auth/bff-session-lifecycle.helper.spec.ts src/auth/bff-session-authenticator.spec.ts src/auth/bff-runtime-config.helper.spec.ts src/auth/bff-web-session-projection.helper.spec.ts src/auth/bff-provider-exchange.helper.spec.ts src/auth/bff-session.store.spec.ts src/auth/bff-session-crypto.helper.spec.ts src/auth/supabase.guard.spec.ts src/auth/supabase.strategy.spec.ts src/auth/auth.module.spec.ts
```

Fourteen suites, **411 tests PASS**, no skips (plus `bff-web-session.runtime.spec.ts`, 4 cases, added after battery run 1; see below). The 20 endpoint HTTP cases run
the real controller, `BffRequestIntakeGuard` (with `Reflector`), global
subscription/forced-password/MFA guards, `ValidationPipe`, real HS256 JWT
verification through `SupabaseStrategy`, the real `BffProviderExchange` over a
transport double, and real crypto/policy. Account and session storage are
in-memory doubles; the store double is stateful (claim/finish/fail/revoke
semantics) but is **not** PostgreSQL evidence. They prove: cookie attributes
and no-store headers; identity-opaque login failures (unknown identity and
wrong password are byte-identical, cookie-free); body validation before any
lookup; Origin/metadata/Bearer refusals before identity or provider work;
`current` and ordinary-route admission with the same cookie; CSRF probe;
refresh after the stored access token expired with cookie rotation and old
handle retirement; stale/missing CSRF, foreign origin and cookie-plus-Bearer
refusals before any claim on refresh and logout; exactly one concurrent
refresh winner with one provider call and no cookie clearing on the loser;
lost provider refresh fenced to `REAUTH_REQUIRED` with no retry; logout by a
rotated historical handle revoking both handles; stale-cookie replacement on
login; live forced-password and suspension enforcement; native Bearer
preserved on ordinary routes and refused on web-session routes; provider
tokens and metadata canaries absent from every body and header.

Real-source mutations (each restored before the final green runs):

| Mutation | Result |
| --- | --- |
| A: transition skip in intake guard removed | 4 failed / 63 passed, exit 1 (refresh after expiry, logout by historical handle, stale-cookie login) |
| B: `Authorization` denial removed from ceremony intake | 5 failed / 62 passed, exit 1 |
| C: CSRF-bearing `assertRequest` removed from logout | 3 failed / 64 passed, exit 1 |
| D: `providerSessionId` leaked into the projection | 4 failed / 63 passed, exit 1 |

Restored: three consecutive runs of the four affected suites, 67/67 each.
Backend `tsc --noEmit` and `npm run lint:ci` (zero warnings) pass. Local gates
run individually and passing: [1] services ≤200, [2] god files, [8] semgrep
ratchet, [11] and [34b] vacuous ratchets (both tightened), [26] OpenAPI
freshness (`openapi.json` regenerated through the gate's isolated
placeholder-environment build, which also proves the disabled runtime boots),
[41] spec traceability (INV-SEC-034 mechanical), [46] and [54] DTO bindings,
and the OpenAPI response-schema baseline.

Generated Dart SDKs: the mobile projection is an explicit route allowlist and
is unchanged (`mobile-dart-sdk.sh --check` PASS). The legacy full SDK is
regenerated from the new document. Local Dart 3.13.3 no longer emits the
tracked short formatting style, so the regenerated non-`.g.dart` sources were
re-formatted with `dart:3.12` in Docker, matching the Dart that CI's pinned
Flutter 3.44.2 bundles; a Dart 3.12 format of a tracked file is byte-identical
while 3.13 rewrites it. The local `--check` therefore cannot be green on this
machine; CI's gate [27] is the authority.

Logs: `<scratchpad>/bff-evidence/` (session-private, not repository files):

| File | SHA-256 |
| --- | --- |
| `bff-endpoints-focused-final-20260929.log` | `00d6774179769d4fd4eaefe7071bc1addf9d0170a0984821f992f2ac47ee88e7` |
| `mutant-A-transition-skip-removed.log` | `6d3f2bdb0c9ec4723200137fbc58842aae5c63f93c0f00f422216183b612a3b2` |
| `mutant-B-ceremony-authorization-denial-removed.log` | `c8df96c61ffb060e76d81b18e7fafe85a758ec7bba75f9794178ec8a1dcd602e` |
| `mutant-C-logout-csrf-removed.log` | `e315c0ade9c831452bb810091edeb6fd885c0d915f430f44e465acb828db32c3` |
| `mutant-D-projection-leak.log` | `67e71e987273a463b8547cbe2d9fccb583b18e58aaf8c7c8e46497a48f3d95df` |
| `restored-final-1.log` | `08278da4f1048c45aa92a39227eb45fdba3fb8e81eb6a06d93902394ab2de138` |
| `restored-final-2.log` | `6c1a9d965102e6746a5157519c37244a63b5e944e65ab13fbdd237b2b7d5beaa` |
| `restored-final-3.log` | `5a402b8dc0af3d62a00287a35dfdb0e907757ebabd2675e7704dd471abef06b1` |

## Canonical backend battery (Docker)

`docker info` responded; `node scripts/canonical-backend-verification.mjs run`
then `check`, in this clone:

- Run 1 on `a9ea061a1`: 1729/1729 suites, 25,193/25,193 tests PASS, but
  statements 98.98% missed the 99% floor (lines 99.29, functions 99.22,
  branches 84.99). Cause: `bff-web-session.runtime.ts` assembly and the
  `AuthModule` factory were untested plus one config and one service branch.
  Log SHA-256 `f4d86fce949b43229abe4772dfeafc9f3208f4f8ae23c6b75c4067002a2a23fc`.
- Run 2 on `750d586cf` (after adding `bff-web-session.runtime.spec.ts` and
  two cases): 1730/1730 suites, 25,199/25,199 tests PASS; lines 99.31,
  statements 99.00, functions 99.24, branches 85.00; `check` reports
  `CANONICAL_BACKEND_RECEIPT CURRENT head=750d586cf…`. Log SHA-256 `535a101effc349b77676c2e036aa49d1ac647e44a491fe80d96b9d00b84d08a2`.
- The documentation commit that records this moves HEAD; a third run on the
  final HEAD is reported in the handoff report with its `check` line.

## Exact component sources (commits `a9ea061a1` and `750d586cf`)

Paths relative to `backend/src/auth/`:

| Source | SHA-256 |
| --- | --- |
| `bff-runtime-config.helper.ts` | `8c7af97e144a229ccfa820001723b7152720aa7379abb2d727e74ca48e0386c3` |
| `bff-transition.decorator.ts` | `fe4ac343d9384d19b262e4f83b81e271efd5bba0e481e91fac80a99181371391` |
| `bff-http-policy.helper.ts` | `c74fa3abb73650431fd14f49d41dc1261b18d28f6a3130245d4ce347a59e2955` |
| `bff-request-intake.guard.ts` | `499266c897e288066baa15efe98f360753021080d30d981c64c129efb79dd44e` |
| `bff-session-authenticator.ts` | `8657010235149065597366ae5996ea0769d82a2ef65d69c2dedfe39ca49a124e` |
| `bff-session-lifecycle.helper.ts` | `ad70e35ba1a3fbe1d4de210a3b727ca1c9af241e72b1ab92b9b8e00fd72a2936` |
| `bff-web-session-projection.helper.ts` | `c58e9491d23da9cb0acf16d104bb87406d49393b74b0924020d4b0ece1f0572a` |
| `bff-web-session.runtime.ts` | `03bb38f94e01d908724d0b1cc91fb17f598b3e2d242656bc6a276e020ad126c7` |
| `bff-web-session.service.ts` | `dccda9180576d7612d511a43e930aa70cf67f46d31686415a414e57bb1a873a5` |
| `bff-web-session.controller.ts` | `6766806fefc54bc00adc7404cd28c0ccd6494fe839bf10f78c890a532fb6d5bc` |
| `dto/bff-web-session.dto.ts` | `ec1d7f308442f5fe70b5fa1c35a996710e4831e934437f607a81410dd3ad3a38` |
| `auth.module.ts` | `32be6c3b51f67936356b3f282c88e1a82cc12e7e4d2fb07e35dfa5bcb6d262d6` |
| `bff-web-session.http.spec.ts` | `cfc80614453e646802e59c4a768db358f83bb14b020d37d9d86503e36a02a755` |
| `bff-web-session.service.spec.ts` | `1e1af6c2607bb03481332717af4c9facda3e8e9bfc155410e703dbaedee3f1fa` |
| `bff-runtime-config.helper.spec.ts` | `305bf7015be1eff2e648d80b5af2e5516d4b00ec5c03c52b7428e1769116ca73` |
| `bff-web-session.runtime.spec.ts` | `6676e31bd6bedab9828b304b282b980353f2f19329fbbf96e4d3d988d49d4ff7` |
| `bff-web-session-projection.helper.spec.ts` | `496733909ed1506e32317fcd61f44d145ddad112f1e490b4658e3a4c11190346` |

## Remaining proof and recovery

The intake guard is still not mounted globally in `AppModule`; the endpoints
work today because the controller applies the transition policy itself and the
global policy guards fall through without a Bearer. Mounting remains gated on
the routing/configuration contract. No PostgreSQL run of the new endpoints, no
browser, no Vercel API-before-SPA routing, no real provider, no production key
or lifetime, and no portal transport switch is claimed. `AppThrottlerGuard`
meters cookie callers by IP (Bearer-or-IP tracker); a cookie-principal tracker
is open. Detection/containment signals (AUTH-WEB-AC-009), OAuth, recovery,
MFA elevation, impersonation/context switch, onboarding and offline
reconnection remain open ceremonies. Recovery stays fail-closed: leave
`BFF_WEB_SESSION_ENABLED` unset (503), revoke rows and re-login; never return
to browser-persisted provider tokens. No production resource changed.
