# Native custody unscoped table: authorization contract

Status: DRAFT. Review status: NOT INDEPENDENTLY REVIEWED. No reviewer has signed this contract, so `REVIEWED_CLOSED_CATALOGUE_CONTRACTS` (`backend/src/common/domain-persistence-contract/scope-class.helper.ts`) does not list the table, and gate [72] reports it as CLOSED_CLASS_CONTRACT_UNREVIEWED. Do not record a reviewer without a real independent review.

Owner: ADR-012 identity custody (the author of the native session custody audit, F18).

Related: ADR-012 finding F18 (`docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`), INV-TENANCY-032 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`), feature 14 FR-014 (`features/feature-14-domain-persistence.md`), migration `supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql`.

## 1. Scope

`public.native_session_custody_unscoped_events` holds the custody rows that have no verified tenant:

- a platform actor's native session event (a verified user, no tenant), and
- a refused capability presenter (no verified principal; only the presented session id is kept).

It has no `tenant_id` column, so it has no tenant route. Tenant-bound rows are in `public.native_session_custody_events`, whose `tenant_id` is NOT NULL.

Columns: `id`, `user_id` (nullable), `session_id` (nullable), `event`, `outcome`, `actor_class`, `occurred_at`. No column holds an access token, a refresh token, a revocation capability or its digest, a provider session id, a device identifier or a request header.

## 2. Who may write

Only the backend service role, through two code paths:

- `backend/src/auth/native-custody-audit.helper.ts` (`recordNativeCustodyEvent`, when the fact's tenant is null), and
- `backend/src/auth/native-custody-session-end.helper.ts` (`recordNativeSessionEnds`, for a session whose `tenant_id` is NULL or for an identity-wide end).

The SECURITY DEFINER trigger `public.bp_native_session_custody_on_delete()` (on `user_sessions`, for a session whose `tenant_id` is NULL) also writes here, and nothing else does. No client role (`anon`, `authenticated`, `public`) has any privilege; the constant-deny policy `native_session_custody_unscoped_events_deny_direct` admits no row to them.

## 3. Who may read

Only the backend service role, with `SELECT`. Every backend read must predicate the session or user explicitly, because the service role bypasses RLS. No tenant read exists: the table has no tenant to predicate on, so a read is an operator or audit read, not a tenant route.

## 4. Guards

- `native_session_custody_unscoped_events_append_only`: BEFORE UPDATE OR DELETE, FOR EACH ROW, raises `native_session_custody_unscoped_events.append_only`.
- `native_session_custody_unscoped_events_no_truncate`: BEFORE TRUNCATE, FOR EACH STATEMENT, raises the same.
- RLS is enabled; `anon`, `authenticated`, `PUBLIC` and `service_role` are revoked, then `service_role` is granted `SELECT, INSERT` only.
- CHECK constraints: the closed event, outcome and actor vocabularies; `replay_check`; `indeterminate_check`; `admin_actor_check` (TENANT_ADMINISTRATOR and SERVER_POLICY only record an accepted DEVICE_SESSION_REVOKE); `principal_check` (a row names a user, except a refused presenter); `presenter_check` (a refused presenter names no user).

## 5. Restore and recovery

Forward recovery only. Rows already written are never moved or deleted. See the restore note for `20261202120000` in `scripts/migration-review-declarations.json`.

## 6. What remains before this contract can be reviewed

1. An independent reviewer (not the author) reads this section against the table, its writers and ADR-012 F18, and records a decision.
2. Only then: an entry in `REVIEWED_CLOSED_CATALOGUE_CONTRACTS`, citing this file and the reviewer and date.
3. Gate [62] (migration RLS lint) also requires a reasoned entry for a table without `tenant_id` in `scripts/migration-rls-control-plane-allowlist.json`. That entry is not added by the change that created this table; it needs the owner's authorization.
