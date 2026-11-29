# ADR-012 F18: independent security verification (2026-11-28)

Commits reviewed: `830dc59223`, `000ac15128`, `1fad2d9b87`, `de105aedc5`, on
top of dev `40d739f0a0` (`git merge-base origin/dev HEAD`). Builder's record:
`docs/evidence/native/adr-012-f18-custody-audit-20261128.md`.

This is local verification evidence only. ADR-012 stays Proposed; no
custody-evidence marker was added; no release profile was changed.
`node scripts/verify-session-custody-claims.mjs` reported
`Credential channels verified: 0 admitted operation(s), nativeReleaseEnabled=false, custodyAccepted=false.`

## Verdict: REJECT

The code paths the builder audited are sound: bind, native logout, capability
revoke (accepted, rejected, replay), the provider outcome and the portal
own-device revoke each write one row in the same transaction as their state
change, and the table is append-only for every role tested. The rejection is
about one false claim, which is also a gap in F18.

**False claim.** The builder's record says "no admin device revoke exists to
audit" and that the only device-session revoke is the portal route. Two
existing, mounted routes end the same `user_sessions` row that native bind
writes, and neither writes a custody row:

- `POST /api/v1/security/sessions/{userId}/delete`
  (`SecurityWriteController_deleteSessions`, tenant admins;
  `backend/src/security/security-write.service.ts:79-98`);
- `DELETE /api/v1/security/sessions/{sessionId}`
  (`SecurityController_terminateSession`, self-service;
  `backend/src/security/security-sessions.service.ts:30-48`).

Amendment A1 names "admin or user device-session revoke", and T11 is the
insider revoking sessions. That is the path these routes give an admin.

**Failing test.** I added
`admin and self-service device-session revoke (security console routes)` to
the falsifier. It runs the shipped `SecurityWriteService` and
`SecuritySessionsService` against the whole-chain PGlite database, after a
real native bind. For each route the call succeeds and the session ends
(`is_active=false`, `ended=true`), but no row is written:
`Expected: 1` / `Received: 0` at `expect(s.added).toBe(1)`. The suite result is
`Tests:       2 failed, 27 passed, 29 total`. Both failures are these two
tests. Every builder test and the verifier's new scan tests pass.

To reach ACCEPT:

1. Write one `DEVICE_SESSION_REVOKE` row for each existing route that ends a
   device session, in the same transaction as the update (both writers above
   currently use non-transactional Prisma calls). This needs a new migration
   that adds an admin actor class to `native_session_custody_events_actor_check`.
   The applied migration must not be edited. An owner also has to decide
   whether the bulk paths count as device-session revokes: `terminate-others`,
   `terminate-all`, `sign-out-all`, `revoke-all`, portal
   `auth/web-session/sessions/revoke-all`, and the `revokeAllUserSessions`
   callers (lockout, password change, principal exit fence, factor removal,
   GDPR erasure). None of them writes a row today.
2. Get the owner to accept the new table, or route the rows through the
   existing audit module. Amendment A1 says the audit events are written "in
   the existing audit module"
   (`ADR-012-AMENDMENT-A1-DRAFT.md`, "What must be built"). The builder's
   reason for not doing so (`audit_logs.tenant_id` is NOT NULL, while
   platform-actor and refused-capability rows have no tenant) holds, but the
   change is a design decision outside the job.
3. Reserve an `INV-*` clause for F18 through `tools/workers/reserve-inv.py` and
   bind the falsifier to it, as Amendment A1 requires. The builder reports this
   as not done.
4. Decide what the device `REJECTED` row records. It has `session_id = NULL`,
   but F18 requires a session id on each row. Either record the caller's own
   session id or record why none exists.

## 1. Table and migration

- Name: `20261128171000_native_session_custody_events.sql` matches
  `YYYYMMDDHHMMSS_description.sql`. `git diff --name-status 40d739f0a0 HEAD -- supabase/`
  shows only `A	supabase/migrations/20261128171000_native_session_custody_events.sql`.
  No applied migration was edited.
- Probe on the whole-chain PGlite replay (`replayed 684 migrations, 0 failures`).
  The script is a scratch file and is not committed:
  - RLS on (`"relrowsecurity": true`), owner `postgres`. Grants are only
    `service_role:INSERT` and `service_role:SELECT` (plus the owner's).
    Policy: `native_session_custody_events_deny_direct roles={anon,authenticated} cmd=* using=false check=false`.
  - anon and authenticated are refused before RLS
    (`SELECT [anon] -> REFUSED: permission denied for schema public`, and the
    same for every command). The policy is defence in depth behind the missing
    grant.
  - service_role bypasses RLS, so on the backend path the rows are protected
    by grants and triggers. `UPDATE [service_role] -> REFUSED: permission denied for table native_session_custody_events`,
    and the same for DELETE, TRUNCATE and `TRUNCATE CASCADE`.
    `DISABLE TRIGGER [service_role] -> REFUSED: must be owner of table native_session_custody_events`.
    Setting `session_replication_role` is refused too.
  - Triggers: `TRUNCATE custody CASCADE [owner/superuser] -> REFUSED: native_session_custody_events.append_only`.
    A cascade that reaches the table only through a referencing parent is also
    refused (`TRUNCATE referencing parent CASCADE [owner/superuser] -> REFUSED: native_session_custody_events.append_only`).
    `TRUNCATE tenants CASCADE` is refused first, by `audit_logs.append_only`.
  - A superuser-less role wrongly granted ALL: with BYPASSRLS, UPDATE, DELETE
    and TRUNCATE are refused by the trigger
    (`UPDATE [f18v_misgranted_bypass] -> REFUSED: native_session_custody_events.append_only`).
    Without BYPASSRLS, UPDATE and DELETE match 0 rows under RLS
    (`rows 3 -> 3`), and TRUNCATE is refused by the trigger.
  - Residual: the table owner, or a superuser, can disable the triggers. That
    is the same owner-level limit every guarded history table has.
- Tenant: `tenant_id` is a nullable FK to `tenants`, for two server-derived
  reasons (platform actor; refused capability). The CHECK
  `native_session_custody_events_presenter_check` forces both NULL on a
  refused capability. That is an explicit, justified class.
- Indexes: `(tenant_id, session_id, occurred_at)` plus the PK. There is no
  production read of the table today; only tests read it. The index is for a
  future tenant-scoped read.
- `node scripts/check-migration-rls.mjs`:
  `PASS: migration RLS lint — 1452 public tables in 684 migrations, 121 control-plane exemptions, 0 baselined violations`
  (exit 0).
- Gate [73] (`scripts/ci-local-gates.sh:2260`): `check-migration-review.mjs --selftest`
  passes, and `check-migration-review.mjs` reports
  `PASS: migration review - 941 reviewed tables, ...` (exit 0) with no entry in
  `scripts/migration-review-declarations.json`. The builder's statement is
  confirmed.
- Mutation, TRUNCATE trigger removed: `review exit=1` with
  `native_session_custody_events: HISTORY_NOT_APPEND_ONLY - audit history needs raising BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers or a superseding-version column`.
  After restoring with `git show HEAD:... > ...`, the review reports PASS again.

## 2. Exactly one row, in the same transaction

Read from the code (`native-session.service.ts`, `web-native-credentials.helper.ts`,
`native-custody-audit.helper.ts`). Every accepted or replayed write uses the
`tx` of the `$transaction` that makes the state change:

| Path | Where |
| --- | --- |
| Bind | `:103` |
| Logout cutoff | `:122` |
| Provider ACCEPTED | `:138`, beside the `provider_pending` update |
| Capability ACCEPTED or REPLAY | `:161`, before the cutoff in the same tx |
| Portal device revoke | helper `:438-448` |

Refusals are written by `recordNativeCustodyRefusal` in their own transaction,
after the refused transaction has rolled back. Provider REJECTED and
INDETERMINATE rows are written after the cutoff commit. Neither has its own
state change.

A failure in the audit write fails the event: the insert is awaited inside the
transaction, so a throw rolls back the state change. The falsifier's injected
failure right after the custody statement leaves neither state nor row, for
bind, logout, capability revoke, the provider outcome and the device revoke.

Replay: ADR-012 section 7 says a replay "answers an idempotent `REVOKED`
acknowledgement and changes nothing else", and F18 lists capability revoke
"(accepted, rejected, replay)" among the events that each write one row. One
REPLAY row and no state change is therefore the ADR's answer. The builder's
choice is confirmed. A device-revoke replay writes none, and F18 lists no
replay for that event.

## 3. What a row and a log line hold

The insert writes only `tenant_id, user_id, session_id, event, outcome,
actor_class`, and `occurred_at` defaults to `clock_timestamp()`. The only
logger call on these paths is the device revoke's
`'session revoke reference did not resolve in caller scope'`, which carries no
identifier. The REJECTED capability row's `session_id` is chosen by the
caller (the route is `@Public`, throttled at 10/min). It is a DTO-validated
UUID, but readers must treat it as unverified.

The verifier added these checks, which pass on HEAD:

- Every provider session id is added to the secret list.
- JWT-shaped (three base64url segments), capability-secret-shaped (a
  standalone 43-character base64url run), long hex (32+) and credential-named
  (`access/refresh token`, `password`, `authorization`, `cookie`,
  `capability_hash`, `session_token`) values are scanned for in every row and
  log line.
- A self-check that these shapes match the real fixtures, so the scan is not
  vacuous.

## 4. Tenant and scope

There is no production read of the table, so no route exposes the rows.
Where the tenant comes from on each path:

| Path | Source of the tenant |
| --- | --- |
| Bind and logout | The verified JWT (`req.user.tenant_id`) |
| Accepted capability or replay | Only once the full capability hash matched under the tenant predicate |
| Refused capability | NULL |
| Device revoke | `requireTenant(caller)` from the BFF session |

No request field selects a tenant, so tenant B's id cannot be written into an
event for tenant A.

## 5. Ceremony behaviour

From `git diff 830dc59223 HEAD` of the touched files, these are the non-audit
changes:

- `native-provider-revocation-helper.ts`: a 401/403 that is not aborted throws
  `NativeProviderRejection`, a `ServiceUnavailableException` subclass with the
  same `{status:'INDETERMINATE', providerRevocation:'PENDING'}` body. The HTTP
  status and body are unchanged.
- `native-session.service.ts`: `bind` is split into `bind` and `bindOnce` (a
  wrapper, not a reorder). In `revoke`, the catch now writes the refusal row
  before throwing the same `NATIVE_REVOCATION_REFUSED` 400.
- On every refusal path, if the refusal-row write fails, its database error
  replaces the typed 401/400. The builder reported this.
- `web-native-credentials.helper.ts`: the `updateMany` result is now read
  (`ended.count`). Statement order is unchanged.

No change was found to token lifetimes, hashing (`sha256` digest), throttles,
error codes or check order.

## 6. Builder-reported gaps

- Device-session revoke: F18 must stay open for this event. Only the portal
  own-device revoke is audited, and the existing admin and self-service routes
  are not (the failing test above). The ADR 7.5 native routes (O-26-6) do not
  exist yet.
- `appendChainedAuditFact` has no production caller (it appears only in
  `backend/src/audit/*.spec.ts`). F18's text asks for an "append-only audit
  row", and the new table's grants and triggers give that at the database
  level, as shown in section 1. The ADR does not ask for hash chaining.
  Amendment A1 does ask for the "existing audit module", so the new table needs
  the owner decision in change 2.

## 7. Mutations (falsifier, `--maxWorkers=3`)

The baseline at HEAD has 2 failing tests: the two device-route tests above.
Each mutant was restored with `git show HEAD:path > path`, and
`git diff --quiet` returned exit 0 afterwards.

| Mutant | Result | Killed by |
| --- | --- | --- |
| Builder: `recordBind` removed | `Tests:       7 failed, 22 passed, 29 total` | 5 more failures: three bind tests, logout accepted, scan inputs |
| Builder: `console.log(accessToken)` in logout | `Tests:       4 failed, 25 passed, 29 total` | Builder scan test and the verifier's shape scan |
| Verifier: a replay recorded as ACCEPTED | `Tests:       3 failed, 26 passed, 29 total` | `replay: one REPLAY row, ...` |
| Verifier: provider rejection never detected | `Tests:       3 failed, 26 passed, 29 total` | `an explicit provider rejection (401) is one REJECTED provider row` |

## Runs in this session

| Command | Result |
| --- | --- |
| `jest src/auth/ src/auth-ceremonies/ --maxWorkers=3` | `Tests:       2 failed, 3509 passed, 3511 total` |
| `jest src/auth/role-grants/role-grants-candidates.spec.ts --maxWorkers=1` | `Tests:       1 failed, 19 passed, 20 total` |
| `jest native-session.spec.ts native-custody-audit.helper.spec.ts web-native-credentials.helper.spec.ts` | `Tests:       36 passed, 36 total` |
| `npx tsc --noEmit -p backend/tsconfig.build.json` | exit 0 |
| `eslint --max-warnings=0`, changed files except `web-native-credentials.helper.ts` | exit 0 |
| eslint on `web-native-credentials.helper.ts`, HEAD and `origin/dev` (`--stdin`) | `✖ 4 problems (4 errors, 0 warnings)` on both |
| `node scripts/check-tenancy-invariants.mjs` | exit 0 |
| `node scripts/check-spec-traceability.mjs` | `PASS` |
| `node --test scripts/operation-catalogue.test.mjs` | `ℹ pass 23`, `ℹ fail 0` |
| `gitleaks git --redact --log-opts "origin/dev..HEAD"` | `no leaks found` |

Notes on these runs:

- The auth jest run: both failures are `role-grants-candidates.spec.ts`, which
  timed out at 60 s under host load. That file and its imports are untouched
  by this change. Run alone, it still timed out once. It was not run on dev, so
  whether it is pre-existing on dev is unproven.
- The eslint errors in `web-native-credentials.helper.ts` are the same four
  `no-unnecessary-type-assertion` errors on both versions, shifted by the
  added lines. They pre-exist on dev, and this change does not make the file
  worse.
- The gitleaks scan covered the 4 commits.
