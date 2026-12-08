#!/usr/bin/env bash

set -uo pipefail
cd "$(dirname "$0")/.."

# ADR-007 work package 4 (plan item 4: "an isolated database-backed race
# battery before closure; mocks alone are not acceptance evidence").
# INV-CONC-001: in-memory fakes cannot prove that concurrent serializable
# transactions on independent connections leave exactly one durable effect.
# This runner owns an isolated PostgreSQL 17 container and a dedicated
# database, so the battery never degrades to an environment-variable skip.
# INV-VERIFY-001/002/008/014: the runner selftests its Jest floor, requires a
# live Docker daemon, pins the real-PostgreSQL suite and fails on any skipped,
# missing, or non-passing test (the spec registers its behavioural cases only
# when the owned database URL is supplied).
# INV-VERIFY-097: the spec never resolves supabase/ from its own directory when
# a runner owns the checkout; the absolute migrations path is handed in.
# Modelled on scripts/run-r124-finance-postgres-regression.sh.
readonly MIGRATIONS_DIR_ABS="$PWD/supabase/migrations"
readonly POSTGRES_IMAGE="postgres:17-alpine"
readonly POSTGRES_USER="brightpath_ra_race"
readonly POSTGRES_PASSWORD="brightpath-ra-race-proof-only"
readonly POSTGRES_DATABASE="brightpath_ra_race_admin"
# Must match the spec's ownedDatabaseUrl() pattern
# ^brightpath_release_authority_race_[a-z0-9_]+$ (loopback only).
readonly RACE_POSTGRES_DATABASE="brightpath_release_authority_race_proof"
readonly RACE_JEST_TEST_FILE="src/release-authority/adr007-control-plane-race.integration.spec.ts"
# 3 single cases + 5 revocation-vs-activation rounds + 3 single cases.
readonly RACE_JEST_TEST_FLOOR=11

require_jest_floor() {
  _jest_label="$1"
  _jest_status="$2"
  _jest_floor="$3"
  _jest_tests="$4"
  _jest_passes="$5"
  _jest_tests=${_jest_tests:-0}
  _jest_passes=${_jest_passes:-0}
  if [ "$_jest_status" -ne 0 ] \
      || [ "$_jest_tests" -lt "$_jest_floor" ] \
      || [ "$_jest_passes" -ne "$_jest_tests" ]; then
    echo "FAIL: $_jest_label (exit $_jest_status, $_jest_passes/$_jest_tests passed, floor $_jest_floor)"
    return 1
  fi
  return 0
}

selftest() {
  require_jest_floor selftest 0 2 2 2 >/dev/null || {
    echo "FAIL: the Jest floor rejected a complete passing suite"
    return 1
  }
  if require_jest_floor selftest 0 3 2 2 >/dev/null; then
    echo "FAIL: the Jest floor admitted a shrunken suite"
    return 1
  fi
  if require_jest_floor selftest 0 2 2 1 >/dev/null; then
    echo "FAIL: the Jest floor admitted a non-passing test"
    return 1
  fi
  if require_jest_floor selftest 9 2 2 2 >/dev/null; then
    echo "FAIL: the Jest floor ignored the runner exit status"
    return 1
  fi
  if require_jest_floor selftest 0 2 0 0 >/dev/null; then
    echo "FAIL: the Jest floor admitted missing summary evidence"
    return 1
  fi
  require_jest_floor selftest 0 "$RACE_JEST_TEST_FLOOR" \
      "$RACE_JEST_TEST_FLOOR" "$RACE_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the release-authority race Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$RACE_JEST_TEST_FLOOR" "1" "1" >/dev/null; then
    echo "FAIL: the release-authority race Jest floor admitted the harness-only (skipped) suite"
    return 1
  fi
  if require_jest_floor selftest 0 "$RACE_JEST_TEST_FLOOR" \
      "$((RACE_JEST_TEST_FLOOR - 1))" "$((RACE_JEST_TEST_FLOOR - 1))" >/dev/null; then
    echo "FAIL: the release-authority race Jest floor admitted a shrunken suite"
    return 1
  fi
  echo "PASS: release-authority PostgreSQL race runner selftest (8 mutation cases)"
}

if [ "${1:-}" = "--selftest" ]; then
  if [ "$#" -ne 1 ]; then
    echo "Usage: bash scripts/run-adr007-release-authority-postgres-race.sh [--selftest]" >&2
    exit 2
  fi
  selftest
  exit $?
fi
if [ "$#" -ne 0 ]; then
  echo "Usage: bash scripts/run-adr007-release-authority-postgres-race.sh [--selftest]" >&2
  exit 2
fi

selftest >/dev/null || { selftest; exit 1; }

for _required_file in \
    "backend/$RACE_JEST_TEST_FILE" \
    "$MIGRATIONS_DIR_ABS/20261118140000_release_authority_control_plane.sql" \
    "$MIGRATIONS_DIR_ABS/20261122200000_adr007_control_plane_completion.sql"; do
  if [ ! -f "$_required_file" ]; then
    echo "FAIL: required release-authority PostgreSQL input is missing: $_required_file"
    exit 1
  fi
done
if ! command -v docker >/dev/null 2>&1; then
  echo "FAIL: Docker is required for the mandatory PostgreSQL 17 proof"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "FAIL: the Docker daemon is unavailable; PostgreSQL 17 proof did not run"
  exit 1
fi

RUN_DIR=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-ra-race-pg.XXXXXX") || {
  echo "FAIL: could not allocate the PostgreSQL proof identity"
  exit 1
}
RUN_TOKEN=${RUN_DIR##*.}
if ! printf '%s' "$RUN_TOKEN" | grep -Eq '^[A-Za-z0-9]+$'; then
  echo "FAIL: invalid PostgreSQL proof identity"
  rmdir "$RUN_DIR" 2>/dev/null || true
  exit 1
fi
CONTAINER_NAME="brightpath-ra-race-pg-$RUN_TOKEN"
CONTAINER_STARTED=0

cleanup() {
  _cleanup_status="$1"
  trap - EXIT
  if [ "$CONTAINER_STARTED" -eq 1 ]; then
    if ! printf '%s' "$CONTAINER_NAME" \
        | grep -Eq '^brightpath-ra-race-pg-[A-Za-z0-9]+$'; then
      echo "FAIL: refusing cleanup for an invalid container identity" >&2
      _cleanup_status=1
    elif ! docker rm --force "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: could not remove PostgreSQL proof container $CONTAINER_NAME" >&2
      _cleanup_status=1
    elif docker inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: PostgreSQL proof container survived cleanup: $CONTAINER_NAME" >&2
      _cleanup_status=1
    fi
  fi
  if ! rmdir "$RUN_DIR" 2>/dev/null; then
    echo "FAIL: could not remove PostgreSQL proof identity directory $RUN_DIR" >&2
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
    --label com.brightpath.verification=adr007-release-authority-race \
    --publish 127.0.0.1::5432 \
    --env "POSTGRES_USER=$POSTGRES_USER" \
    --env "POSTGRES_PASSWORD=$POSTGRES_PASSWORD" \
    --env "POSTGRES_DB=$POSTGRES_DATABASE" \
    --health-cmd "pg_isready -h 127.0.0.1 -U $POSTGRES_USER -d $POSTGRES_DATABASE" \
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
  echo "FAIL: isolated PostgreSQL port was not published on loopback"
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
  echo "FAIL: isolated PostgreSQL 17 did not become healthy (status ${health:-missing})"
  docker logs "$CONTAINER_NAME" 2>&1 || true
  exit 1
fi

# A dedicated, empty database: the spec bootstraps it with the two real
# release-authority migrations and refuses a non-empty database.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$RACE_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned release-authority race proof database"
  exit 1
fi
RACE_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$RACE_POSTGRES_DATABASE"
RACE_JEST_OUT=$(cd backend && \
  BP_RELEASE_AUTHORITY_POSTGRES_URL="$RACE_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$RACE_JEST_TEST_FILE" \
    --colors=false 2>&1)
RACE_JEST_STATUS=$?
RACE_JEST_PASSES=$(printf '%s\n' "$RACE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
RACE_JEST_TESTS=$(printf '%s\n' "$RACE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "ADR-007 release-authority PostgreSQL race battery" \
    "$RACE_JEST_STATUS" \
    "$RACE_JEST_TEST_FLOOR" \
    "$RACE_JEST_TESTS" \
    "$RACE_JEST_PASSES"; then
  printf '%s\n' "$RACE_JEST_OUT"
  exit 1
fi
echo "PASS: ADR-007 release-authority PostgreSQL race battery ($RACE_JEST_PASSES/$RACE_JEST_TESTS tests, floor $RACE_JEST_TEST_FLOOR)"
