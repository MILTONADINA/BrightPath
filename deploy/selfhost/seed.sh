#!/usr/bin/env bash
# Seeds the self-hosted database with synthetic data (seed/synthetic-seed.sql): one school, one academic year,
# three classes, 60 learners, guardian records (no logins), one published fee version, and one staff account
# per V1 role (platform operator, school administrator, teacher, finance preparer, finance approver).
#
# Usage: ./seed.sh
# Needs the core stack up (db and auth) and migrate.sh applied. Idempotent: a rerun updates the same rows.
# Passwords are generated at seed time. They go only to seed-credentials.local.env (mode 600, git-ignored).
# They are never printed, and never on a command line: psql reads them from stdin.
# Environment: BP_DB_CONTAINER (see lib-db.sh); BP_SEED_CREDENTIALS (credentials path, default
# seed-credentials.local.env beside this script; temp files go beside it, so tests can use their own directory).
set -euo pipefail

SELFHOST_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

SEED_SQL="$SELFHOST_DIR/seed/synthetic-seed.sql"
CREDS="${BP_SEED_CREDENTIALS:-$SELFHOST_DIR/seed-credentials.local.env}"
CREDS_DIR="$(dirname "$CREDS")"
mkdir -p "$CREDS_DIR"

[ -f "$SEED_SQL" ] || { log "missing $SEED_SQL"; exit 1; }

ready="$(db_scalar "SELECT to_regclass('auth.users') IS NOT NULL AND to_regclass('public.user_roles') IS NOT NULL AND to_regclass('public.fee_policy_versions') IS NOT NULL")"
if [ "$ready" != "t" ]; then
  log "refusing: auth.users or the V1 tables are missing. Start auth and run migrate.sh first (see README)."
  exit 1
fi

# 32 hex characters per account. Hex keeps the values free of quoting problems in the psql variable line.
gen_pw() { openssl rand -hex 16; }
pw_operator="$(gen_pw)"
pw_admin="$(gen_pw)"
pw_teacher="$(gen_pw)"
pw_preparer="$(gen_pw)"
pw_approver="$(gen_pw)"

# Psql variables first, then the SQL file, all on stdin. The passwords never reach argv or the log.
errfile="$(mktemp "$CREDS_DIR/.seed-errors.XXXXXX")"
tmp="$(mktemp "$CREDS_DIR/.seed-credentials.XXXXXX")"
trap 'rm -f "$errfile" "$tmp"' EXIT
chmod 600 "$tmp"

if ! {
  printf "\\set seed_pw_operator '%s'\n" "$pw_operator"
  printf "\\set seed_pw_admin '%s'\n" "$pw_admin"
  printf "\\set seed_pw_teacher '%s'\n" "$pw_teacher"
  printf "\\set seed_pw_preparer '%s'\n" "$pw_preparer"
  printf "\\set seed_pw_approver '%s'\n" "$pw_approver"
  cat "$SEED_SQL"
} | db_exec psql -X -q -v ON_ERROR_STOP=1 -U "$BP_DB_ADMIN" -d postgres >/dev/null 2>"$errfile"; then
  # Print only the ERROR message lines. Psql's LINE context echoes the statement, and that includes the passwords.
  grep 'ERROR:' "$errfile" | sed 's/LINE [0-9]*:.*//' >&2 || true
  log "seed failed; the transaction was rolled back and no credentials were written"
  exit 1
fi

{
  printf '%s\n' "# Synthetic test accounts for the local self-hosted stack. Written by seed.sh; never commit or share."
  printf '%s\n' "# Rerunning seed.sh replaces these passwords. Sign in through the backend with them."
  printf 'SYNTH_OPERATOR_EMAIL=%s\nSYNTH_OPERATOR_PASSWORD=%s\n' "synthetic.operator@example.org" "$pw_operator"
  printf 'SYNTH_ADMIN_EMAIL=%s\nSYNTH_ADMIN_PASSWORD=%s\n' "synthetic.admin@example.org" "$pw_admin"
  printf 'SYNTH_TEACHER_EMAIL=%s\nSYNTH_TEACHER_PASSWORD=%s\n' "synthetic.teacher@example.org" "$pw_teacher"
  printf 'SYNTH_PREPARER_EMAIL=%s\nSYNTH_PREPARER_PASSWORD=%s\n' "synthetic.preparer@example.org" "$pw_preparer"
  printf 'SYNTH_APPROVER_EMAIL=%s\nSYNTH_APPROVER_PASSWORD=%s\n' "synthetic.approver@example.org" "$pw_approver"
} > "$tmp"
mv -f "$tmp" "$CREDS"

log "seeded synthetic school (credentials written to $CREDS, mode 600; values not printed)"
