# D3-SESSION: application-wide intake, principal metering and real-PostgreSQL endpoint proof

Status: component and activation evidence only; D3-SESSION remains OPEN.
Clauses/criteria: NEW-CLAUSE INV-SEC-027; INV-SEC-026 evidence extended;
ADR-005 AUTH-WEB-AC-003/004/005/007/009/010. No clause, finding or ADR
criterion is CLOSED and no clean sweep is counted. Work happened in the
isolated lane clone `lane-d3-session-bff` on `feature/d3-session-bff` from
`08ef4d273`; the live repository, managed Supabase and production were not
touched. Everything stays disabled until a release profile sets
`BFF_WEB_SESSION_ENABLED=true` with approved values.

## Changed boundary

- `bff-global-intake.guard.ts`: binds the reviewed `BffRequestIntakeGuard` to
  the server-owned runtime. AppModule registers it immediately after
  `ReleaseAdmissionGuard` and before `AppThrottlerGuard`, `SubscriptionGuard`,
  `MustChangePasswordGuard` and `MfaPolicyGuard`. With the runtime disabled it
  is inert: a presented cookie is neither authenticated nor refused. AuthModule
  exports the runtime for it.
- `app-throttler.guard.ts`: keys a request on the cookie principal the intake
  validated for that exact request (private request/principal bridge only),
  otherwise the verified Bearer `sub`, otherwise the client address. One
  principal has one budget across portal and native credentials.
- `bff-web-session.postgres.integration.spec.ts` (gate `[17]`): two independent
  Nest applications ("instances"), each with its own pg pool, Prisma client,
  strategy and runtime, over one PostgreSQL 17 database copied per run from a
  template the runner replays (hermetic bootstrap, vendored baseline, applied
  ledger, platform service-role grants, then the pending BFF migration). Each
  instance's global guards are AppModule's own `APP_GUARD` providers in
  declaration order with the real PostgreSQL-backed throttler on `rate_limit`;
  Express trusts one proxy hop as in production and each case owns a distinct
  client address. The identity provider is a controllable `/auth/v1/token`
  transport double that holds a refresh between its durable claim and its
  finalization; every token it issues is a canary.
- `scripts/run-r124-finance-postgres-regression.sh`: creates the admin and
  template databases, replays them with `psql -v ON_ERROR_STOP=1`, runs the
  suite under `env -i` and floors it at 14 (13 real cases plus one admission
  case) with the existing fail-closed Jest floor.
- `backend/.env.example`: all eleven `BFF_ENV` names with placeholders only,
  `BFF_WEB_SESSION_ENABLED=false`. A runtime-config spec case fails if a name
  is missing, if the template enables the runtime, or if it carries a 43-char
  base64url (32-byte key) run.

## Real PostgreSQL cases (all through HTTP)

Created on A, admitted on B with the same cookie; only a keyed hash and
ciphertext stored, no issued token in any body, header or BFF column.
Identity-opaque failures with the attempt captured before provider I/O and
never consumed. Refresh on B after the stored access token expired, via the
storage-free CSRF probe; old handle retired on both instances. Exactly one
concurrent refresh winner across A and B with one provider exchange and no
cookie on the loser. **Revoke-first order:** logout on B commits while A's
refresh is held between claim and provider response; the late finalization
returns 401 without a cookie, the row stays `REVOKED`/generation 0 with a NULL
envelope and events `CREATED, REFRESH_CLAIMED, REVOKED`. **Finalize-first
order**, sequential and concurrent: with the principal row held by an owner
transaction, A's finalization queues first and B's logout queues behind it
(`pg_blocking_pids(logout)` contains the finalization backend); after the owner
commits, the finalization commits (generation 1) and the logout then revokes
it through the original handle (events `... REFRESHED, REVOKED`), leaving no
usable handle. The concurrent refresh response is 401 in 6/6 instrumented
runs (its post-commit principal read sees the revocation); the asserted 200
branch is accepted but was not observed. Lost provider refresh fenced as
`REAUTH_REQUIRED` with no retry. Stale CSRF, foreign Origin, missing CSRF and
cookie-plus-Bearer refused before any durable transition or effect. Live rows
enforced at the next boundary: forced password (403), expired subscription
(402), mandatory MFA without proof (403), suspended account and inactive tenant
(401). A stolen stored digest does not parse (403); a guessed handle 401s.
Login replaces a presented stale cookie and revokes that session durably. One
cookie principal is metered across both instances by the shared limiter while
a second principal behind the same address keeps its own budget.

## Executed evidence

Disposable PostgreSQL 17 container `bp-lane-d3-dev-pg` (lane-owned, loopback
only) for iteration and mutations; the owned runner for gate evidence.
Focused unit/composed suites (backend, `env -i`): auth, common and cache
directories plus AppModule specs: 128 suites, 1941 tests PASS;
`main.spec.ts`/`serverless.spec.ts` 27 PASS. B1 `tsc -p tsconfig.build.json`
exit 0; B2 full `lint:ci` zero warnings; B6 `nest build` exit 0; B7 Prisma
schema valid; B8 OpenAPI freshness PASS with `openapi.json` unchanged. Local
gates [1] [2] [8] [11] [34b] [41] pass ([8] needed one retry: its first run
hit a semgrep per-file timeout on an untouched finance spec at load ~38).

| Mutation (restored byte-identical after each) | Result |
| --- | --- |
| intake moved after `MfaPolicyGuard` in AppModule | 6 failed / 31 (subscription, password, MFA and metering order cases plus both pins); PostgreSQL suite 2 failed / 14 |
| intake removed from AppModule | 8 failed / 37 |
| tracker cookie branch removed | 3 failed / 37; PostgreSQL suite 1 failed / 14 |
| tracker trusts raw `req.user` | 1 failed / 37 (spoof case) |
| disabled runtime not inert | 2 failed / 37 |
| AuthModule export removed | OpenAPI export boot fails: `UnknownDependenciesException` for `BffGlobalIntakeGuard` |
| SQL: finalization ignores the REFRESHING claim CAS | PostgreSQL 1 failed (revoke-first) |
| SQL: revocation locates only the current handle | PostgreSQL 1 failed (finalize-first sequential) |
| SQL: revocation updates by presented hash, not session id | PostgreSQL 2 failed (both finalize-first cases) |
| lifecycle: lost refresh not fenced | PostgreSQL 1 failed (fence case) |
| identity lookup uses wildcard `ILIKE` | store suite 1 failed / 32 |
| `.env.example`: name missing / enabled / key-shaped value | 1 failed / 41 each |

Restored PostgreSQL suite: three consecutive runs 14/14; five earlier stability
runs 13/13. SQL mutants were applied by rebuilding the template from scratch
copies outside the repository; the repository migration was never edited and
the template was rebuilt from it (`bbacc298…`) before the restored runs.

### Loopback binding for the HTTP specs

Under parallel load on this macOS host, supertest specs that let supertest
listen ephemerally (`request(app.getHttpServer())`) intermittently received
another test's response: a 503 from a disabled-runtime app instead of the
expected 403, or a 404 from an app without the route. Root cause, reproduced
with two plain Node processes: Node binds the ephemeral listener on `::`,
supertest connects to `127.0.0.1:<port>`, and macOS lets a second process bind
`127.0.0.1` on the same port, so the connection reaches that process. The
composed ordering spec and this lane's two existing BFF HTTP specs now listen
on `127.0.0.1` explicitly; 20 concurrent full-directory runs then showed no
failure, and the five unit-level mutants were re-run against the hardened
spec with identical results. Linux (the canonical Docker battery) refuses the
second bind, so this affected local runs only. Other repository supertest
specs keep the latent hazard (observed once in the response-format contract
spec) and are outside this lane.

### Pre-existing defects found by running gate [17]

Gate `[17]` had not been run since the `fa097efd1` snapshot. Its first run
failed in the BFF store suite (31/32): one case still expected the provider's
raw message although `passwordLogin` has mapped every authentication failure
to the generic result since that snapshot (INV-SEC-020). Reproduced with
base-identical code and corrected; the case still pins identity resolution
(exact provider-call count and per-address attempt rows) and fails under a
wildcard-lookup mutant.

The full runner then failed in runs 2-4, before reaching any BFF section, in
`finance-writer-callgraph.postgres.integration.spec.ts` (2/21): Prisma
interactive-transaction timeouts (10 s budget, 11-12 s observed) in
installment settlement, at load averages 13-88 from parallel sessions on this
host. The helper documents this transaction as a multi-second cold-schema graph
proof; run 1 passed it with identical finance code. It is not attributable to
this lane. A scratch copy of the runner with only that block removed passes
every other section, including both BFF floors (see the log table). A clean
full-runner pass remains open until the host is quieter. Update: the fifth
run, at load ~13, passed every section (store 32/32, HTTP 14/14,
finance-writer 21/21; log `d45ad034598044b65e2462db9b0b1d45520a3287064ce0130265400f949d9f53`).
Gate `[17]`'s wrapper still fails one portable case,
`r122_postgrest_privilege_boundaries` (five post-boundary browser grants in
the existing migration corpus), reproduced identically on a worktree of
`08ef4d273`; this lane adds no migration.

## Logs (session-private scratchpad, not repository files)

| Log | SHA-256 |
| --- | --- |
| `gate17-runner-1.log` (store stale assertion) | `dee0b6596828289bf7c0ff66a08365785f6b20b218dc42e9719066b3c4e91d5f` |
| `gate17-runner-2.log` (finance-writer timeout) | `2858f87f1e7a96101031c8ef636baa818ed5cf134030e446a4c34ea3e96e0f1e` |
| `gate17-runner-3.log` (finance-writer timeout) | `465021218fab21009b406547253e4dd096af28548adf9271643fae463cb62461` |
| `gate17-runner-4.log` (finance-writer timeout) | `cabf4d40095a978ce0c18bdaf2de5bfcdfaa4534befdb013746fa77777a98478` |
| `store-spec-base-repro.log` (31/32 on base-identical code) | `d75e7d1a5d27cd24812297bf253458b73d42667e6542e4655feeae5dfa3bde0d` |
| `gate17-scratch-minus-writer-final.log` (store 32/32, HTTP 14/14, all other sections PASS; its finance-writer line is a stub artifact of the omitted block, not a pass) | `8348b4db126c7d1644397b948e42e3aeff9c24ad4726b06f492d36bd4a50fb72` |
| `final-pg-restored-1/2/3.log` (14/14) | `2837d11c…`, `78142433…`, `fe124567…` |
| `mutant-final-order.log` / `restored-final-order.log` | `c566ec2d…` / `589d80d0…` |
| `mutant-final-remove.log` / `restored-final-remove.log` | `956b95bd…` / `242a3663…` |
| `mutant-final-tracker.log` / `restored-final-tracker.log` | `e82c69b3…` / `3c393ab9…` |
| `mutant-final-spoof.log` / `restored-final-spoof.log` | `bbb03fd1…` / `c5f344f0…` |
| `mutant-final-inert.log` / `restored-final-inert.log` | `54255bde…` / `3ffbcfe4…` |
| `final-pg-sql-m1/m2/m3` | `c1ffa6bf…`, `177d1f65…`, `bb99fc10…` |
| `mutant-final-pg-no-refresh-fence.log` | `9fed0f81…` |
| `mutant-final-pg-order.log` / `mutant-final-pg-tracker.log` | `936cf86d…` / `c73e503e…` |

## Exact component sources

| Source | SHA-256 |
| --- | --- |
| `backend/src/auth/bff-global-intake.guard.ts` | `458874c43f282ad382d6f6e86758651930a647a1244dd48cb704cae055535a9f` |
| `backend/src/auth/bff-global-intake.guard.spec.ts` | `6f9703ba3e66d7df1785936af0348d222da5d2875a25e990252809985d071edb` |
| `backend/src/auth/bff-global-intake.http.spec.ts` | `49107e45b4b029300c6b73aec2527365f38c12e1e650592ba088b7a76cb3f845` |
| `backend/src/auth/bff-web-session.http.spec.ts` | `e356779f2b6ef436ea626f65f11206aa787f1836417a9e1534f578e18d7edf63` |
| `backend/src/auth/bff-request-intake.http.spec.ts` | `689a83388484095477875d3b4b61dcd5b97d8aa2b5e13159df9b01b1ea563bcf` |
| `backend/src/auth/bff-request-intake.guard.ts` | `b041b18b26e744f3685bb6a153f1b42f5c9d033df82c0d947b0c7f3af69eddcc` |
| `backend/src/auth/auth.module.ts` | `994e7affec620770d6567fc7243a01643593f0db9d4471a7f642e00e43401842` |
| `backend/src/app.module.ts` | `5e56cd0caac7ba934d74e5219af261548791581f9f5f8aa650901a2d3a085d68` |
| `backend/src/app.module.spec.ts` | `4a574867fc63bb82117a461795d9424119a9862fddde54b293f8911521d85952` |
| `backend/src/common/guards/app-throttler.guard.ts` | `83442e735ffce0c489808719867c721cec6d2a04abc625110bc8081a7cf45114` |
| `backend/src/common/guards/app-throttler.guard.spec.ts` | `35bfff979245da4b54369a0419a7250526e736b02b882638d4a6bbe367bfa9ae` |
| `backend/src/auth/bff-web-session.postgres.integration.spec.ts` | `736b56ad47daaa83c7bd8cd3b1d4a22ed80eee92f7567d1e5d570dfce6d8ab49` |
| `backend/src/auth/bff-session-store.integration.spec.ts` | `fd9020738df4bf86defa4dbd498fc1345192f786d31a40f85aace1330a95de3d` |
| `supabase/migrations/tests/fixtures/bff_http_postgres_bootstrap.sql` | `f30b7c952aa4e78f6fa78a2b5bac5ad0a2ea676dead0f5bbbf2024dbdcf8cc0e` |
| `supabase/migrations/tests/fixtures/bff_http_postgres_service_role.sql` | `60a62e3c4434f7555bd64e261634d08c722a0c3c227e0e47b2c0dd8323afaf51` |
| `scripts/run-r124-finance-postgres-regression.sh` | `13f747ceed6fdde43b604f7058fb371086d9f2a1a4a29bf02c1a688f5021dcc0` |

## Remaining proof and recovery

No browser, real provider, Vercel API-before-SPA routing, production key,
lifetime or custody is claimed. The five transition routes stay metered by
client address (shared behind one NAT). Detection/containment signals
(AUTH-WEB-AC-009), OAuth, recovery, MFA elevation, impersonation/context
switch, onboarding and offline reconnection remain open ceremonies; the
Realtime/SSE event stream does not yet consume the cookie principal. Recovery
stays fail-closed: leave `BFF_WEB_SESSION_ENABLED` unset (routes 503, intake
inert, Bearer unaffected), revoke rows and re-login; never return to
browser-persisted provider tokens.
