# Native custody unscoped table: authorization contract

Status: DRAFT. Review status: NOT INDEPENDENTLY REVIEWED. No reviewer has signed this contract, so `REVIEWED_CLOSED_CATALOGUE_CONTRACTS` (`backend/src/common/domain-persistence-contract/scope-class.helper.ts`) does not list the table, and gate [72] reports it as CLOSED_CLASS_CONTRACT_UNREVIEWED. Do not record a reviewer without a real independent review.

Owner: ADR-012 identity custody (the author of the native session custody audit, F18).

Related: ADR-012 finding F18 (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`), INV-TENANCY-032 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`), feature 14 FR-014 (`features/feature-14-domain-persistence.md`), feature 26 (`features/feature-26-native-session-custody.md`), migration `supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql`.

Class declaration: the migration header declares `CONTROL_PLANE` (accepted by the TypeScript classifier in `backend/src/common/graph-domain-persistence-policy-helper.ts`). The RLS control-plane allowlist entry uses `PLATFORM_CONTROL_PLANE`, the class the other `CONTROL_PLANE` tables use. `IDENTITY_CONTROL_PLANE` is not used: the TypeScript classifier does not accept it.

## 1. Scope

`public.native_session_custody_unscoped_events` holds the custody rows that have no verified tenant:

- a platform actor's native session event (a verified user, no tenant), and
- a refused capability presenter (no verified principal; only the presented session id is kept).

It has no `tenant_id` column, so it has no tenant route. Tenant-bound rows are in `public.native_session_custody_events`, whose `tenant_id` is NOT NULL. Rows that existed in `native_session_custody_events` before `20261202120000` with a NULL tenant were moved here by that migration, keeping their `id`, `session_id`, `event`, `outcome`, `actor_class` and `occurred_at`.

Columns: `id`, `user_id` (nullable), `session_id` (nullable), `event`, `outcome`, `actor_class`, `occurred_at`. No column holds an access token, a refresh token, a revocation capability or its digest, a provider session id, a device identifier or a request header.

## 2. Who may write

Only the backend service role, through three code paths:

- `backend/src/auth/native-custody-audit.helper.ts:74`, the INSERT in `recordNativeCustodyEvent` (lines 68-78), taken when `fact.tenantId === null`;
- `backend/src/auth/native-custody-session-end.helper.ts:82`, the INSERT of `recordNativeSessionEnds` for a session whose `tenant_id` is NULL (the branch `typeof end.tenantId !== 'string'`, which covers `null` and an identity-wide end). The callers are `backend/src/auth/web-native-credentials.helper.ts:446`, `backend/src/auth/session-tracking.helper.ts:337`, `backend/src/security/security-sessions.service.ts:48,93`, `backend/src/security/security-write.service.ts:107`, `backend/src/security/security-session-termination.helper.ts:34`, `backend/src/identity/identity-contact-change-complete.helper.ts:74`, and the erasure helper `backend/src/gdpr/gdpr-identity-erasure.helper.ts:58,113`;
- the SECURITY DEFINER trigger `public.bp_native_session_custody_on_delete()` (`supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql:189-223`, the unscoped branch at line 197), on `user_sessions` delete, when `OLD.tenant_id IS NULL`.

No other code path writes here. No client role (`anon`, `authenticated`, `public`) has any privilege; the constant-deny policy `native_session_custody_unscoped_events_deny_direct` admits no row to them.

## 3. Who may read

Only the backend service role. Every read must predicate the session or user explicitly, because the service role bypasses RLS. The only reads in the code are the idempotency checks `NOT EXISTS (... native_session_custody_unscoped_events ...)` in `native-custody-session-end.helper.ts:92` and in the identity-delete trigger, both keyed by `session_id`. No operator or audit read path exists yet. No tenant read exists: the table has no tenant to predicate on, so any future read is an operator or audit read, not a tenant route, and needs its own review.

## 4. Grants, RLS and guards

- RLS is enabled. `anon`, `authenticated`, `PUBLIC` and `service_role` are revoked, then `service_role` is granted `SELECT, INSERT` only (no UPDATE, DELETE or TRUNCATE grant).
- The policy `native_session_custody_unscoped_events_deny_direct` is `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`.
- `native_session_custody_unscoped_events_append_only`: BEFORE UPDATE OR DELETE, FOR EACH ROW, raises `native_session_custody_unscoped_events.append_only`.
- `native_session_custody_unscoped_events_no_truncate`: BEFORE TRUNCATE, FOR EACH STATEMENT, raises the same. TRUNCATE fires no row trigger, so this statement guard is what refuses it.
- The guard function `bp_native_session_custody_unscoped_guard()` is revoked from `PUBLIC`, `anon` and `authenticated`.
- CHECK constraints: the closed event, outcome and actor vocabularies; `replay_check`; `indeterminate_check`; `admin_actor_check` (TENANT_ADMINISTRATOR and SERVER_POLICY only record an accepted DEVICE_SESSION_REVOKE); `principal_check` (a row names a user, except a refused presenter); `presenter_check` (a refused presenter names no user).
- The only statement that disables the tenant table's guard is the move in `20261202120000`, which disables the tenant table's append-only trigger for one DELETE and re-enables it before the tenant_id NOT NULL change. That is in the migration, not in this table's guards.

## 5. Personal data

A row holds:

- `user_id`: the verified auth user id of a platform actor's event, a pseudonymous identifier of a natural person. NULL for a refused presenter.
- `session_id`: the backend session id (`user_sessions.id`), linked to that user. For a refused presenter it is the presented session id, which names no verified principal.
- `event`, `outcome`, `actor_class`: a closed vocabulary (bind, logout, revoke, device-session revoke, provider revocation; accepted, rejected, replay, indeterminate; the actor class).
- `occurred_at`: the database time of the event.

It is an audit of a session's lifecycle, so it is personal data under GDPR (a user id plus a sign-in or sign-out time).

## 6. Retention and erasure

Retention: there is no retention job and no purge for this table. The retention period is not decided: feature 26 states "no default number here", and the owner/counsel decision is open (LB-08). Until an owner decides, rows are kept, and no code path can shorten that, because the table is append-only.

Erasure: the table is append-only, so an erasure cannot null or delete `user_id` or `session_id` in place. The GDPR erasure path does not update these rows; it appends a DEVICE_SESSION_REVOKE row through `recordNativeSessionEnds` (`backend/src/gdpr/gdpr-identity-erasure.helper.ts:58,113`), which is asserted in `backend/src/gdpr/gdpr-erasure.service.spec.ts:430-436`.

The existing rule for the tenant table is the one this table follows: `supabase/migrations/20261128171000_native_session_custody_events.sql` requires that "a row must outlive the session and the account it describes", and its `user_id` and `session_id` carry no foreign key on purpose. This contract applies the same rule.

Open for the reviewer: whether a retained, verified `user_id` in an append-only audit satisfies GDPR erasure is a legal and owner decision (LB-08), not an engineering one. This contract does not decide it.

## 7. What the table must never hold

- An access token, a refresh token, a revocation capability or its digest (ADR-012 F18 forbids them).
- A provider session id, a device identifier, a password, an e-mail address or a request header.
- A `tenant_id`: the table has no such column. A tenant-bound row belongs in `native_session_custody_events` (INV-TENANCY-032). A writer must not place a tenant-bound row here.
- A free-text field: no column takes free text.
- A row that names a user and a refused presenter at the same time (`presenter_check`).

## 8. Restore and recovery

Forward recovery only. Rows already written are never deleted by a later migration. The move in `20261202120000` is one-time, in its own transaction, and fails without moving anything when a tenant-less row is neither a platform actor event nor a refused presenter. See the restore note for `20261202120000` in `scripts/migration-review-declarations.json`.

## 9. What remains before this contract can be reviewed

1. An independent reviewer (not the author) reads this contract against the table, its writers and ADR-012 F18, and records a decision.
2. Only then: an entry in `REVIEWED_CLOSED_CATALOGUE_CONTRACTS`, citing this file and the reviewer and date.
3. The reviewer decides the open question in section 6 (retained `user_id` and GDPR erasure) and the retention period (LB-08).
4. Gate [62] has an allowlist entry for this table in `scripts/migration-rls-control-plane-allowlist.json`, class `PLATFORM_CONTROL_PLANE`, added in the fix round for `b8a200657a`, with the `ALLOWLIST_SIZE` and `ALLOWLIST_SHA256` pins in `scripts/check-migration-rls.mjs` updated. The reviewer confirms that entry as part of this review.
