#!/usr/bin/env bash
# INV-VERIFY-086: deploy/selfhost/tests/backup-restore.test.mjs proves a nightly dump restores into a
# fresh database, but it needs a running self-host database container and SKIPS without one. A skip
# is not an executed test, so gate [71] runs it through this runner, which owns a disposable
# database container of the exact image the self-host stack pins (deploy/selfhost/docker-compose.yml
# `db`), hands its name to the test, and removes exactly that container afterwards. It never touches
# a running stack: the container has a unique name, publishes no port and keeps no volume.
# INV-STORAGE-050: the same registered test file also owns disposable bind/named Storage
# mounts and verifies byte recovery plus named-volume extended-attribute recovery.
#
# Usage: bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs
# Prints the test's TAP stream; exits non-zero when Docker is unavailable, the database never becomes
# ready, the test fails, or cleanup fails.
set -uo pipefail
cd "$(dirname "$0")/.."

readonly TEST_FILE="${1:-}"
if [ "$TEST_FILE" != "deploy/selfhost/tests/backup-restore.test.mjs" ]; then
  echo "FAIL: usage: $0 deploy/selfhost/tests/backup-restore.test.mjs" >&2
  exit 2
fi
if [ ! -f "$TEST_FILE" ]; then
  echo "FAIL: $TEST_FILE is missing" >&2
  exit 1
fi

# The image the self-host stack runs, read from its compose file so the proof cannot drift from it.
DB_IMAGE=$(awk '/^  db:/{db=1; next} db && /^  [a-z]/{exit} db && /^    image: /{print $2; exit}' \
  deploy/selfhost/docker-compose.yml)
if ! printf '%s' "$DB_IMAGE" | grep -Eq '^supabase/postgres:[0-9][0-9A-Za-z._-]*@sha256:[0-9a-f]{64}$'; then
  echo "FAIL: could not read the pinned db image from deploy/selfhost/docker-compose.yml (got '${DB_IMAGE}')" >&2
  exit 1
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "FAIL: Docker is required for the self-host backup/restore proof" >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "FAIL: the Docker daemon is unavailable; the self-host backup/restore proof did not run" >&2
  exit 1
fi

RUN_DIR=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-selfhost-backup.XXXXXX") || {
  echo "FAIL: could not allocate the backup/restore proof identity" >&2
  exit 1
}
RUN_TOKEN=$(printf '%s' "${RUN_DIR##*.}" | tr '[:upper:]' '[:lower:]')
if ! printf '%s' "$RUN_TOKEN" | grep -Eq '^[a-z0-9]+$'; then
  echo "FAIL: invalid backup/restore proof identity" >&2
  if ! rmdir "$RUN_DIR" 2>/dev/null; then
    echo "FAIL: could not remove backup/restore proof identity directory $RUN_DIR" >&2
  fi
  exit 1
fi
readonly CONTAINER_NAME="bp-job-selfhost-backup-pg-$RUN_TOKEN"
CONTAINER_STARTED=0

cleanup() {
  _status="$1"
  trap - EXIT
  if [ "$CONTAINER_STARTED" -eq 1 ]; then
    if ! printf '%s' "$CONTAINER_NAME" | grep -Eq '^bp-job-selfhost-backup-pg-[a-z0-9]+$'; then
      echo "FAIL: refusing cleanup for an invalid container identity" >&2
      _status=1
    elif ! docker rm --force --volumes "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: could not remove backup/restore proof container $CONTAINER_NAME" >&2
      _status=1
    elif docker inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: backup/restore proof container survived cleanup: $CONTAINER_NAME" >&2
      _status=1
    fi
  fi
  if ! rmdir "$RUN_DIR" 2>/dev/null; then
    echo "FAIL: could not remove backup/restore proof identity directory $RUN_DIR" >&2
    _status=1
  fi
  exit "$_status"
}
trap 'cleanup "$?"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

# A throwaway password for a container that publishes no port; never a real credential.
if ! docker run --detach \
    --name "$CONTAINER_NAME" \
    --label com.brightpath.verification=selfhost-backup-restore \
    --env POSTGRES_PASSWORD=brightpath-selfhost-backup-proof-only \
    "$DB_IMAGE" >/dev/null; then
  echo "FAIL: could not start the disposable $DB_IMAGE container" >&2
  exit 1
fi
CONTAINER_STARTED=1

# Ready means the dump role answers a query over the container's own socket, not only pg_isready:
# the image creates its roles during initialisation and restarts the server once.
ready=0
attempt=0
while [ "$attempt" -lt 120 ]; do
  if docker exec "$CONTAINER_NAME" psql -X -q -A -t -U supabase_admin -d postgres -c 'SELECT 1' \
      </dev/null >/dev/null 2>&1; then
    ready=$((ready + 1))
    [ "$ready" -ge 3 ] && break
  else
    ready=0
  fi
  attempt=$((attempt + 1))
  sleep 1
done
if [ "$ready" -lt 3 ]; then
  echo "FAIL: the disposable $DB_IMAGE container never answered as supabase_admin" >&2
  # Diagnostic only: this path already exits 1, whatever the log read returns.
  docker logs --tail 40 "$CONTAINER_NAME" 2>&1
  exit 1
fi

BP_BACKUP_TEST_DB_CONTAINER="$CONTAINER_NAME" BP_BACKUP_TEST_DB_ADMIN=supabase_admin \
  node --test --test-reporter=tap "$TEST_FILE"
