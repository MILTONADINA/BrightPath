# ADR-012 F18: custody audit trail (measurement and result)

Date: 2026-11-28. Branch: `feature/adr012-f18-custody-audit-20261128`, cut
from dev at `40d739f0a0`.

This record is local implementation evidence only. It does not accept custody,
does not change ADR-012 or its status, does not enable native sign-in and does
not carry the `INV-SEC-022` custody evidence marker.

## Requirement

ADR-012, CI-tier table, row F18
(`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:533`):

> Backend jest: bind, native logout, capability revoke (accepted, rejected,
> replay), device-session revoke and server-observed provider rejection each
> write exactly one append-only audit row with actor class, session id,
> outcome and time. Fail on a missing row, or if any row or log line holds a
> token, a capability or its digest.

Threat T11 (`ADR-012-NATIVE-SESSION-CUSTODY.md:163`): "Insider:
provider-console, database or log access used to mint, read or revoke
sessions ... The custody audit trail is required (F18)."

Amendment A1 draft, "F18: custody audit trail"
(`ADR-012-AMENDMENT-A1-DRAFT.md:252-272`): "A rejected revoke must be recorded
without echoing the presented capability." and "`backend/src/auth/native-session.*`
writes no audit event, and the revocation table keeps state, not history."

So a row may hold neither the capability nor its digest: the ADR forbids both.

## Measurement (before any code change, dev tip `40d739f0a0`)

| Event | Route | Service | Audit row today | Table / columns | Append-only? |
| --- | --- | --- | --- | --- | --- |
| Bind | `POST auth/native/session/bind` (`native-session.controller.ts:64`) | `NativeSessionService.bind` (`native-session.service.ts:55`) | No | none. State only: `user_sessions` insert, `native_session_revocations` upsert of `capability_hash` | n/a |
| Native logout (cutoff set) | `POST auth/native/session/logout` (`native-session.controller.ts:91`) | `NativeSessionService.logout` (`native-session.service.ts:100`), cutoff at `:153-167` | No | none. State only: `user_sessions.is_active/ended_at`, `native_session_revocations.consumed_at` | n/a |
| Capability revoke (accepted, rejected, replay) | `POST auth/native/session/revoke` (`native-session.controller.ts:117`, `@Public`) | `NativeSessionService.revoke` (`native-session.service.ts:122`); rejection `:133`, replay `:135` | No | none | n/a |
| Device-session revoke | `POST auth/web-session/sessions/:ref/revoke` (`web-native-credentials.controller.ts:114`) | `WebNativeSessionService.revokeOne` (`web-native-credentials.helper.ts:394`) | Yes for the accepted case only (`:433`, written in the same transaction as the `user_sessions` update). Rejected (`:411`) and replay (`:417`) write nothing | `audit_logs`: `tenant_id, user_id, action='SESSION_REVOKED', resource_type='user_session', resource_id=NULL, changes={surface,current}, status='SUCCESS'`. No session id is recorded | Only after sealing. `audit_logs_append_only_guard()` (`supabase/migrations/20261110124408_78_security_audit_evidence.sql:112-138`) refuses UPDATE/DELETE only `IF OLD.sequence IS NOT NULL`; this writer uses `audit_logs.create`, which leaves `sequence` NULL, so the row stays updatable and deletable until the seal job chains it. TRUNCATE is refused (`20261127020000_gate73_history_no_truncate_guards.sql:347-350`) |
| Server-observed provider rejection | inside native logout | `NativeOnlineProviderRevoker.revoke` (`native-provider-revocation-helper.ts:58-59`) | No. A non-2xx answer, a timeout and a network error all become the same `503 INDETERMINATE`; nothing records which | none | n/a |

No native path logs: `native-*.ts` contains no `Logger` or `console` call.

### Existing audit sinks considered

- `audit_logs` (the tenant audit sink the auth module uses; `appendChainedAuditFact`
  in `backend/src/audit/audit-chain.helper.ts:152` is the chained writer, with no
  production caller today). `tenant_id` is NOT NULL, but a native session can
  carry no tenant: `native-session.controller.ts` passes `tenant_id ?? null`
  and the capability format admits `global` (`native-capability-helper.ts:11-13`).
  A rejected capability revoke has no verified tenant at all: the tenant in a
  refused capability is unauthenticated routing metadata
  (`native-capability-helper.ts:15`), and writing it into a tenant chain would
  let an anonymous caller append to any tenant's audit chain (and an unknown
  tenant uuid would fail the `tenants` foreign key, turning the typed 400
  into a 500).
- `platform_audit_log` (`20261117190000_platform_audit_log.sql`): CHECK
  `principal_type = 'PLATFORM_OPERATOR'`. A native user is not a platform
  operator; using it would mislabel the actor.
- `session_custody_audit_events` (`20261110124536_34_session_custody_audit_events.sql`):
  custody evidence receipts; `receipt_id` NOT NULL REFERENCES
  `custody_evidence_receipts`, and `event_type` is a closed list of four
  receipt kinds. It cannot hold a session event.
- `bff_session_events` (`20260906020000_durable_bff_sessions.sql:54-60`):
  foreign keys to `bff_session_principals` and `bff_sessions`, no outcome, no
  actor class, cascading delete.
- `auth_ceremony_events`: keyed by ceremony id.

None of them can hold the row F18 describes for every native event, so this
change adds one dedicated table (below). The device-session revoke keeps its
existing `audit_logs` row unchanged; the custody row is added beside it, in
the same transaction.

## Result

Commits: `000ac15128` (table and native events), `1fad2d9b87` (device-session
revoke and the falsifier). Local implementation evidence only; nothing here
accepts custody or enables a native release.

### What was built

- `supabase/migrations/20261128120000_native_session_custody_events.sql`:
  `native_session_custody_events(id, tenant_id, user_id, session_id, event,
  outcome, actor_class, occurred_at)`. RLS on, constant-deny policy for
  `anon`/`authenticated`, all client grants revoked, `service_role` limited to
  SELECT and INSERT, raising BEFORE UPDATE OR DELETE row trigger and BEFORE
  TRUNCATE statement trigger, `-- history: native_session_custody_events=audit`
  so gate [73] reviews it as audit history. Scope class: tenant-scoped history
  whose `tenant_id` is nullable for two server-derived reasons only (a
  platform actor's session has no tenant; a refused capability has no
  verified principal), the same declaration as its parents `user_sessions` and
  `native_session_revocations`. No column can hold a token, a capability, a
  digest, a provider session id, a device identifier or a header.
- `backend/src/auth/native-custody-audit.helper.ts`: the only writer. One
  `INSERT` per fact.
- `NativeSessionService`: bind, logout (cutoff set) and the provider outcome
  write their row inside the transaction of their own state change. A capability
  revoke writes ACCEPTED on first use and REPLAY on a replay of a consumed
  capability, in the revoke transaction, before the unchanged replay return. A
  refusal (bind on a terminal session or a foreign token, logout of a session
  that is not the caller's, an unknown/forged/rotated capability) writes one
  REJECTED row in its own transaction after the refused work rolled back. A
  refused capability is recorded with `tenant_id` and `user_id` NULL (its scope
  is unauthenticated routing metadata) and only the presented session id.
- `NativeOnlineProviderRevoker`: a 401/403 from the provider logout throws
  `NativeProviderRejection`, a subclass of the same `ServiceUnavailableException`
  with the same `{status: 'INDETERMINATE', providerRevocation: 'PENDING'}`
  body, so the HTTP contract is unchanged and only the custody row tells
  REJECTED from INDETERMINATE.
- `WebNativeSessionService.revokeOne` (device surface): one ACCEPTED row in the
  revoke transaction when the update ended the session, one REJECTED row
  without the presented reference on an unknown reference, none on a replay or
  a lost race. The existing `audit_logs` `SESSION_REVOKED` row is unchanged.

No token lifetime, hash, throttle, error code or order of existing checks was
changed. `native-session.service.ts` is 198 lines.

### Falsifier

`backend/src/auth/adr012-f18-custody-audit.repo-contract.test.ts` (title
"ADR-012 F18: every custody event writes exactly one append-only audit row")
drives the shipped services against a PGlite database built from all 684
committed migrations (`scripts/lib/pglite-whole-chain-replay.mjs`) through
`adr012-f18-custody-audit.pglite-runner.cjs`. It reads `supabase/` and
`scripts/`, so it is a repository contract test (`jest.repo-contract.config.js`,
gate [84]), not part of the backend-only canonical mount.
`native-custody-audit.helper.spec.ts` covers every new branch inside that mount
(helper, service and revoker files at 100% lines).

Run in this session:

- `npx jest -c jest.repo-contract.config.js --runTestsByPath src/auth/adr012-f18-custody-audit.repo-contract.test.ts --maxWorkers=3`:
  `Tests:       25 passed, 25 total`.
- Mutation, `recordBind` removed from the bind transaction: `Tests:       5 failed, 20 passed, 25 total`
  (bind accepted, platform-actor bind, bind rollback and two dependents).
- Mutation, bind row moved after the commit: `Tests:       1 failed, 24 passed, 25 total`
  (`bind › a failure after the state change rolls back the session and its row`).
- Mutation, `console.log` of the access token in logout: `Tests:       1 failed, 24 passed, 25 total`
  (`every written row and every log line of these paths is clean`).
- Each mutant was restored with `git show HEAD:backend/src/auth/native-session.service.ts > ...`.
- Touched backend modules (`native-session.spec.ts`, the helper spec,
  `web-native-credentials.helper.spec.ts`, `src/auth/web-credentials`, the auth
  module and G25 specs): `Tests:       283 passed, 283 total`.
- F10 line mutations (`native-session-mutations.cjs`, unchanged targets):
  `Mutation proof: 13 expected failing runs; 13 restored passing runs`, run
  through `backend/node_modules/.bin/jest` (see the finding below).
- `npx tsc --noEmit -p backend/tsconfig.build.json` and `-p backend/tsconfig.json`: exit 0.
- `node scripts/check-migration-review.mjs`: `PASS: migration review - 941 reviewed tables, ...`;
  a copy with the TRUNCATE trigger removed reports
  `native_session_custody_events: HISTORY_NOT_APPEND_ONLY`.
- `node scripts/check-migration-rls.mjs`: `PASS: migration RLS lint — 1452 public tables in 684 migrations, ...`.
- `node scripts/check-tenancy-invariants.mjs`, `node --test scripts/operation-catalogue.test.mjs`
  (23 pass), `node --test scripts/pglite-whole-chain-replay.test.mjs` (5 pass),
  `node --test supabase/migrations/tests/history_append_only_guards.test.mjs` (7 pass),
  `node scripts/check-spec-traceability.mjs` (`PASS`): exit 0.
- `node scripts/verify-session-custody-claims.mjs`:
  `Credential channels verified: 0 admitted operation(s), nativeReleaseEnabled=false, custodyAccepted=false.`

### Findings and open items

- **Replay rows.** The ADR row lists capability revoke "(accepted, rejected,
  replay)" among the events that "each write exactly one append-only audit
  row", so a replay writes one REPLAY row and changes no state. The task brief
  also says "a replay writes none". Those conflict for the capability revoke;
  this change follows the ADR. Device-session revoke replays write none.
  Bind and logout have no idempotent-replay path: each call is a new effect.
- **Device-session revoke is a portal route.** The native list/revoke routes
  of ADR-012 7.5 are still proposals (feature-26 O-26-6). The audited route is
  `POST auth/web-session/sessions/:ref/revoke` for the caller's own device
  sessions; no admin device revoke exists to audit, and that route does not
  revoke at the provider.
- **Refusals before the service** (DTO validation, wrong credential channel,
  expired `exp`, throttling) write no row: they reach no custody state.
- **A failed refusal write.** If the database refuses the REJECTED row itself,
  that database error propagates instead of the typed refusal.
- **eslint `--max-warnings=0`** reports 4 `no-unnecessary-type-assertion`
  errors in `web-native-credentials.helper.ts`. The same 4 are reported on the
  HEAD content of that file (`git show HEAD:... | eslint --stdin`); none is on
  a changed line, so they were left for an owner of that file. All other
  changed files lint clean.
- **`backend/scripts/verify-native-session-mutations.cjs` fails in this clone
  before any mutation**: `require.resolve('jest/bin/jest')` resolves the root
  pnpm jest, under which `native-session.spec.ts` cannot load (`Cannot find
  module 'tslib' from 'auth/bff-intake.gate.ts'`), with or without a mutant.
  The same loop through `backend/node_modules/.bin/jest` passes (above).
- **Integration.** Gate [73] and the RLS lint pass with no registry entry.
  `scripts/migration-review-declarations.json` (which generates the
  "Review declarations (gate 73)" header block of some migrations) has no
  entry for this table; integration may add one if the generator is meant to
  cover every new table. The amendment asks for an `INV-*` clause reserved
  through `tools/workers/reserve-inv.py`; none was reserved here (outside this
  job's lanes), so F18 is not yet bound to a clause in
  `PLATFORM_INVARIANTS_SPEC.md`.
- ADR-012, its status line, the threat model and every release profile are
  unchanged; the `Custody-Evidence: INV-SEC-022` marker was not added.
