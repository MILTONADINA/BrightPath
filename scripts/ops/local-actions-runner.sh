#!/usr/bin/env bash
# Manage the local self-hosted GitHub Actions runners (labels: self-hosted, Linux,
# ARM64, bp-local) that serve BrightPath CI while GitHub-hosted minutes are
# exhausted. See docs/ops/LOCAL_ACTIONS_RUNNER.md.
#
#   local-actions-runner.sh start       start (or create) runner 1
#   local-actions-runner.sh stop        stop every bp-runner-* container
#   local-actions-runner.sh status      containers plus GitHub-side runner state
#   local-actions-runner.sh add <n>     create and register runner bp-local-<n>
#   local-actions-runner.sh remove <n>  stop, deregister and delete runner <n>
#
# Needs: docker (running) and an authenticated `gh` with admin on the repo.
# The registration token is minted inline, passed to docker through the
# environment (never argv), and never printed or written to a file.
set -euo pipefail

REPO="MILTONADINA/BrightPath"
IMAGE="myoung34/github-runner@sha256:1b947d2475cc6f4c3edf0e91dd879b091857e41a311be917016243479bb34101" # 2.337.0-ubuntu-noble
WORKDIR="/private/tmp/bp-runner/work"

usage() { sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-2}"; }

valid_n() { [[ "${1:-}" =~ ^[1-9][0-9]*$ ]] || { echo "runner number must be a positive integer" >&2; exit 2; }; }
container() { echo "bp-runner-$1"; }
# Runner 1 keeps the volume name it was first created with.
volume() { if [ "$1" = 1 ]; then echo "bp-runner-config"; else echo "bp-runner-config-$1"; fi; }
exists() { docker container inspect "$(container "$1")" >/dev/null 2>&1; }

create() {
  local n="$1"
  mkdir -p "$WORKDIR"
  # Token lives only in this command's environment.
  RUNNER_TOKEN="$(gh api -X POST "repos/${REPO}/actions/runners/registration-token" --jq .token)" \
  docker run -d \
    --name "$(container "$n")" \
    --restart unless-stopped \
    --network host \
    --cpus 6 \
    --memory 6g \
    -e RUNNER_TOKEN \
    -e REPO_URL="https://github.com/${REPO}" \
    -e RUNNER_SCOPE=repo \
    -e RUNNER_NAME="bp-local-${n}" \
    -e LABELS=bp-local \
    -e RUNNER_WORKDIR="$WORKDIR" \
    -e CONFIGURED_ACTIONS_RUNNER_FILES_DIR=/runner/data \
    -e DISABLE_AUTOMATIC_DEREGISTRATION=true \
    -v /var/run/docker.sock:/var/run/docker.sock \
    -v "${WORKDIR}:${WORKDIR}" \
    -v "$(volume "$n"):/runner/data" \
    "$IMAGE" >/dev/null
  echo "created $(container "$n") (runner bp-local-${n})"
}

start_one() {
  local n="$1"
  if exists "$n"; then docker start "$(container "$n")" >/dev/null && echo "started $(container "$n")"
  else create "$n"; fi
}

runner_id() {
  gh api "repos/${REPO}/actions/runners" --paginate \
    --jq ".runners[] | select(.name == \"bp-local-$1\") | .id"
}

cmd="${1:-}"
case "$cmd" in
  start) start_one 1 ;;
  stop)
    names="$(docker ps --filter 'name=^bp-runner-' --format '{{.Names}}')"
    if [ -n "$names" ]; then
      # shellcheck disable=SC2086 # one name per line, intentionally word-split
      docker stop $names
    else
      echo "no bp-runner-* container is running"
    fi ;;
  status)
    docker ps -a --filter 'name=^bp-runner-' --format 'table {{.Names}}\t{{.Status}}\t{{.Image}}'
    echo
    gh api "repos/${REPO}/actions/runners" --paginate \
      --jq '.runners[] | "\(.name)\t\(.status)\tbusy=\(.busy)\t\([.labels[].name] | join(","))"' ;;
  add)
    valid_n "${2:-}"
    if exists "$2"; then echo "$(container "$2") already exists; use start" >&2; exit 1; fi
    create "$2" ;;
  remove)
    valid_n "${2:-}"
    id="$(runner_id "$2")"
    if exists "$2"; then docker rm -f "$(container "$2")" >/dev/null; fi
    docker volume rm "$(volume "$2")" >/dev/null 2>&1 || true
    if [ -n "$id" ]; then gh api -X DELETE "repos/${REPO}/actions/runners/${id}"; fi
    echo "removed runner bp-local-$2" ;;
  -h|--help|help) usage 0 ;;
  *) usage ;;
esac
