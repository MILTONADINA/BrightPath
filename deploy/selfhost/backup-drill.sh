#!/usr/bin/env bash
# Backup -> fresh restore drill on throwaway Postgres containers, with synthetic data only.
#
#   1. Starts a source container and seeds synthetic rows with known counts (the seed plan below).
#   2. Runs backup/pg-dump-hourly.sh against it. The archive is encrypted with a throwaway key made here.
#   3. Starts a second container, a fresh database server with an empty data directory, and restores the
#      archive into it with backup/restore.sh --force.
#   4. Compares per-table row counts, seeded vs restored. Prints the table and exits non-zero on any mismatch.
#
# Usage: ./backup-drill.sh
# Environment: BP_DRILL_IMAGE (default supabase/postgres:17.6.1.136, the image pinned in docker-compose.yml),
#   BP_DB_ADMIN (default supabase_admin; tests use postgres with the plain postgres image),
#   BP_DRILL_RUN_ID (default UTC time and PID): the run's own id; its containers are named
#   bp-backup-drill-<id>-src and -dst, so a run only ever sees and removes its own.
# No real backup key, remote, .env file or secret is read. Object storage is not part of the drill
# (BP_STORAGE_BACKEND=s3 for the archive). Containers run with --network none and publish no ports; each
# one is removed by ID on exit, pass, fail, timeout or signal (TERM, INT, HUP). Nothing here touches the running stack.
set -euo pipefail

SELFHOST_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

IMAGE="${BP_DRILL_IMAGE:-supabase/postgres:17.6.1.136}"
# Seed plan: table and exact row count. Synthetic data only.
SEED_PLAN="drill_schools 3
drill_students 25
drill_grades 120
drill_empty 0"

SEED_SQL="CREATE TABLE public.drill_schools (id bigserial PRIMARY KEY, name text NOT NULL);
INSERT INTO public.drill_schools (name) SELECT 'synthetic school ' || g FROM generate_series(1, 3) g;
CREATE TABLE public.drill_students (id bigserial PRIMARY KEY, school_id bigint NOT NULL REFERENCES public.drill_schools (id), full_name text NOT NULL);
INSERT INTO public.drill_students (school_id, full_name) SELECT (g % 3) + 1, 'synthetic learner ' || g FROM generate_series(1, 25) g;
CREATE TABLE public.drill_grades (id bigserial PRIMARY KEY, student_id bigint NOT NULL REFERENCES public.drill_students (id), score int NOT NULL);
INSERT INTO public.drill_grades (student_id, score) SELECT (g % 25) + 1, g % 100 FROM generate_series(1, 120) g;
CREATE TABLE public.drill_empty (id bigserial PRIMARY KEY, note text);"

RUN_ID="${BP_DRILL_RUN_ID:-$(date -u +%Y%m%d%H%M%S)-$$}"
case "$RUN_ID" in
  '' | *[!A-Za-z0-9._-]*) log "BP_DRILL_RUN_ID must be letters, digits, dot, underscore or dash"; exit 1 ;;
esac

work="$(mktemp -d "${TMPDIR:-/tmp}/bp-backup-drill.XXXXXX")"
CIDS=""
cleanup() {
  local rc=$? cid
  # A failed removal is reported and fails the run, but never replaces the drill's own status.
  for cid in $CIDS; do
    if ! docker rm -f "$cid" >/dev/null 2>&1; then
      log "drill container $cid was not removed; remove it with: docker rm -f $cid"
      if [ "$rc" -eq 0 ]; then rc=1; fi
    fi
  done
  # A container created but not yet recorded (a signal between docker run and the CIDS update) is
  # found by this run's own name prefix, never by the shared prefix.
  if ! own_cids=$(docker ps -aq --filter "name=bp-backup-drill-$RUN_ID-" 2>/dev/null); then
    log "could not list this run's drill containers; check with: docker ps -a --filter name=bp-backup-drill-$RUN_ID-"
    if [ "$rc" -eq 0 ]; then rc=1; fi
    own_cids=""
  fi
  for cid in $own_cids; do
    if ! docker rm -f "$cid" >/dev/null 2>&1; then
      log "drill container $cid was not removed; remove it with: docker rm -f $cid"
      if [ "$rc" -eq 0 ]; then rc=1; fi
    fi
  done
  find "$work" -depth -delete 2>/dev/null || true
  exit "$rc"
}
trap cleanup EXIT
# A signal ends the run with the conventional status; the EXIT trap then removes the containers.
trap 'exit 143' TERM
trap 'exit 130' INT
trap 'exit 129' HUP

[ -n "$IMAGE" ] || { log "BP_DRILL_IMAGE is empty"; exit 1; }
command -v docker >/dev/null 2>&1 || { log "docker not found"; exit 1; }
docker info >/dev/null 2>&1 || { log "docker daemon is not reachable"; exit 1; }

# Starts a throwaway container named $1 and sets START_CID. The password goes into a mode-600 env file
# and is never printed. Ready means two consecutive successful queries, so the first-boot temporary server
# does not count.
start_db() {
  local name="$1" envf="$work/$1.env" ready=0
  printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 16)" > "$envf"
  chmod 600 "$envf"
  START_CID="$(docker run -d --name "$name" --network none --env-file "$envf" "$IMAGE")"
  CIDS="$CIDS $START_CID"
  BP_DB_CONTAINER="$name"
  export BP_DB_CONTAINER
  for _ in $(seq 1 90); do
    if db_exec psql -X -A -t -U "$BP_DB_ADMIN" -d postgres -c 'SELECT 1' >/dev/null 2>&1; then
      ready=$((ready + 1))
      [ "$ready" -ge 2 ] && return 0
    else
      ready=0
    fi
    sleep 2
  done
  log "database $name did not become ready"
  return 1
}

# Row counts of the drill tables in the current BP_DB_CONTAINER, one "table<TAB>count" line each.
# The marker comment lets a test target this query only.
restored_counts() {
  local sql="/* bp-drill-count */" table first=1
  while read -r table _; do
    [ "$first" -eq 1 ] || sql="$sql UNION ALL"
    first=0
    sql="$sql SELECT '$table', count(*) FROM public.$table"
  done <<< "$SEED_PLAN"
  db_exec psql -X -A -t -F $'\t' -U "$BP_DB_ADMIN" -d postgres -v ON_ERROR_STOP=1 -c "$sql;"
}

started="$(date +%s)"
src="bp-backup-drill-$RUN_ID-src"
dst="bp-backup-drill-$RUN_ID-dst"

log "starting source container from $IMAGE"
start_db "$src" || exit 1

log "seeding synthetic rows"
printf '%s\n' "$SEED_SQL" | db_exec psql -X -q -v ON_ERROR_STOP=1 -U "$BP_DB_ADMIN" -d postgres >/dev/null

# Throwaway key: created here, mode 600, deleted with the work directory.
openssl rand -hex 32 > "$work/backup.key"
chmod 600 "$work/backup.key"

log "backing up the source"
BP_BACKUP_DIR="$work/backups" BP_BACKUP_KEY_FILE="$work/backup.key" BP_STORAGE_BACKEND=s3 \
  BP_REMOTES="" BP_ALLOW_LOCAL_ONLY=1 BP_DB_CONTAINER="$src" BP_DB_ADMIN="$BP_DB_ADMIN" \
  "$SELFHOST_DIR/backup/pg-dump-hourly.sh" || { log "backup drill FAIL: backup did not complete"; exit 1; }
archive="$(find "$work/backups" -maxdepth 1 -name 'brightpath-*.tar.enc' | LC_ALL=C sort | tail -n 1)"
[ -n "$archive" ] && [ -f "$archive" ] || { log "backup drill FAIL: no archive was published"; exit 1; }

log "starting a fresh container for the restore"
start_db "$dst" || { log "backup drill FAIL: restore target did not start"; exit 1; }

log "restoring $(basename "$archive") into the fresh container"
BP_BACKUP_KEY_FILE="$work/backup.key" BP_STORAGE_DIR="$work/storage-unused" BP_DB_CONTAINER="$dst" \
  BP_DB_ADMIN="$BP_DB_ADMIN" "$SELFHOST_DIR/backup/restore.sh" "$archive" --force \
  || { log "backup drill FAIL: restore did not complete"; exit 1; }

log "comparing row counts (seeded vs restored)"
restored_file="$work/restored.tsv"
restored_counts > "$restored_file"

printf '%-18s %8s %9s  %s\n' table seeded restored result
mismatches=0
total_rows=0
tables=0
while read -r table seeded; do
  restored="$(awk -F'\t' -v t="$table" '$1 == t { print $2 }' "$restored_file")"
  if [ "$restored" = "$seeded" ]; then result=ok; else result=MISMATCH; mismatches=$((mismatches + 1)); fi
  printf '%-18s %8s %9s  %s\n' "$table" "$seeded" "${restored:-missing}" "$result"
  tables=$((tables + 1))
  total_rows=$((total_rows + seeded))
done <<< "$SEED_PLAN"

if [ "$mismatches" -ne 0 ]; then
  log "backup drill FAIL: row count mismatch in $mismatches of $tables table(s)"
  exit 1
fi
elapsed=$(( $(date +%s) - started ))
log "backup drill PASS: $tables tables, $total_rows rows restored into a fresh container and counted equal to the seed (${elapsed}s, containers removed on exit)"
