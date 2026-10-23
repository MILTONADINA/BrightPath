#!/usr/bin/env bash
# BPA-LIBRARY (feature 23): the real-PostgreSQL proof as a default-gate step.
#
# INV-VERIFY-002 (a floor-bound proof must run something) and INV-VERIFY-013: the library operations spec
# (backend/src/library/library-operations.postgres.integration.spec.ts) is a
# no-op under plain `jest` because it needs a server it owns; before this runner
# nothing in the default battery executed it, so it could rot unseen. This runner
# provisions and destroys an isolated PostgreSQL 17 container on loopback (the
# same fail-closed Docker requirement as run-r124-finance-postgres-regression.sh)
# (loopback-published, trust auth, destroyed on exit) and hands its superuser URL to run-r23-library-postgres-proof.sh, which replays
# the migration ledger and runs both proofs under their test-count floors.
#
# usage: bash scripts/run-r23-library-postgres-container.sh
#        bash scripts/run-r23-library-postgres-container.sh --selftest
set -uo pipefail
cd "$(dirname "$0")/.."

readonly POSTGRES_IMAGE="postgres:17-alpine"
readonly POSTGRES_USER="postgres"
readonly NAME_PATTERN='^brightpath-r23-library-pg-[A-Za-z0-9]+$'

if [ "${1:-}" = "--selftest" ]; then
  bash scripts/run-r23-library-postgres-proof.sh --selftest || exit 1
  printf '%s' 'brightpath-r23-library-pg-AbC123' | grep -Eq "$NAME_PATTERN" \
    || { echo "FAIL: container identity pattern rejected a valid name"; exit 1; }
  printf '%s' 'brightpath-r23-library-pg-x;rm' | grep -Eq "$NAME_PATTERN" \
    && { echo "FAIL: container identity pattern admitted an unsafe name"; exit 1; }
  printf '%s' 'other-container' | grep -Eq "$NAME_PATTERN" \
    && { echo "FAIL: container identity pattern admitted a foreign container"; exit 1; }
  echo "PASS: library PostgreSQL container runner selftest (3 cases)"
  exit 0
fi
if [ "$#" -ne 0 ]; then
  echo "usage: bash scripts/run-r23-library-postgres-container.sh [--selftest]" >&2
  exit 2
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "FAIL: Docker is required for the mandatory library PostgreSQL 17 proof"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "FAIL: the Docker daemon is unavailable; the library PostgreSQL proof did not run"
  exit 1
fi

RUN_DIR=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-r23-library-pg.XXXXXX") || {
  echo "FAIL: could not allocate the library PostgreSQL proof identity"
  exit 1
}
RUN_TOKEN=${RUN_DIR##*.}
if ! printf '%s' "$RUN_TOKEN" | grep -Eq '^[A-Za-z0-9]+$'; then
  echo "FAIL: invalid library PostgreSQL proof identity"
  rmdir "$RUN_DIR" 2>/dev/null || true
  exit 1
fi
CONTAINER_NAME="brightpath-r23-library-pg-$RUN_TOKEN"
CONTAINER_STARTED=0

cleanup() {
  _cleanup_status="$1"
  trap - EXIT
  if [ "$CONTAINER_STARTED" -eq 1 ]; then
    if ! printf '%s' "$CONTAINER_NAME" | grep -Eq "$NAME_PATTERN"; then
      echo "FAIL: refusing cleanup for an invalid container identity" >&2
      _cleanup_status=1
    elif ! docker rm --force "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: could not remove library PostgreSQL container $CONTAINER_NAME" >&2
      _cleanup_status=1
    elif docker inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: library PostgreSQL container survived cleanup: $CONTAINER_NAME" >&2
      _cleanup_status=1
    fi
  fi
  if ! rmdir "$RUN_DIR" 2>/dev/null; then
    echo "FAIL: could not remove library PostgreSQL identity directory $RUN_DIR" >&2
    _cleanup_status=1
  fi
  exit "$_cleanup_status"
}
trap 'cleanup "$?"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

if ! docker run --detach --rm \
    --name "$CONTAINER_NAME" \
    --label com.brightpath.verification=r23-library-proof \
    --publish 127.0.0.1::5432 \
    --env "POSTGRES_USER=$POSTGRES_USER" \
    --env "POSTGRES_HOST_AUTH_METHOD=trust" \
    --health-cmd "pg_isready -U $POSTGRES_USER" \
    --health-interval 1s \
    --health-timeout 2s \
    --health-retries 45 \
    "$POSTGRES_IMAGE" >/dev/null; then
  echo "FAIL: could not start isolated $POSTGRES_IMAGE"
  exit 1
fi
CONTAINER_STARTED=1

HOST_PORT=$(docker port "$CONTAINER_NAME" 5432/tcp 2>/dev/null \
  | awk -F: '$1 == "127.0.0.1" && $NF ~ /^[0-9]+$/ { print $NF; exit }')
if [ -z "$HOST_PORT" ] || [ "$HOST_PORT" -lt 1 ] || [ "$HOST_PORT" -gt 65535 ]; then
  echo "FAIL: isolated library PostgreSQL port was not published on loopback"
  exit 1
fi

health=""
attempt=0
while [ "$attempt" -lt 45 ]; do
  health=$(docker inspect --format '{{.State.Health.Status}}' "$CONTAINER_NAME" 2>/dev/null || true)
  [ "$health" = "healthy" ] && break
  [ "$health" = "unhealthy" ] && break
  attempt=$((attempt + 1))
  sleep 1
done
if [ "$health" != "healthy" ]; then
  echo "FAIL: isolated library PostgreSQL 17 did not become healthy (status ${health:-missing})"
  docker logs "$CONTAINER_NAME" 2>&1 || true
  exit 1
fi

bash scripts/run-r23-library-postgres-proof.sh \
  "postgresql://$POSTGRES_USER@127.0.0.1:$HOST_PORT/postgres"
exit $?
