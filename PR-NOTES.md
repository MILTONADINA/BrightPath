# PR notes: feature 57 (API sync / offline) on branch feature/p5-s57-20261110

Working notes for the PR body. Nothing here is a product decision; open items
are listed so the CTO can answer between rounds.

## Decisions recorded (CTO answers)

- `subjects` is tenant reference data: it has no school predicate in the offline
  pull. Schema line: `model subjects { id, tenant_id, name, code, description,
  category, department_id, is_active, created_at, updated_at, ... }` in
  `backend/prisma/schema.prisma` (no `organization_id` column). The pull
  predicates tenant only for it; `sync-pull-school-scope.postgres.spec.ts`
  proves it stays tenant-scoped.
- Empty pulls for actors without role rows are correct (fail closed). Student
  and parent callers are P3 (LB-08).
- One school per pack (ADR-006): `school_id` is required on the offline-pack
  request; the cursor is bound to `school:<id>`; a school-A cursor used for
  school B is `403 SYNC.CURSOR.PARTITION` with a `resync: FULL` instruction.
- PRELOAD_DATASET_MAX_AGE_HOURS stays unset (owner value): every preload is
  UNAVAILABLE / `EXPIRY_POLICY_UNSET`. Capped collection: whole dataset
  UNAVAILABLE.

## Spec gaps (not built; the spec wording does not state them)

- Retained-report payload custody and key ownership are not in the spec. The
  read path returns only the as-of identity. The producer of retained reports is
  absent, so the read path is dark (no row is ever written by a product path).
- FR-001 extras not in the spec wording: source version, capacity figure,
  revocation policy, real paging of the preload bundle.
- FR-010: the spec leaves the owning feature open (open question 6).
- Capabilities (`backend/src/common/capabilities/offline-sync.capabilities.ts`)
  are working names only; there is no grant source yet (OWNER-GRANT-001), so the
  conflict/intent routes authorize from the actor's current role rows in the
  target school and do not read a capability grant.
- `security_rounds` has no school column: its operations are tenant-scoped and
  its intents/conflicts carry `organization_id = NULL`.
- The spec names the intent table `sync_intents`; the implemented table is
  `sync_operation_intents` (same role: unique `(tenant_id, intent_id)`).
- The conflict resolution vocabulary (`KEEP_SERVER`, `APPLY_AUTHORED`) is the
  smallest set that keeps both versions and never decides by timestamp; the spec
  says only "domain-specific resolve actions".

## Waiting on other work (not reported again)

- FR-013 replay authorization tuple: built for school, role set and release
  profile version (`backend/src/sync/sync-operation-authority.helper.ts`,
  typed `CHANGED_AUTHORITY`, `409 SYNC.AUTHORITY.CHANGED`, recorded on the
  intent and answered by authenticated status). The roster/assignment version
  waits for `academic_assignment_versions` (PR #550): until then any captured
  `roster_version` is refused as CHANGED_AUTHORITY (deny by default).
  Open questions: (a) when `academic_assignment_versions` lands, is the
  comparison exact version equality or "no change touching this class
  section/subject since capture"? (b) is a WIDENED role set a change (built:
  yes, exact set equality, conservative) or only a narrowing? (c) should a
  send WITHOUT a captured tuple from a native client be refused once the native
  profile is enabled (built: optional, existing checks apply)? (d) the captured
  school versus the target record's leaf school check belongs in
  `sync-operation-commit.helper.ts` (staged in wiring.md, not built here).
  The FR-013 clause "interface online but authenticated backend unreachable ->
  intent stays pending, UI says unavailable" is a client (Flutter) behaviour,
  not built in this backend group.
- FR-003 and the signed-lease part of FR-016, and the signed-profile verifier
  seam of FR-029: wait for ADR-007 / the Ed25519 release manifest (PR #530).

## Blocked: P4 (native)

- Flutter `SyncOperation(table, entityId, data)` replacement.
- Low-end device / network envelope measurements.
- FR-017 client tombstone handling (the backend part is done).
- Native profile of ten operations: listed, unreviewed, disabled until the
  session-custody ADR is accepted.

## Real-database proof

`backend/src/sync/sync-pull-school-scope.postgres.spec.ts` executes the
school-bound pull SQL against real Postgres tables (PGlite, through
`supabase/migrations/tests/fixtures/pglite-query-worker.mjs`) holding two
schools of one tenant plus a school of another tenant, and proves no
cross-school or cross-tenant row. The CTO runs the Docker replay before merge.
