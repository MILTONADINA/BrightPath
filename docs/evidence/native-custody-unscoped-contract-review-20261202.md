# Review record: authorization contract of `native_session_custody_unscoped_events`

- Date: 2026-12-02 (CST). Reviewer: the CTO session. Author of the table, migration and contract: worker jobs
  `custody-events-scope-class` and `custody-events-scope-class-r2` (commits b8a200657a, a77bf3d69a). The reviewer wrote
  none of them and changed none of their SQL.
- Subject: `docs/architecture/proposals/NATIVE-CUSTODY-UNSCOPED-CONTRACT.md` against
  `supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql` and the backend writers.
- Rule: feature 14 FR-014 and INV-TENANCY-029 (a table without `tenant_id` is a declared closed catalogue class with an
  owner and an independently reviewed authorization contract).

## What was checked, and how to re-run it (from the repository root)

| Claim of the contract | Check | Result |
|---|---|---|
| Only two backend code paths and one trigger write the table | `grep -rn "native_session_custody_unscoped_events" backend/src \| grep -v "\.spec\.ts"` | INSERTs only at `native-custody-audit.helper.ts:74` and `native-custody-session-end.helper.ts:82`; one read (`:92`, the idempotency check); the trigger branch is in the migration |
| No client role has any privilege; service role has SELECT and INSERT only | `grep -nE "^(REVOKE\|GRANT\|CREATE POLICY)" -A1 supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql` | `REVOKE ALL ... FROM PUBLIC, anon, authenticated, service_role`; `GRANT SELECT, INSERT ... TO service_role`; policy `FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)` |
| UPDATE, DELETE and TRUNCATE are refused on both tables after the migration | `node --test supabase/migrations/tests/native_session_custody_tenant_scope.test.mjs supabase/migrations/tests/native_session_custody_tenant_move.test.mjs` | 17 pass, 0 fail (replayed chain) |
| Existing tenant-less rows are moved with id and time kept; the tenant table's guard is back on | same two files (the move test seeds both row kinds before applying the file) | pass; the guard is disabled by a static statement for one DELETE and re-enabled, then asserted |
| No column can hold a token, capability, digest or free text | read of the CREATE TABLE and its CHECK constraints | seven columns; three closed vocabularies; no text column without a CHECK |
| The table has no tenant route and a tenant-bound row cannot be written here | CHECKs `principal_check` and `presenter_check`; writers branch on a NULL tenant only | holds |
| Backend behaviour unchanged for tenant-bound events | `cd backend && npx jest --runInBand --testPathPatterns 'adr012-f18\|native-custody\|native-session\|gdpr-erasure\|staff-offboarding'` | 13 suites, 144 tests pass |
| Gates | sections 60, 62, 73, 47 through `run-gate-section-v1.py` | PASS each; section 72 reported only `CLOSED_CLASS_CONTRACT_UNREVIEWED` for this table before this record |

ADR-012 does not name a single custody table (`grep -rn "native_session_custody_events" docs/architecture/ADR` prints
nothing), so the split needs no ADR edit.

## Decision

The authorization contract is accepted: who writes, who reads, the grants, row level security, the append-only and
truncate guards, and what the table must never hold are stated correctly and are enforced by the database.

## Not decided here

- Retention period, and whether a retained `user_id` in an append-only audit satisfies erasure: LB-08, the owner and
  counsel. The same question has applied to `native_session_custody_events` since `20261128171000`.
- True multi-connection behaviour of the writers: the proofs run on PGlite (one connection).
