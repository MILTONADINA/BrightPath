# Review record: authorization contract of `control_plane_pending_elevations`

- Date: 2026-12-14 (CST), review run 05:24 to 05:29 CST at commit `2f892b6328`. Reviewer: an independent verifier job
  that wrote none of the table, its migration, its helper or the gate fixes, changed no file and created no commit
  (final `git status --porcelain` empty). Authors: the elevation branch (commits `8c60ad8cb6`, `6372887b74`) and the
  CTO's gate fixes (`6df0dd0f30`, `4203603aef`, `2f892b6328`).
- Subject: `docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md` sections 6 and 7 against
  `supabase/migrations/20261213163000_control_plane_pending_elevations.sql`,
  `backend/src/release-authority/control-plane-pending-elevation.helper.ts` and its callers.
- Rule: feature 14 FR-014 (a table without `tenant_id` is a declared closed catalogue class with an owner and an
  independently reviewed authorization contract) and CLAUDE.md rule 5.

## What was checked, and how to re-run it (from the repository root)

| Claim of the contract | Check | Result |
|---|---|---|
| Production access only through the helper: one read, one completing update, one upsert | `grep -rn "control_plane_pending_elevations" backend/src supabase/functions \| grep -v "\.spec\.ts"` | three statements in `control-plane-pending-elevation.helper.ts`; the only other hits are two fixture statements in `control-plane-prerequisites.repo-contract.test.ts` (765, 773) |
| The read and the completing update predicate `session_id` and `user_id`; the upsert is keyed by the caller's own session with `user_id` from the same context | read of the three statements | read and complete: `session_id` + `user_id`; insert: context session + context user; conflict key `session_id` |
| Both ids are server-derived, never caller-selected | trace of every call site to `resolveCeremonyContext` (`backend/src/auth/web-ceremonies/ceremony-context.helper.ts:38-59`), which matches the admitted request principal against the stored session principal | holds at the admission helper (`control-plane-prerequisite-admission.helper.ts` 127, 194, 231) and the MFA ceremony runtime (`web-ceremonies.runtime.ts` 199-212) |
| The upsert cannot overwrite another principal's pending row | the conflict key is the caller's own authenticated session id | holds on every production path |
| No tenant data and no tenant scope; CONTROL_PLANE is the right class | admission requires a tenant-less session and a live platform authority; compared with `control_plane_audit_facts`, `auth_mfa_code_receipts`, `native_session_custody_unscoped_events` | CONTROL_PLANE (catalogue PLATFORM_CONTROL_PLANE) appropriate; not IDENTITY_CONTROL_PLANE, because the row binds platform release-control or provisioning purpose, not a subject's factor |
| RLS on, deny-direct policy, client roles revoked, service role only | read of the migration; `node --test supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs` | RLS enabled; policy `USING (false) WITH CHECK (false)` for anon and authenticated; service role SELECT, INSERT, UPDATE, DELETE |
| The G3.4 proof fails if RLS is removed | mutation: delete `ENABLE ROW LEVEL SECURITY`, run the identity-platform proof, restore | `control_plane_pending_elevations: RLS disabled`; restored, the proof passes |
| The Prisma model matches the DDL | `backend/prisma/schema.prisma` model against the CREATE TABLE | 9 columns, 3 uuid, 4 text, 2 timestamptz(6), only `completed_at` nullable, primary key `session_id`, no defaults |
| Pins | `node scripts/check-migration-rls.mjs`; census recomputed at `20618f8ea4` and `2f892b6328` | 123 catalogue entries, sha256 matches; census 302 -> 303 with only this table added, 149 operations unchanged |
| Checks | `node scripts/check-migration-rls.mjs --selftest && node scripts/check-migration-rls.mjs`; `node --test scripts/check-migration-rls.test.mjs`; `node scripts/check-migration-review.mjs --selftest && node scripts/check-migration-review.mjs`; `node --test supabase/migrations/tests/preflight_g3_4_*.test.mjs`; `cd backend && npx prisma validate`, the repo-contract and spec suites of `control-plane-prerequisites` | all pass |

One wording note, not a defect: the catalogue reason says production access goes only through the helper; the two
repo-contract fixtures above also touch the table directly in tests.

## Decision

The authorization contract is accepted: the table holds only a session's pending platform elevation, every
production read and write is bound to the server-authenticated session and principal, no client role can read or
write it, and the class is CONTROL_PLANE. The registry entry is
`RELEASE_CONTROL_PENDING_ELEVATION_CONTRACTS` in
`backend/src/common/domain-persistence-contract/scope-class.helper.ts`.
