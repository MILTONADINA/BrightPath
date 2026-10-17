# D3-SESSION: durable PostgreSQL session authority

Component evidence recorded 2026-09-06 UTC. Accepted basis: ADR-005,
AUTH-WEB-AC-003/007/010, INV-CONTRACT-012; enforcement/admission obligations:
INV-VERIFY-001/002/007/008. This is a pending additive migration, not deployed
authentication, a CLOSED finding, a full canonical verification or a clean sweep.

## Implemented boundary

`20260906020000_durable_bff_sessions.sql` adds five RLS-enabled server-only
tables and eight private transition routines; Prisma models mirror the new
storage. Explicit identity scope never grants tenant business authority.

- A single-use login attempt captures the verified-user epoch before the
  provider ceremony. Creation cannot cross a global-logout epoch boundary.
- Refresh claims one owner before provider I/O; finalization requires the exact
  session, user, epoch, attempt, generation and unexpired deadlines.
- Revocation and failed/ambiguous refresh are terminal and erase credential
  material. Expired refresh claims are not reusable leases.
- Rotation changes encrypted generation and handle together. Prior keyed hashes
  only locate that same session for logout, never read/authentication/refresh.
- Typed event insertion is atomic with each authority change. Table/routine
  privileges deny browser roles; the backend service role still requires its
  explicit predicates because it bypasses RLS.

The API adapter must supply server-derived arguments, authenticate encrypted
rows, revalidate live principal authority and enforce CSRF before logout-only
lookup. No such adapter or HTTP/browser/provider activation is claimed here.

## Retained verification

The exact migration ran against a fresh PostgreSQL 17 database, with separate
backend connections using the service role. Each test run created and removed
its own uniquely named database. Controlled transactions observed actual
`pg_blocking_pids` waits before committing in both orders; this is not solely a
`Promise.all` scheduler sample. See PostgreSQL's
[row-lock and isolation semantics](https://www.postgresql.org/docs/17/transaction-iso.html).

Final focused run: **25 PASS** (24 actual database cases plus one no-network
admission case), no skips, exit 0. Coverage includes creation/replay/expiry,
cross-instance read, explicit pretenant scope, private table/function privileges,
one refresh winner, exact attempt/generation, stale-handle logout, both forced
commit orders for creation/global logout and refresh/revoke-one/all, ambiguity
and expiry fences, historical-hash recycling, scope/lifetime constraints and
complete rollback snapshots when event writes fail during creation, claim,
refresh completion, revoke-one and revoke-all.

Source mutation proof on the real database:

- Removing the creation epoch predicate produced 2 intended failing tests
  (22 passed); restored source passed.
- Removing the refresh generation predicate produced 1 intended failing test
  (23 passed); restored source passed.

Those mutant runs preceded the added no-network admission case. They do not
claim mutation proof of every pending ADR enforcement boundary.

The existing owned runner now includes the BFF database and a floor of 25. The
generic no-database Jest path runs admission only and cannot satisfy that floor.
The runner is reached by local gate `[17]` and code-quality CI's local-gate job.
Final combined run, session **15897**, exit **0**, passed every component:

| Component | Passed |
| --- | ---: |
| BFF (24 database + admission) | 25/25 |
| Finance writer lock | 1/1 |
| School scope | 9/9 |
| Durable bulk import | 8/8 |
| Production import coordinator/store | 26/26 |
| Passkey inventory | 2/2 |
| Production finance helper | 11/11 |
| Finance writer call graph | 21/21 |

Runner selftest passed its 17 existing controls. Gate-floor scanning passed.
Prisma schema validation and runner-owned generation passed. Backend
`tsc --noEmit --incremental false` and targeted integration-spec lint passed.
No full canonical Docker coverage/build/portal/native battery was rerun here.

Independent source review found no blocking SQL state-machine defect. It
requested controlled race orders, broader atomicity and history-reuse cases,
which were added. It also found that connection-string query options could
override a checked localhost hostname; search/fragment components are now
refused and tested without any connection. The reviewer did not execute the
retained tests or certify runtime activation.

One combined-run fixture failure was corrected: running BFF first precreated
cluster roles that a legacy finance fixture creates unconditionally. BFF now
runs last and the runner establishes the service role's actual BYPASSRLS flag
only inside its disposable cluster. Two subsequent combined runs passed, with
the final one including the stricter URL guard and 25-case floor. No legacy
finance assertion was removed or weakened.

## Exact identities and logs

| Source / log | SHA-256 |
| --- | --- |
| `supabase/migrations/20260906020000_durable_bff_sessions.sql` | `bbacc298408a0aafc4e493bfcc9975591441dbabeaa2d4ccf83133543aae9b0d` |
| `backend/src/auth/bff-session-store.integration.spec.ts` | `e750675c2f21f96b998005b9b45a0a03fd6206eb5ea2ccc6261bd96cfc49751c` |
| `scripts/run-r124-finance-postgres-regression.sh` | `9350426a933b7cfe52bd6f3679be935253a0575dca753764260de80fd8b0a529` |
| `bff-store-postgres-settled-20260906.log` | `aa4a097ae0c32a263334dddfeb2a0e00911138c72dd2644dea9b751132515fc3` |
| `bff-store-owning-postgres-gate-settled-20260906.log` | `4b9a3c680c44a098bc2b39ea80e871b50e5159343b49c115c042bdc78bdfa660` |
| `bff-store-epoch-mutant-20260906.log` | `69f6d48af1b1f5c433b49079a97e24b499864ed9403bb82992bbccbc6c2226fd` |
| `bff-store-generation-mutant-20260906.log` | `512e26b199fafd1270dfd59ce793702f56468f68fead920c0a6a34adc40a40fa` |

Logs live under `/tmp/brightpath-r124-pending-proof.MeXvL0/`. The focused run
cleared application environment and supplied only PATH/LANG/LC_ALL/TZ plus its
explicit disposable database URL. The manual container was PostgreSQL image
`0af65001d052`; the owning runner used its declared `postgres:17-alpine` image.
The manual tmpfs container and generated fixture data were removed after tests;
the owning runner removed its own containers. Logs remain; fixture data was
disposable and is not recoverable. No production resources were changed.

## Still open

The synthetic preservation marker proves only that unrelated fixture data
survived; it is not a native Bearer regression. Minimal `auth.users`/`tenants`
fixtures prove this migration's transitions and privileges, not a full target
schema replay or live Supabase deployment.

Next: typed NestJS store/custody adapter, live-principal revalidation, policy and
missing-schema behavior, provider exchange, cookie/CSRF endpoints, portal
transport/routing and joined browser/provider tests. Also open: complete native
regression, full migration/restore rehearsal, scoped cleanup/retention and key
retirement, secret/backup controls, observability/alerts, operational approval
and production evidence. Retention must preserve the claimed revocation window;
retained history does not prove permanent non-reuse after data is deleted.
No entire user workflow or two-sweep convergence is declared complete.
