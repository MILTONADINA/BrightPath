# ADR-008 — Migrations must rebuild the database from empty

Status: proposed (2026-10-18). Clause: INV-DATA-001 in `specs/PLATFORM_INVARIANTS_SPEC.md`.
Gate: `scripts/check-migration-replay.sh`.

## Context

The local E2E harness (2026-10-17) failed a fresh `supabase db reset --local` on the r124
stack at `20260822010000_r122_org_scope_and_grade_release_claims.sql`:
`R122 organization preflight: missing public.public_users`. The suspicion was that
`public.public_users` was created outside migrations (CLAUDE.md rule 5).

## Findings (measured 2026-10-18, branch from origin/dev 50fc8b123)

1. **`public.public_users` is not a drifted table.** In `backend/prisma/schema.prisma`
   `model public_users` carries `@@map("users")`: it is the Prisma *model* name for
   `public.users` (needed because `auth.users` is also `users`). No table named
   `public_users` exists in the introspected hosted schema or in any replay. R122 uses the
   Prisma model name as a SQL table name (`'public_users'` in its preflight array and
   `REFERENCES public.public_users(id)` for `grade_release_notification_claims.recipient_id`).
   The migration is wrong, not the database. Dev's own references (`20260403000001`,
   `20260404000002`) are guarded/skipped (`-- public_users may not exist ...`).
2. **dev replays from empty today.** `supabase start` on a fresh volume applied all 165
   dev migrations plus `seed.sql` with no error. The failure exists only in the r124 stack,
   whose first migration newer than dev that breaks is R122.
3. **Real forward drift after a clean dev replay** (prisma db pull vs schema.prisma):
   0 missing tables, 0 missing columns, 0 enums; 3 missing indexes; 80 divergent
   definitions (67 columns, 13 FK ON DELETE actions).

## Decision

- **Do not create a `public_users` table or view.** A phantom table would let the R122
  FK pass while pointing at an empty table (no recipient would validate), and a view cannot
  be an FK target. The correct fix is at the source: in the (not yet merged to dev) R122
  migration replace `'public_users'` with `'users'` and `public.public_users(id)` with
  `public.users(id)`. Verified in a temp copy: with exactly that edit every one of the 214
  r124-stack migrations applies. This ADR does not edit R122 (outside this branch; rule 5
  forbids editing migrations already applied anywhere, and the owner must confirm R122 was
  never applied to hosted — it cannot have succeeded there if `public.public_users` does not
  exist).
- **Close the 3 real gaps** with `supabase/migrations/20261018010000_restore_prisma_introspected_indexes.sql`:
  `CREATE INDEX IF NOT EXISTS` for `idx_tenant_admin_settings_tenant_key`,
  `communication_settings_tenant_id_idx`, `payment_gateway_settings_tenant_id_idx`.
  Idempotent, no tables (so no RLS/policy decisions), no-op on hosted. It is dated just
  after dev's last migration (`20260803081500`) rather than back-dated, because nothing
  uses these indexes earlier.
- **Do not guess the 80 divergent definitions.** schema.prisma was introspected 2026-07-14;
  migrations run to 2026-08-03, so some are stale-schema (e.g. `client_message_id` widened
  by `20260731202700`); others are hosted-vs-migration divergence (tables that pre-date
  migrations, where `CREATE TABLE IF NOT EXISTS` was a no-op). Which side is right needs a
  hosted `pg_dump --schema-only`. They are listed in
  `scripts/migration-replay-known-divergence.txt`. Section 1 (72 lines: 56 column lines, 13 `fk_mismatch` lines and 3 `missing_index` lines, each stated outright by a committed `CREATE TABLE` (mostly `20260117000000_baseline.sql`; `student_pathway_selections.selection_date` by the `DROP TABLE` + `CREATE TABLE` in `20260714100000:53`) or index statement (e.g. `:11025` `audit_logs_user_id_fkey ... ON DELETE SET NULL`) while `schema.prisma` disagrees; incl. `conversation_messages.client_message_id`: `20260731202700` widens it to varchar(255), `schema.prisma` still says 64) is DECIDED BY THE
  REPO: a committed migration states the target (`20260324000001` SET NOT NULL on
  `audit_logs`/`dormitory_rooms`/`hostel_rooms` `tenant_id`; `invoices.balance` is a Prisma `dbgenerated` default
  no plain column DEFAULT can reproduce; `20260403000001:26/40/48/91` state `updated_at ... NOT NULL DEFAULT CURRENT_TIMESTAMP` on
  `alumni_event_registrations`/`credit_note_applications`/`jss_practical_scores`/`user_sessions` while `schema.prisma` has `DateTime?`), so they need an owner decision (refresh
  schema.prisma or confirm hosted), not a dump. Section 2 (11 column lines: `attachment_logbooks.hours_worked`, only an `ADD COLUMN IF NOT EXISTS`; `user_security_preferences.created_at/updated_at`, only a `CREATE TABLE IF NOT EXISTS`; all eight `inventory_items` lines, where the baseline CREATE states them but `20260607193000`/`20260607193100` headers say the table pre-existed on hosted with a different shape) is
  UNKNOWN-NEEDS-HOSTED-DUMP. The gate
  tolerates exactly those lines, fails on any new divergence, and fails when a listed line
  stops drifting (ratchet: the list only shrinks).
- **Gate** (`scripts/check-migration-replay.sh`, wired as gate [60] in
  `scripts/ci-local-gates.sh`): `supabase stop --no-backup` + `supabase start` (a brand-new
  database, all migrations + seed), `prisma db pull` against 127.0.0.1 into a temp file, and
  `scripts/lib/prisma-schema-drift.mjs` diff. Docker unreachable is exit 2, never a pass.
  `--selftest` plants nine drifts in the rebuilt DB (table, column, column type, index, FK onDelete, FK onUpdate, index sort order, index access method, `@@ignore`) and requires the diff to
  report it. Replay uses stop+start instead of `db reset` because the worker sandbox that
  produced this ADR blocks `db reset`; both start from an empty database.
  Fail-closed: a failed `supabase stop`, a DB container still running after it, an
  applied-migration count (log and `supabase_migrations.schema_migrations`) that differs
  from the number of `supabase/migrations/*.sql` files, or an empty log each stop the gate
  (exit 2 / 1). Docker-free specs for these paths and for every drift kind (column,
  nullability, index, enum, FK, `@ignore`, `@@ignore`) are `scripts/check-migration-replay.test.mjs`
  and `scripts/prisma-schema-drift.test.mjs`, run first inside gate [60].

## Attribute coverage (class sweep directive: the whole class, not one attribute)

`scripts/lib/prisma-schema-drift.mjs` (argument parsing in `scripts/lib/prisma-attr-parse.mjs`
is quote- and bracket-aware, so nested parens and `fields:` named arguments parse like their
positional forms). Each COMPARED row has a case in `scripts/prisma-schema-drift-attrs.test.mjs`;
the replay selftest additionally plants the ones marked (R).

Compared:
- Model: table identity `@@schema` + `@@map` (a rename is missing_table); `@@ignore` (R).
- Field: type, optional `?`, list `[]`, native type and its arguments (`@db.VarChar(n)`),
  `@default(...)`, `@updatedAt`, `@map`, `@ignore`; presence (missing_column) (R).
- Index / unique / primary key (`@@index`, `@@unique`, `@@id`, field-level `@unique`/`@id`):
  kind, column set and column ORDER, per-column `sort` (Asc is the default) (R), `length`,
  `ops` (opclass), access method `type` (BTree is the default) (R), partial `where`,
  `clustered`, and any other named argument. An unknown model-level attribute is kept verbatim.
- Whitespace inside quoted strings (`@default("a  b")`, `dbgenerated("...")`, `where: "..."`) is
  significant; only whitespace outside quotes is collapsed (`collapse` in `prisma-attr-parse.mjs`).
- Foreign key: fields, references, `onDelete` (NoAction folded into Restrict, as both block
  the delete) (R), `onUpdate` (R), target table.
- Enum: values, each value's `@map`, `@@map` (DB type name), `@@schema` (public = default).
  Enum drift cannot be planted in the replay DB (every enum in schema.prisma is auth-owned),
  so it is proven by unit specs only.

Deliberately NOT compared:
- Index and FK constraint names (`map:`/`name:`): hosted and migration-built constraint names
  differ for the same definition; the definition is what behaves. Index identity is the definition, but multiplicity IS compared: N indexes with one definition are N entries (`<key> (copy k)`), so a replay that builds one where hosted has two is `missing_index`. FKs follow the same rule: N FKs on the same fields and target are N entries (`<key> (copy k)`), their actions sorted per key so declaration order cannot change the result; a replay with fewer copies is `missing_fk`.
- `@@unique`/`@@id` client `name:` and relation names (`@relation("X")`): Prisma-client-only.
- Enum value ORDER: sorted before comparison (introspection order depends on ADD VALUE history).
- Back-relation fields (not columns); `@@fulltext`/`type` composite blocks (not PostgreSQL).

Running the full class sweep on this base surfaced two index divergences the old diff hid
(sort order and a partial predicate); they are in Section 1 of the known-divergence list,
because committed migrations state both definitions (`20260612120000` partial index,
`20260714091000:63` `trip_date DESC`) and `schema.prisma` disagrees.

Known-divergence caps: `scripts/migration-replay-known-lists.test.mjs` (run in gate [60]) pins
the entry counts of both lists (83 divergence lines, 184 reverse tables). Widening a list fails that
spec until the cap is raised in a reviewed diff; shrinking is always allowed (and the ratchet in the
drift script forces it).

Gate number: the gate is `[60]` in `scripts/ci-local-gates.sh` because `[29]` through `[59]` were taken by the time
this branch merged dev (renumbered from `[29]` at that merge; AGENTS.md/CLAUDE.md no longer state a gate count). No registry in the repo assigns this gate any other number.

Known-divergence list honesty: ONLY Section 2 (11 lines) is UNKNOWN-NEEDS-HOSTED-DUMP. Section 1
(72 lines; 83 total) is an owner DECISION (refresh schema.prisma or confirm hosted), not a dump.

## Not derivable from schema.prisma (UNKNOWN-NEEDS-HOSTED-DUMP)

Prisma does not model functions, triggers, RLS policies, grants, views, extensions,
check constraints, or column comments. Parity of these between hosted and replay is
unverified; a `pg_dump --schema-only` comparison of hosted vs replay is the follow-up.
Reverse drift (replay has, schema.prisma lacks) is large; extra columns/FKs/indexes are
report-only, but an extra TABLE is a gate failure unless listed in
`scripts/migration-replay-known-reverse-tables.txt` (a shrink-only ratchet; a new
migration table needs a Prisma model). Current size:
18 auth + 166 public tables, 2109 columns, 601 FKs, 1126 indexes — schema.prisma is stale
relative to migrations; re-introspecting it is the cure and is owner-controlled.

## Hosted deployment (OWNER step — not run here)

`20261018010000` sorts after every migration already in the repo and on hosted, so it
applies in order through the normal deploy path; no out-of-order handling and no
history-repair step is needed. The statements are `IF NOT EXISTS`, so it is a no-op for
indexes hosted already has. (It was first dated 20260803090000, which sorts before
already-applied hosted versions; it was renamed to avoid that.)

Run against the hosted project only by the owner, after review. Before applying R122 on any
database, fix its `public_users` references as above.

## Open item found while proving the r124 stack

After the one-token R122 fix, all 214 migrations apply, but `supabase/seed.sql` (identical
in dev and e2e-local) then fails: `non-group organization must have exactly one school
profile` (`public.assert_organization_school_pair()`, from
`20260904210000_school_authorization_scope.sql`). The seed needs updating for that
constraint; `supabase/seed.sql` is outside this task's editable paths.

## CI status and seed.sql (UNVERIFIED — read before relying on gate [60] in CI)

- **CI.** `.github/workflows/code-quality-gates.yml` runs `bash scripts/ci-local-gates.sh`, so
  gate [60] runs in CI. That workflow has no Supabase- or Docker-specific setup step (the
  `supabase` CLI is a root devDependency, installed by `pnpm install --frozen-lockfile`).
  The lock dir defaults to /private/tmp when it exists, else $TMPDIR (Linux runners).
  Nobody has shown that `supabase start` completes on that runner, so it is UNVERIFIED
  whether gate [60] can pass in CI. If it cannot, the gate fails closed (exit 2 / 1), never green.
- **seed.sql.** The "Open item" above is about the r124 stack. On THIS base (dev + the
  `20261018010000` index migration) the 2026-10-18 replay on a free local stack applied all 166
  migrations (165 dev + the index migration) plus `seed.sql` from empty with no error (`replay ok: 166 migrations applied from
  empty (schema_migrations=166)`), so `seed.sql` passes here.
- **Allow-list pinning.** Every `*_mismatch` entry in `scripts/migration-replay-known-divergence.txt`
  is pinned (`<kind> <object> expected=[..] actual=[..]`, values copied from a real replay). A bare
  `<kind> <object>` mismatch entry is blocking: the tool exits 1 and prints `UNPINNED-ALLOW` with the pin.


## Stack lock

The gate runs `supabase stop --no-backup`, which destroys any stack using the shared
container names. It therefore takes `bp-supabase-stack.lock` in `/private/tmp` when it
exists, else in `$TMPDIR` (`mkdir`, atomic) and exits 2 if it is held, releasing it on exit.

### Round 19: academic_programs idx_academic_programs_dept

`schema.prisma` is hosted-introspected (2026-07-14) and must not be edited to guess hosted state. Round 18 deleted `@@index([department_id], map: "idx_academic_programs_dept")` because `20260117000005_lint_fixes.sql:14` drops it; that was reverted. It is now a pinned Section 1 `missing_index public.academic_programs @@index([department_id])` entry: OWNER decision (refresh schema.prisma or confirm hosted).
