#!/usr/bin/env bash
# check-migration-replay.sh - INV-DATA-001 gate.
#
# Proves the committed supabase/migrations (+ seed.sql) rebuild the schema from an
# EMPTY local database, and that the rebuilt schema matches backend/prisma/schema.prisma
# (the schema introspected from the hosted DB).
#
#   bash scripts/check-migration-replay.sh            # replay + drift diff
#   bash scripts/check-migration-replay.sh --selftest # also proves a planted missing table is caught
#   bash scripts/check-migration-replay.sh --postgres --selftest # isolated-tier admission guards only
#   bash scripts/check-migration-replay.sh --postgres # job-owned PG17: public Prisma + migration classes
#
# LOCAL DOCKER ONLY. The Prisma introspection URL is the hard-coded local Supabase
# Postgres (127.0.0.1); nothing hosted is contacted and nothing is written to
# backend/prisma/schema.prisma (the pulled schema goes to a temp dir).
#
# Exit: 0 clean | 1 replay failed or drift found | 2 environment cannot run the gate
# (Docker down, deps missing, or the stack could not be torn down before the replay).
# Docker being down is exit 2, never a pass: a dead daemon must not look green.
#
# Replay = `supabase stop --no-backup` (drops the DB volume) then `supabase start`,
# which applies every migration + seed.sql to a brand-new database. The stack is
# left STOPPED on exit. It takes the machine-wide lock bp-supabase-stack.lock in /private/tmp
# when that exists, else in $TMPDIR (exit 2 if held) because the stop kills any stack with the shared container names.
set -uo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT" || exit 2
if [ "${1:-}" = "--postgres" ]; then
  # Job-owned PG17 only; never stop/reset the machine-wide Supabase stack.
  # This complementary tier checks all public Prisma scalar columns and real
  # populated upgrades/recovery. The default Supabase structural gate remains.
  shift
  exec node scripts/run-migration-replay-postgres.mjs "$@"
fi
SELFTEST=0
[ "${1:-}" = "--selftest" ] && SELFTEST=1

WORK=$(mktemp -d "${TMPDIR:-/tmp}/migration-replay.XXXXXX")
DB_PORT=$(awk '/^\[db\]/{d=1;next} /^\[/{d=0} d && $1=="port"{print $3; exit}' supabase/config.toml)
PROJECT_ID=$(awk -F'"' '/^project_id/{print $2; exit}' supabase/config.toml)
DB_PORT=${DB_PORT:-54322}
LOCAL_URL="postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres"
DB_CONTAINER="supabase_db_${PROJECT_ID}"
SB=(pnpm exec supabase)

# Machine-wide stack lock: `supabase stop --no-backup` destroys ANY running stack with
# these container names, so only one job may own it. mkdir is atomic.
# The shared lock lives in /private/tmp (macOS) when that exists; elsewhere (Linux CI) use TMPDIR.
LOCK_BASE=${BP_STACK_LOCK_BASE:-/private/tmp}
[ -d "$LOCK_BASE" ] || LOCK_BASE=${TMPDIR:-/tmp}
LOCK=${BP_STACK_LOCK_DIR:-$LOCK_BASE/bp-supabase-stack.lock}
OWN_LOCK=0
cleanup() {
  if [ "$OWN_LOCK" -eq 1 ]; then
    "${SB[@]}" stop --no-backup >/dev/null 2>&1 || true
    rmdir "$LOCK" 2>/dev/null || true
  fi
  # Retain nonempty diagnostic directories for the caller's scratch retention.
  rmdir "$WORK" 2>/dev/null || true
}
trap cleanup EXIT

if ! docker info >/dev/null 2>&1; then
  echo "check-migration-replay: Docker daemon is not reachable (start Docker Desktop). Refusing to pass." >&2
  exit 2
fi
if ! mkdir "$LOCK" 2>/dev/null; then
  echo "check-migration-replay: $LOCK is held: another job owns the local Supabase stack. Refusing to stop it." >&2
  exit 2
fi
OWN_LOCK=1
[ -x backend/node_modules/.bin/prisma ] || { echo "check-migration-replay: backend deps missing (pnpm install)" >&2; exit 2; }

replay() {
  # A failed or partial teardown must stop the gate: a leftover stack (e.g. another
  # job's) would skip the replay and the drift diff would read stale data.
  if ! "${SB[@]}" stop --no-backup >"$WORK/stop.log" 2>&1; then
    echo "check-migration-replay: 'supabase stop --no-backup' failed; cannot guarantee a from-empty replay. Last lines:" >&2
    grep -v -i "key\|secret\|jwt" "$WORK/stop.log" | tail -10 >&2
    return 2
  fi
  if [ -n "$(docker ps -q --filter "name=^${DB_CONTAINER}\$" 2>/dev/null)" ]; then
    echo "check-migration-replay: ${DB_CONTAINER} is still running after stop; refusing to diff stale data." >&2
    return 2
  fi
  # start prints local API keys; keep its output in a log and show only on failure.
  if ! "${SB[@]}" start >"$WORK/start.log" 2>&1; then
    echo "REPLAY FAILED (supabase start). Last lines:" >&2
    grep -v -i "key\|secret\|jwt" "$WORK/start.log" | tail -25 >&2
    return 1
  fi
  # An exit-0 start with an empty or partial log must not read as a replay.
  local want applied recorded
  local MIN_MIGRATION_FILES=100  # corpus floor: a vacuous find must never read as a replay
  want=$(find supabase/migrations -maxdepth 1 -name '*.sql' | wc -l | tr -d ' ')
  applied=$(grep -c '^Applying migration' "$WORK/start.log")
  if [ "$want" -eq 0 ] || [ "$want" -lt "$MIN_MIGRATION_FILES" ] || [ "$applied" -ne "$want" ]; then
    echo "REPLAY FAILED: $applied 'Applying migration' lines for $want migration files in supabase/migrations." >&2
    return 1
  fi
  # seed.sql is part of the claimed replay: seeding must be enabled in config.toml AND the
  # start log must show the CLI actually ran it ("Seeding data from supabase/seed.sql...").
  local seed_on
  seed_on=$(awk '/^\[db\.seed\]/{s=1;next} /^\[/{s=0} s && $1=="enabled"{print $3; exit}' "${BP_REPLAY_CONFIG:-supabase/config.toml}")
  if [ "$seed_on" != "true" ] || [ ! -f supabase/seed.sql ]; then
    echo "REPLAY FAILED: [db.seed] enabled='${seed_on:-<unset>}' (or supabase/seed.sql missing); the replay would skip seed.sql." >&2
    return 1
  fi
  if ! grep -q '^Seeding data from .*seed\.sql' "$WORK/start.log"; then
    echo "REPLAY FAILED: the start log has no 'Seeding data from ...seed.sql' line; seed.sql did not run." >&2
    return 1
  fi
  recorded=$(docker exec "$DB_CONTAINER" psql -U postgres -tAc "SELECT count(*) FROM supabase_migrations.schema_migrations" 2>/dev/null | tr -d '[:space:]')
  if [ "$recorded" != "$want" ]; then
    echo "REPLAY FAILED: schema_migrations has '${recorded:-<unreadable>}' rows for $want migration files." >&2
    return 1
  fi
  echo "replay ok: $applied migrations applied from empty (schema_migrations=$recorded)"
}

pull() {
  local out=$1
  printf 'generator client {\n  provider = "prisma-client-js"\n}\n\ndatasource db {\n  provider = "postgresql"\n  schemas  = ["auth", "public"]\n}\n' >"$out"
  cat >"$WORK/prisma.config.ts" <<EOF
import { defineConfig } from '$ROOT/backend/node_modules/prisma/config';
export default defineConfig({
  schema: '$out',
  datasource: { url: '$LOCAL_URL' },
});
EOF
  (cd backend && pnpm exec prisma db pull --config "$WORK/prisma.config.ts" >"$WORK/pull.log" 2>&1) || {
    echo "prisma db pull failed:" >&2; tail -15 "$WORK/pull.log" >&2; return 1; }
}

drift() {
  node scripts/lib/prisma-schema-drift.mjs backend/prisma/schema.prisma "$1" \
    --allow scripts/migration-replay-known-divergence.txt \
    --reverse-allow scripts/migration-replay-known-reverse-tables.txt \
    --set-null-columns "$WORK/set-null-columns.tsv" \
    --fk-actions "$WORK/fk-actions.tsv"
}

# Catalog evidence for the comparator's SET NULL / SET DEFAULT fold rule: which child
# columns a constraint's column-list referential action confines the nulling to.
# `prisma db pull` discards that list (a column-list SET NULL introspects exactly like a
# plain one), so pg_constraint.confdelsetcols is the only source. One
# "<child>(<cols>)-><parent>(<refs>)\t<column,list>" line per such constraint; an empty
# file means none exists, and every nulling scoped fold then fails closed.
nulling() {
  docker exec "$DB_CONTAINER" psql -U postgres -tA -F $'\t' -c "
    SELECT cn.nspname || '.' || cc.relname || '(' || ch.cols || ')->'
           || pn.nspname || '.' || pc.relname || '(' || pa.cols || ')',
           sn.cols
      FROM pg_constraint c
      JOIN pg_class cc ON cc.oid = c.conrelid
      JOIN pg_namespace cn ON cn.oid = cc.relnamespace
      JOIN pg_class pc ON pc.oid = c.confrelid
      JOIN pg_namespace pn ON pn.oid = pc.relnamespace
      JOIN LATERAL (SELECT string_agg(a.attname, ',' ORDER BY k.ord) AS cols
                      FROM unnest(c.conkey) WITH ORDINALITY k(attnum, ord)
                      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) ch ON true
      JOIN LATERAL (SELECT string_agg(a.attname, ',' ORDER BY k.ord) AS cols
                      FROM unnest(c.confkey) WITH ORDINALITY k(attnum, ord)
                      JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.attnum) pa ON true
      JOIN LATERAL (SELECT string_agg(a.attname, ',') AS cols
                      FROM unnest(c.confdelsetcols) k(attnum)
                      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) sn ON true
     WHERE c.contype = 'f' AND c.confdelsetcols IS NOT NULL
       AND cn.nspname IN ('public', 'auth')"
}

# Catalog evidence for the comparator's referential-action comparison. `prisma db pull`
# cannot always carry ON DELETE RESTRICT: for an optional composite relation it prints no
# onDelete at all (measured on alumni(tenant_id, organization_id) -> organizations(tenant_id,
# id), whose DDL is RESTRICT), and the optional-relation default is SetNull, so a
# RESTRICT-vs-SET NULL mismatch is invisible in the projection. pg_constraint.confdeltype /
# confupdtype is what actually runs, so the comparator reads every FK's action from here
# instead. One "<child>(<cols>)-><parent>(<refs>)\t<confdeltype>\t<confupdtype>" line per
# constraint (a=NoAction r=Restrict c=Cascade n=SetNull d=SetDefault); the column lists are
# keyed exactly like the comparator's FK ids. A missing line is unverified drift, never a
# guess.
fk_actions() {
  docker exec "$DB_CONTAINER" psql -U postgres -tA -F $'\t' -c "
    SELECT cn.nspname || '.' || cc.relname || '(' || ch.cols || ')->'
           || pn.nspname || '.' || pc.relname || '(' || pa.cols || ')',
           c.confdeltype, c.confupdtype
      FROM pg_constraint c
      JOIN pg_class cc ON cc.oid = c.conrelid
      JOIN pg_namespace cn ON cn.oid = cc.relnamespace
      JOIN pg_class pc ON pc.oid = c.confrelid
      JOIN pg_namespace pn ON pn.oid = pc.relnamespace
      JOIN LATERAL (SELECT string_agg(a.attname, ',' ORDER BY k.ord) AS cols
                      FROM unnest(c.conkey) WITH ORDINALITY k(attnum, ord)
                      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) ch ON true
      JOIN LATERAL (SELECT string_agg(a.attname, ',' ORDER BY k.ord) AS cols
                      FROM unnest(c.confkey) WITH ORDINALITY k(attnum, ord)
                      JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.attnum) pa ON true
     WHERE c.contype = 'f'
       AND cn.nspname IN ('public', 'auth')"
}

# Both catalog exports, in one place: they are evidence about the CURRENT database, so they
# must be re-read whenever the selftest plants constraints (a stale file would compare the
# planted schema against the pre-plant actions and hide exactly the planted drift).
catalog() {
  nulling >"$WORK/set-null-columns.tsv" \
    || { echo "check-migration-replay: could not read pg_constraint.confdelsetcols; the SET NULL fold rule needs it" >&2; return 1; }
  fk_actions >"$WORK/fk-actions.tsv" \
    || { echo "check-migration-replay: could not read pg_constraint.confdeltype/confupdtype; every FK action would be unverified" >&2; return 1; }
}

replay; RC=$?; [ "$RC" -ne 0 ] && exit "$RC"
catalog || exit 1
echo "column-list SET NULL/SET DEFAULT constraints: $(wc -l <"$WORK/set-null-columns.tsv" | tr -d ' ')"
echo "FK referential actions from pg_constraint: $(wc -l <"$WORK/fk-actions.tsv" | tr -d ' ')"
pull "$WORK/actual.prisma" || exit 1
drift "$WORK/actual.prisma" | awk '/^REVERSE / && !/[(]NEW:/ {next} /[(]allowed[)]$/ {next} {print}'
STATUS=${PIPESTATUS[0]}
if [ "$STATUS" -ne 0 ]; then echo "check-migration-replay: DRIFT (see FORWARD / REVERSE ... NEW / STALE lines above)" >&2; exit 1; fi
echo "check-migration-replay: rebuilt schema matches backend/prisma/schema.prisma"

if [ "$SELFTEST" -eq 1 ]; then
  # Plant one drift of each structural kind in the rebuilt DB; each must be caught.
  # visitor_logs -> missing_table; invigilator_assignments -> column, type, index, FK
  # (onDelete and onUpdate) and index sort order; plan_templates -> index access method
  # (Gin -> btree); country_presets -> @@ignore (primary key dropped);
  # alumni.last_class_id -> ON DELETE RESTRICT on a NULLABLE FK that schema.prisma declares
  # SetNull: the catalog action (r) must be compared with the declaration and reported as
  # fk_mismatch; calendar_events -> an FK widened to [class_section_id, tenant_id] that keeps
  # SET NULL (PostgreSQL would null the NOT NULL tenant_id on a parent delete, which the
  # declared single-column FK permits, so the scoped fold must not hide it).
  # Enum drift cannot be planted: every enum in schema.prisma is owned by supabase_auth_admin
  # (postgres may not alter it); it is covered by scripts/prisma-schema-drift-attrs.test.mjs.
  PLANT_SQL="
    DROP TABLE public.visitor_logs CASCADE;
    ALTER TABLE public.calendar_events DROP CONSTRAINT calendar_events_class_section_id_fkey;
    ALTER TABLE public.calendar_events ADD CONSTRAINT calendar_events_class_section_id_fkey
      FOREIGN KEY (class_section_id, tenant_id) REFERENCES public.classes(id, tenant_id) ON DELETE SET NULL;
    ALTER TABLE public.invigilator_assignments DROP COLUMN notes;
    ALTER TABLE public.invigilator_assignments ALTER COLUMN room TYPE varchar(10);
    DROP INDEX public.idx_invigilator_staff;
    DO \$\$ DECLARE c text; BEGIN
      SELECT conname INTO STRICT c FROM pg_constraint WHERE contype = 'f'
        AND conrelid = 'public.invigilator_assignments'::regclass AND confrelid = 'public.staff'::regclass;
      EXECUTE format('ALTER TABLE public.invigilator_assignments DROP CONSTRAINT %I', c);
      ALTER TABLE public.invigilator_assignments ADD FOREIGN KEY (staff_id) REFERENCES public.staff(id) ON DELETE RESTRICT;
      SELECT conname INTO STRICT c FROM pg_constraint WHERE contype = 'f'
        AND conrelid = 'public.invigilator_assignments'::regclass AND confrelid = 'public.tenants'::regclass;
      EXECUTE format('ALTER TABLE public.invigilator_assignments DROP CONSTRAINT %I', c);
      ALTER TABLE public.invigilator_assignments ADD FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE ON UPDATE CASCADE;
      SELECT conname INTO STRICT c FROM pg_constraint WHERE contype = 'f'
        AND conrelid = 'public.alumni'::regclass AND confrelid = 'public.classes'::regclass;
      EXECUTE format('ALTER TABLE public.alumni DROP CONSTRAINT %I', c);
      ALTER TABLE public.alumni ADD FOREIGN KEY (last_class_id) REFERENCES public.classes(id) ON DELETE RESTRICT;
    END \$\$;
    DROP INDEX public.idx_plan_templates_pricing;
    CREATE INDEX idx_plan_templates_pricing ON public.plan_templates USING btree (pricing);
    DROP INDEX public.idx_invigilator_assignments_created_at;
    CREATE INDEX idx_invigilator_assignments_created_at ON public.invigilator_assignments (created_at ASC);
    ALTER TABLE public.country_presets DROP CONSTRAINT country_presets_pkey;"
  docker exec "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -qc "$PLANT_SQL" >/dev/null \
    || { echo "selftest: could not plant drift" >&2; exit 1; }
  # The plants are database facts: re-read both catalog exports before diffing them.
  catalog || exit 1
  pull "$WORK/planted.prisma" || exit 1
  OUT=$(drift "$WORK/planted.prisma" 2>&1); RC=$?
  EXPECT=(
    '^FORWARD missing_table public\.visitor_logs$'
    '^FORWARD missing_column public\.invigilator_assignments\.notes$'
    '^FORWARD column_mismatch public\.invigilator_assignments\.room '
    '^FORWARD missing_index public\.invigilator_assignments @@index[(]\[staff_id\][)]'
    '^FORWARD fk_mismatch public\.invigilator_assignments[(]staff_id[)]'
    '^FORWARD fk_mismatch public\.invigilator_assignments[(]tenant_id[)]'
    '^FORWARD fk_mismatch public\.alumni[(]last_class_id[)]'
    '^FORWARD missing_index public\.plan_templates @@index[(]\[pricing\], type: Gin[)]'
    '^FORWARD missing_index public\.invigilator_assignments @@index[(]\[created_at[(]sort: Desc[)]\][)]'
    '^FORWARD ignore_mismatch public\.country_presets '
    '^FORWARD missing_fk public\.calendar_events[(]class_section_id[)]->public\.classes[(]id[)]$'
  )
  MISSED=0
  for pat in "${EXPECT[@]}"; do
    grep -q "$pat" <<<"$OUT" || { echo "selftest FAILED: planted drift not caught: $pat" >&2; MISSED=1; }
  done
  if [ "$RC" -ne 0 ] && [ "$MISSED" -eq 0 ]; then
    echo "selftest ok: ${#EXPECT[@]} planted drifts (table, column, type, index, FK onDelete, FK onUpdate, nullable RESTRICT-vs-SetNull FK onDelete, index sort, index access method, @@ignore, composite SET NULL FK) were caught (exit $RC)"
  else
    echo "selftest FAILED: exit $RC, missed=$MISSED. Planted-side FORWARD lines not in the allow-list:" >&2
    grep '^FORWARD' <<<"$OUT" | grep -v '(allowed)$' | cut -c1-220 >&2
    exit 1
  fi
fi
exit 0
