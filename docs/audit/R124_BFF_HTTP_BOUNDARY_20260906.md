# R124 — ordinary BFF HTTP request boundary

Status: component implementation/evidence only; D3-SESSION remains OPEN.
Clause/criteria: INV-CONTRACT-012, ADR-005 AUTH-WEB-AC-002/004/005/010;
`BFF_SESSION_STORAGE_SPEC.md` HTTP boundary. No clause/finding is CLOSED and no
clean sweep is counted. Previous goal turn made progress (adapter evidence and
corpus projection completed); this turn adds product request-boundary code and
new adversarial HTTP evidence. No commit/push/deployment/managed-data operation.

## Changed boundary

- Exact configured HTTPS origin; bounded canonical cookie parsing and raw-header
  multiplicity checks; cookie plus any Authorization header denied.
- Ordinary fetch metadata on reads and writes; exact unsafe Origin and
  handle/origin/key-bound domain-separated HMAC CSRF with constant-time equality.
  GET/HEAD may omit Origin; OAuth/login ceremonies are not this request class.
- Explicit Secure/HttpOnly/Path=/SameSite=Lax/no-Domain cookie serialization and
  bounded caller-supplied expiry; matching deletion scope; private/CDN no-store
  headers for admitted cookie intake. No production origin/lifetime defaults.
- Unregistered upstream intake validates HTTP policy, then the existing BFF
  authenticator, before publishing the canonical principal. A module-private
  WeakMap binds the exact request/principal; SupabaseGuard consumes only that
  bridge and retains both sync identity checks. Arbitrary `request.user` is not
  proof. Native Passport intake remains separate.

## Executed evidence

Working directory: `backend/`. Application environment cleared:

```sh
env -i PATH="$PATH" LANG=C LC_ALL=C TZ=UTC node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/auth/bff-http-policy.helper.spec.ts src/auth/bff-request-intake.http.spec.ts src/auth/bff-session-crypto.helper.spec.ts src/auth/bff-session-authenticator.spec.ts src/auth/bff-session.store.spec.ts src/auth/supabase.guard.spec.ts src/auth/supabase.strategy.spec.ts
```

Seven suites, **239 tests PASS**, no skips. The 17 HTTP cases run real
Nest/Express/Passport/global subscription/password/MFA/controller guards and
cryptography through a local HTTP server. Account/session databases are doubles;
they do not replace the previous actual PostgreSQL evidence or establish a
joined provider journey. The ordinary policy suite supplies an independently
computed HMAC vector, wrong handle/origin/key proofs, raw-header duplicates,
cookie duplicates, malformed/bounded input and exact cookie/header assertions.

Real-source mutations (restored before the final green run):

- Disable timing-safe CSRF equality: 4 failed / 88 passed, exit 1. Both component
  and HTTP rejection tests detect it, including the public-route effect test.
- Replace private validated-principal bridge with `if (request.user)`:
  1 failed / 16 passed, exit 1. An upstream principal-shaped object incorrectly
  bypasses Passport and reaches the effect; the HTTP test detects it.

The first backend typecheck found the legacy Express.User declaration narrower
than the actual canonical strategy result (unknown metadata/nullable tenant).
Intake now models the actual result with `Omit<Request, 'user'>` plus the inferred
principal type; no unsafe principal cast or global type weakening was used.
The final backend typecheck and targeted zero-warning ESLint results are retained
alongside the test logs. Canonical Docker coverage/build and full CI remain open
on this changing tree; old full-suite receipts are not current evidence.

Logs: `/tmp/brightpath-r124-pending-proof.MeXvL0/`:

| File | SHA-256 |
| --- | --- |
| `bff-http-focused-final-20260906.log` | `8c8512898d55097306979694f46a1150319264d2c8edb3df6103a00b0257ebcf` |
| `bff-http-csrf-mutant-20260906.log` | `17d71c7f50fc12e3910385c55c25d5a189214074a03ec8c99c4c8879df6684af` |
| `bff-http-trust-mutant-20260906.log` | `d4a164a8a9918db3c9c2a604b815b228a4e55945522ad70b637baa349768cb49` |

Additional logs: `bff-http-typecheck-final-20260906.log`,
`bff-http-lint-final-20260906.log`. These local component logs are not qualifying
masterpiece machine receipts.

## Exact component sources

Paths below are relative to `backend/src/auth/`:

| Source | SHA-256 |
| --- | --- |
| `bff-http-policy.helper.ts` | `0495bcb525591508f869b5f43ab1b91f81faa67eb1cf871f8122c1936affb845` |
| `bff-http-policy.helper.spec.ts` | `0183799069d24b4302201bfe3ad88353aa1911eb888a0693f8d89bf0b933ff4f` |
| `bff-request-intake.guard.ts` | `4ab0d92654cc91d0f59c3e87290594607312e4996d8f22359a174f1a351d96cc` |
| `bff-request-intake.http.spec.ts` | `d01e042681064f2d2c830d343df08fee6db78fcfad7fde663ac5860915167acc` |
| `bff-session-crypto.helper.ts` | `f62174e628f1f4858e26bc05cd2bb9bf99779c31789c59c2e2020606960730df` |
| `supabase.guard.ts` | `0274ea165ec6cc7d5e34cc5649231424a7c620b623d9f120c8e15dab29661763` |

## Review, remaining proof and recovery

Independent bounded source review by `/root/full_scope_contract_review` found no
concrete CSRF/origin/duplicate-credential/cookie or request-principal bridge
bypass. The reviewer did not execute tests or approve production activation.

AppModule/AuthModule still do not register BFF intake. No actual login/current/
refresh/logout endpoints, provider ceremony, secret configuration, safe response
DTO or portal transport switch are established by this work. Refresh must not
be blocked by ordinary access-token expiry intake; old-handle logout must retain
its explicit CSRF-protected revocation-only path. All other ceremonies remain
open, including OAuth, recovery, MFA elevation, impersonation, onboarding and
offline reconnection. The fixture's ordering is not proof of actual AppModule
ordering. Real HTTPS/proxy trust, Vercel API routing, CORS/cache behavior, browser
cookie enforcement and admitted-browser metadata support remain release gates.

Production signals still required: redacted CSRF/metadata/credential-confusion
denial counters, session/provider failure and revocation signals, alert thresholds
and runbooks. Recovery stays fail-closed: disable BFF creation and revoke/re-login
under ADR-005, never return to browser provider-token persistence. No production
state was changed. These missing links keep the joined requirement OPEN.
