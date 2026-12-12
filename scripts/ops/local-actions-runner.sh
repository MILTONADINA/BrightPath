#!/usr/bin/env bash
# Manage the local, EPHEMERAL self-hosted GitHub Actions runners (labels:
# self-hosted, Linux, ARM64, bp-local) that serve non-privileged BrightPath CI.
# See docs/ops/LOCAL_ACTIONS_RUNNER.md.
#
#   local-actions-runner.sh start [n]   build the image if needed, start n slots (default 1)
#   local-actions-runner.sh stop        stop supervisors and runner containers, deregister
#   local-actions-runner.sh status      supervisors, containers, GitHub-side runner state
#
# Each slot is a host-side supervisor loop. Per iteration it mints a registration
# token, runs ONE job in a fresh container (docker run --rm, EPHEMERAL=1), removes
# the per-job workdir (on the VM's own disk), and loops. Errors back off
# exponentially (5s .. 300s).
#
# Env overrides: BP_RUNNER_MEMORY (default 10g), BP_RUNNER_CPUS (default 6),
# BP_RUNNER_STATE (pid/log dir, default ~/.local/state/bp-runner),
# BP_RUNNER_BASE (job workdir root INSIDE the VM, default /var/lib/bp-runner),
# BP_RUNNER_VM (colima profile, default bp-ci), BP_RUNNER_VM_CPUS (8),
# BP_RUNNER_VM_MEMORY (GiB, 24), BP_RUNNER_MIN_FREE_GB (positive integer, default
# 25: a slot holds, without minting a token, while the VM disk holding BASE has
# less free space; it first reclaims space, see "Disk guard" in the runbook).
# Needs: colima, the docker CLI and an authenticated `gh` with admin on the repo.
# The registration token is minted inline, passed to docker through the
# environment (never argv), and never printed or written to a file by this script.
# The docker daemon does keep the container environment, so a job holding
# docker.sock can read it with `docker inspect` (see the runbook).
set -euo pipefail

REPO="MILTONADINA/BrightPath"
# Job workdirs live on the VM's OWN disk, never on a host share: symlink creation
# on the virtiofs share is refused (actions/setup-node could not untar node).
# The spec overrides BP_RUNNER_BASE to a host temp dir.
BASE="${BP_RUNNER_BASE:-/var/lib/bp-runner}"
# Supervisor pid files and logs live on the HOST, outside the VM entirely, so a job
# holding docker.sock could never rewrite a pid file.
STATE="${BP_RUNNER_STATE:-${HOME}/.local/state/bp-runner}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTEXT="${HERE}/runner"
MEMORY="${BP_RUNNER_MEMORY:-10g}"
CPUS="${BP_RUNNER_CPUS:-6}"
MIN_FREE_GB="${BP_RUNNER_MIN_FREE_GB:-25}"
BACKOFF_MIN=5
BACKOFF_MAX=300

# Jobs run inside a DEDICATED colima VM, never Docker Desktop. Runner containers
# get that VM's docker.sock (needed for services: and docker steps), so a job can
# reach the VM's root, but the VM has NO host share at all: no /Users, no
# ~/.config/gh, no .env files. Docker Desktop shares /Users by default, which is
# why it is not used.
VM_PROFILE="${BP_RUNNER_VM:-bp-ci}"
VM_CPUS="${BP_RUNNER_VM_CPUS:-8}"
VM_MEMORY="${BP_RUNNER_VM_MEMORY:-24}"
export DOCKER_HOST="unix://${HOME}/.colima/${VM_PROFILE}/docker.sock"

ensure_vm() {
  mkdir -p "$STATE"
  if ! colima status --profile "$VM_PROFILE" >/dev/null 2>&1; then
    # `--mount none` disables colima's default home-directory share.
    colima start --profile "$VM_PROFILE" --vm-type vz --cpu "$VM_CPUS" \
      --memory "$VM_MEMORY" --disk 120 --mount none --activate=false
  fi
  # Refuse to run jobs if the VM has ANY host share (an empty /Users directory can
  # exist: docker creates missing bind sources; only mounts matter).
  # Read the whole mount table (cat cannot "fail" on no match the way grep does)
  # and filter on the host; an unreadable table refuses rather than passing.
  local mounts shares
  if ! mounts="$(cd / && colima ssh --profile "$VM_PROFILE" -- cat /proc/mounts)" \
      || [ -z "$mounts" ]; then
    echo "refusing: cannot read the ${VM_PROFILE} VM mount table" >&2
    exit 3
  fi
  shares="$(printf '%s\n' "$mounts" | awk '$3 ~ /^(virtiofs|9p|fuse\.sshfs)$/ {print $2}' | sort -u)"
  if [ -n "$shares" ]; then
    echo "refusing: ${VM_PROFILE} VM has host shares [${shares//$'\n'/ }], expected none" >&2
    echo "recreate it without shares: run '$0 stop', then remove the ${VM_PROFILE}" \
      "VM with colima (stop, then delete, --profile ${VM_PROFILE}) and run start again" \
      "(start creates the VM with --mount none)" >&2
    exit 3
  fi
}

# Run a short sh script on the VM's own disk via a throwaway container against the
# VM daemon (no host share, no sudo): vm_sh <script> [args...]; args are $1.. in it.
vm_sh() {
  local script="$1"; shift
  docker run --rm --network none --entrypoint sh -v "${BASE}:${BASE}" \
    "$(image_tag)" -c "$script" vm_sh "$@"
}
vm_mkdir() { vm_sh "mkdir -p \"\$1\"" "$1"; }
# Floor: refuse to "clean" a directory the VM cannot see (find over a missing
# path would otherwise look like success-by-emptiness); MIN_VM_RMDIR_ENTRIES
# is the smallest walked set (the directory itself) we accept.
MIN_VM_RMDIR_ENTRIES=1
vm_rmdir() {
  vm_sh "n=\$(find \"\$1\" 2>/dev/null | wc -l | tr -d ' '); if [ \"\$n\" -lt \"\$2\" ]; then echo \"vm_rmdir: walked \$n entries under \$1; floor is \$2\" >&2; exit 1; fi; find \"\$1\" -delete" "$1" "$MIN_VM_RMDIR_ENTRIES"
}

# Prints the leading comment block (stops at the first non-comment line).
usage() { sed -n '2,/^[^#]/{/^#/p;}' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-2}"; }

# Image tag = git short sha (blob hash) of the Dockerfile, so edits rebuild.
image_tag() {
  local sha
  sha="$(git hash-object "${CONTEXT}/Dockerfile")"
  echo "bp-actions-runner:${sha:0:10}"
}

ensure_image() {
  local tag
  tag="$(image_tag)"
  if ! docker image inspect "$tag" >/dev/null 2>&1; then
    echo "building ${tag}"
    docker build -t "$tag" "$CONTEXT"
  fi
}

container() { echo "bp-runner-$1"; }
pidfile() { echo "${STATE}/supervisor-$1.pid"; }

supervisor_pid() {
  local f pid
  f="$(pidfile "$1")"
  [ -f "$f" ] || return 1
  pid="$(cat "$f")"
  # Digits only (a "-1" would make kill -0/-TERM hit every process we own), and
  # the process must really be this script's supervisor, not a recycled pid.
  [[ "$pid" =~ ^[1-9][0-9]*$ ]] || return 1
  kill -0 "$pid" 2>/dev/null || return 1
  case "$(ps -p "$pid" -o command= 2>/dev/null)" in
    *local-actions-runner.sh*" supervise "*) ;;
    *) return 1 ;;
  esac
  echo "$pid"
}

next_backoff() { echo $(($1 * 2 > BACKOFF_MAX ? BACKOFF_MAX : $1 * 2)); }

# Free space (KiB) on the VM filesystem holding BASE, measured on the VM's own disk.
# Fails (non-zero, nothing printed) when df cannot run or its output is not a
# single integer Available column, so callers fail closed.
disk_free_kb() {
  local out kb
  # shellcheck disable=SC2016 # $1 is expanded by the VM-side sh, not here
  out="$(vm_sh 'df -Pk "$1"' "$BASE" 2>/dev/null)" || return 1
  kb="$(printf '%s\n' "$out" | awk 'NR==2 {print $4}')"
  [[ "$kb" =~ ^[0-9]+$ ]] || return 1
  echo "$kb"
}

# Epoch seconds for a docker RFC3339 timestamp (GNU date, then BSD date). Fails
# (non-zero) on anything it cannot parse, so callers keep the container.
ts_epoch() {
  local ts="${1%%.*}"
  ts="${ts%Z}"
  date -u -d "${ts}Z" +%s 2>/dev/null || date -j -u -f '%Y-%m-%dT%H:%M:%S' "$ts" +%s 2>/dev/null
}

# Remove exited containers that FINISHED more than 10 minutes ago. `container prune
# --filter until=` compares CREATION time, so it would remove a long-lived service
# container of a running job seconds after it exited; State.FinishedAt is the clock
# that matters. Running/created containers are never listed; anything unparseable is kept.
prune_old_exited_containers() {
  local ids id fin cutoff old=()
  ids="$(docker ps -a --filter status=exited --format '{{.ID}}' 2>/dev/null)" || return 1
  cutoff=$(($(date +%s) - 600))
  for id in $ids; do
    fin="$(docker inspect -f '{{.State.FinishedAt}}' "$id" 2>/dev/null)" || continue
    fin="$(ts_epoch "$fin")" || continue
    [[ "$fin" =~ ^[0-9]+$ ]] || continue
    if [ "$fin" -le "$cutoff" ]; then old+=("$id"); fi
  done
  if [ "${#old[@]}" -gt 0 ]; then docker rm "${old[@]}" >/dev/null 2>&1 || return 1; fi
}

# Reclaim space through the VM daemon only. Never volumes, never `system prune`,
# never `image prune -a`, never a running container or the runner image.
reclaim_vm_disk() {
  prune_old_exited_containers || echo "reclaim: container prune failed" >&2
  docker image prune -f >/dev/null 2>&1 || echo "reclaim: image prune failed" >&2
  docker builder prune -f --max-used-space 3GB >/dev/null 2>&1 || echo "reclaim: build cache trim failed" >&2
}

# 0 = enough free space for another job; 1 = hold (low or unmeasurable).
disk_guard() {
  local slot="$1" kb need_kb=$((MIN_FREE_GB * 1024 * 1024))
  if kb="$(disk_free_kb)" && [ "$kb" -ge "$need_kb" ]; then return 0; fi
  reclaim_vm_disk
  if kb="$(disk_free_kb)"; then
    [ "$kb" -ge "$need_kb" ] && return 0
    echo "slot ${slot}: VM disk $((kb / 1048576)) GB free < ${MIN_FREE_GB} GB; holding" >&2
  else
    echo "slot ${slot}: cannot measure VM disk free space; holding" >&2
  fi
  return 1
}

# One slot: register, run one job, clean up, repeat.
supervise() {
  local slot="$1" tag backoff="$BACKOFF_MIN" token jobdir began child status
  local stopping=0
  child=""
  tag="$(image_tag)"
  on_term() {
    stopping=1
    # TERM can land after the stopping check but before `docker run` has created
    # the container, when `docker stop` finds nothing. `docker run` forwards
    # signals to its container, so signalling the client also ends that window.
    if [ -n "$child" ]; then kill -TERM "$child" 2>/dev/null || true; fi
    docker stop -t 60 "$(container "$slot")" >/dev/null 2>&1 || true
  }
  trap on_term TERM INT
  while [ "$stopping" = 0 ]; do
    # The guard can run for minutes and bash defers the TERM trap until it returns:
    # re-check `stopping` before any sleep or token mint.
    if ! disk_guard "$slot"; then
      if [ "$stopping" = 1 ]; then break; fi
      sleep "$backoff" & wait $! || true
      backoff="$(next_backoff "$backoff")"
      continue
    fi
    if [ "$stopping" = 1 ]; then break; fi
    jobdir="${BASE}/${slot}/$(uuidgen | tr '[:upper:]' '[:lower:]')"
    if ! vm_mkdir "$jobdir"; then
      echo "slot ${slot}: could not create ${jobdir} in the VM; retry in ${backoff}s" >&2
      sleep "$backoff" & wait $! || true
      backoff="$(next_backoff "$backoff")"
      continue
    fi
    if ! token="$(gh api -X POST "repos/${REPO}/actions/runners/registration-token" --jq .token 2>/dev/null)" \
        || [ -z "$token" ]; then
      echo "slot ${slot}: could not mint a registration token; retry in ${backoff}s" >&2
      vm_rmdir "$jobdir" 2>/dev/null || echo "slot ${slot}: could not remove ${jobdir} (absent from the VM or undeletable)" >&2
      sleep "$backoff" & wait $! || true
      backoff="$(next_backoff "$backoff")"
      continue
    fi
    # A TERM that arrived while minting only runs the trap after gh returned.
    if [ "$stopping" = 1 ]; then vm_rmdir "$jobdir" 2>/dev/null || true; break; fi
    began="$(date +%s)"
    # DISABLE_AUTO_UPDATE: an ephemeral runner that self-updates mid-job reports the
    # job as lost (2026-11-09, 2.337.0 -> 2.338.2). The image pin is the update path.
    # Token lives only in this command's environment.
    RUNNER_TOKEN="$token" docker run --rm \
      --name "$(container "$slot")" \
      --network host \
      --cpus "$CPUS" \
      --memory "$MEMORY" \
      -e EPHEMERAL=1 \
      -e DISABLE_AUTO_UPDATE=1 \
      -e RUNNER_TOKEN \
      -e REPO_URL="https://github.com/${REPO}" \
      -e RUNNER_SCOPE=repo \
      -e RUNNER_NAME="bp-local-${slot}" \
      -e LABELS=bp-local \
      -e RUNNER_WORKDIR="$jobdir" \
      -v /var/run/docker.sock:/var/run/docker.sock \
      -v "${jobdir}:${jobdir}" \
      "$tag" >&2 &
    child=$!
    # A TERM that ran on_term between the fork and this assignment saw an empty
    # child and no container; replay the shutdown now that the pid is known.
    if [ "$stopping" = 1 ]; then
      kill -TERM "$child" 2>/dev/null || true
      docker stop -t 60 "$(container "$slot")" >/dev/null 2>&1 || true
    fi
    # Container output goes to the supervisor log; it never contains the token.
    token=""
    status=0
    wait "$child" || status=$?
    # Never let a later on_term signal this (soon recycled) pid.
    child=""
    vm_rmdir "$jobdir" 2>/dev/null || echo "slot ${slot}: could not remove ${jobdir} (absent from the VM or undeletable)" >&2
    if [ "$stopping" = 1 ]; then break; fi
    if [ "$status" != 0 ] && [ $(($(date +%s) - began)) -lt 30 ]; then
      echo "slot ${slot}: container exited ${status} after <30s; retry in ${backoff}s" >&2
      sleep "$backoff" & wait $! || true
      backoff="$(next_backoff "$backoff")"
    else
      backoff="$BACKOFF_MIN"
      sleep 1
    fi
  done
}

start_slot() {
  local slot="$1" pid
  if pid="$(supervisor_pid "$slot")"; then echo "slot ${slot} already supervised (pid ${pid})"; return; fi
  mkdir -p "$STATE"
  nohup "$0" supervise "$slot" >>"${STATE}/supervisor-${slot}.log" 2>&1 &
  echo $! >"$(pidfile "$slot")"
  echo "started slot ${slot} (runner bp-local-${slot}, pid $!, ${CPUS} cpus, ${MEMORY})"
}

stop_all() {
  local f slot pid name id any=0 names
  for f in "${STATE}"/supervisor-*.pid; do
    [ -e "$f" ] || continue
    slot="${f##*supervisor-}"; slot="${slot%.pid}"
    if pid="$(supervisor_pid "$slot")"; then
      any=1
      kill -TERM "$pid" 2>/dev/null || true
      while kill -0 "$pid" 2>/dev/null; do sleep 1; done
      echo "stopped slot ${slot}"
    fi
    rm -f "$f"
  done
  # Containers left over without a supervisor (a graceful stop deregisters the runner).
  names="$(docker ps --filter 'name=^bp-runner-' --format '{{.Names}}' 2>/dev/null || true)"
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    any=1
    docker stop -t 60 "$name" >/dev/null && echo "stopped ${name}"
  done <<<"$names"
  # Belt and braces: drop any bp-local-* runner still listed as offline.
  while IFS= read -r id; do
    [ -n "$id" ] || continue
    gh api -X DELETE "repos/${REPO}/actions/runners/${id}" && echo "deregistered stale runner ${id}"
  done < <(gh api "repos/${REPO}/actions/runners" --paginate \
    --jq '.runners[] | select((.name | startswith("bp-local-")) and .status == "offline") | .id')
  [ "$any" = 1 ] || echo "no runner supervisor or container was running"
}

status_all() {
  local f slot pid
  for f in "${STATE}"/supervisor-*.pid; do
    [ -e "$f" ] || continue
    slot="${f##*supervisor-}"; slot="${slot%.pid}"
    if pid="$(supervisor_pid "$slot")"; then echo "slot ${slot}: supervisor pid ${pid}"
    else echo "slot ${slot}: supervisor not running (stale pid file)"; fi
  done
  docker ps -a --filter 'name=^bp-runner-' --format 'table {{.Names}}\t{{.Status}}\t{{.Image}}'
  echo
  gh api "repos/${REPO}/actions/runners" --paginate \
    --jq '.runners[] | "\(.name)\t\(.status)\tbusy=\(.busy)\t\([.labels[].name] | join(","))"'
}

# Sourced (by the spec) rather than executed: expose the functions only.
if [ "${BASH_SOURCE[0]}" != "$0" ]; then return 0; fi

cmd="${1:-}"
case "$cmd" in
  start|supervise)
    [[ "$MIN_FREE_GB" =~ ^[1-9][0-9]{0,5}$ ]] || { echo "BP_RUNNER_MIN_FREE_GB must be a positive integer of at most 6 digits (got '${MIN_FREE_GB}')" >&2; exit 2; } ;;
esac
case "$cmd" in
  start)
    n="${2:-1}"
    [[ "$n" =~ ^[1-9][0-9]*$ ]] || { echo "slot count must be a positive integer" >&2; exit 2; }
    ensure_vm
    ensure_image
    for ((i = 1; i <= n; i++)); do start_slot "$i"; done ;;
  supervise)
    [[ "${2:-}" =~ ^[1-9][0-9]*$ ]] || exit 2
    supervise "$2" ;;
  stop) stop_all ;;
  status) status_all ;;
  -h|--help|help) usage 0 ;;
  *) usage ;;
esac
