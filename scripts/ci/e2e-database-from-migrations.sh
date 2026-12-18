#!/usr/bin/env bash
# INV-VERIFY-224: builds the e2e-backend job's database from the canonical DDL
# (supabase/migrations, every file, in order) instead of the frozen four-file
# backend/prisma/migrations ledger, which carries 415 of schema.prisma's 1303
# models and made `prisma/seed.ts` fail on columns such as
# subjects.department_id. The hermetic bootstrap fixture supplies the minimal
# Supabase-owned roles and auth/storage primitives a plain PostgreSQL 17 cluster
# lacks; the same fixture serves scripts/run-migration-replay-postgres.mjs.
#
# Target: libpq environment (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE).
# Refuses anything but a loopback host, a dedicated database name, PostgreSQL 17
# and an empty database, so it can never touch a shared or hosted database.
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
migrations="$root/supabase/migrations"
fixture="$migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql"

die() { echo "e2e-database-from-migrations: $*" >&2; exit 1; }

[ "$#" -eq 0 ] || die "takes no arguments; the target is the libpq environment"
case "${PGHOST:-}" in
  127.0.0.1|localhost) ;;
  *) die "PGHOST must be 127.0.0.1 or localhost, got '${PGHOST:-}'" ;;
esac
[[ "${PGPORT:-}" =~ ^[1-9][0-9]{0,4}$ ]] || die "PGPORT must be a port number, got '${PGPORT:-}'"
[[ "${PGDATABASE:-}" =~ ^(brightpath_test|bp_e2e_[a-z0-9_]+)$ ]] ||
  die "PGDATABASE must be brightpath_test or bp_e2e_*, got '${PGDATABASE:-}'"
command -v psql >/dev/null 2>&1 || die "psql is not on PATH (the runner image installs postgresql-client-16)"

q() { psql -X -q -t -A -v ON_ERROR_STOP=1 -c "$1"; }

version=$(q 'SHOW server_version_num') || die "cannot reach PostgreSQL at ${PGHOST}:${PGPORT}"
[[ "$version" =~ ^17[0-9]{4}$ ]] || die "PostgreSQL 17 is required (server_version_num=$version)"

existing=$(q "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname !~ '^pg_toast'")
[ "$existing" = "0" ] || die "database ${PGDATABASE} is not empty ($existing relations); refusing to replay into it"

mapfile -t files < <(find "$migrations" -maxdepth 1 -type f -name '*.sql' -printf '%f\n' | LC_ALL=C sort)
[ "${#files[@]}" -ge 200 ] || die "migration corpus below 200 files (${#files[@]})"
for f in "${files[@]}"; do
  [[ "$f" =~ ^[0-9]{14}_[a-z0-9_]+\.sql$ ]] || die "invalid migration filename: $f"
done

psql -X -q -v ON_ERROR_STOP=1 -f "$fixture" >/dev/null || die "bootstrap fixture failed"
applied=0
for f in "${files[@]}"; do
  psql -X -q -v ON_ERROR_STOP=1 -f "$migrations/$f" >/dev/null 2>"${TMPDIR:-/tmp}/bp-e2e-migration.err" || {
    cat "${TMPDIR:-/tmp}/bp-e2e-migration.err" >&2
    die "REPLAY FAILED: $f"
  }
  applied=$((applied + 1))
done
echo "PASS: ${applied}/${#files[@]} supabase migrations applied to ${PGDATABASE} on PostgreSQL ${version}"
