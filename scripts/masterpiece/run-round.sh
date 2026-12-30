#!/usr/bin/env bash
# Run one masterpiece DETECT matrix and leave a fail-closed, source-bound
# dispatch receipt. `_dispatch.json` is authoritative for what was asked,
# completed, and eligible for qualification.
#
# Exit 0: every task produced a validated terminal artifact and source stayed
#         fixed (a recovery/fresh run is still visibly qualification-ineligible)
# Exit 1: INDETERMINATE after dispatch (task failure or moving source)
# Exit 2: invalid input/precondition; nothing new was dispatched
set -uo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
DEFAULT_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd -P)
ROOT=${MASTERPIECE_ROOT:-$DEFAULT_ROOT}
HOME_DIR=${MASTERPIECE_ROUNDS_DIR:-/Users/milton/.claude/projects/-Users-milton-Projects-BrightPath}
CODEX_BIN=${MASTERPIECE_CODEX:-}
CODEX_SHA256=${MASTERPIECE_CODEX_SHA256:-}
CODEX_VERSION=${MASTERPIECE_CODEX_VERSION:-}
DETECTOR_AUTH_HOME=${MASTERPIECE_DETECTOR_AUTH_HOME:-}
DETECTOR_CODEX_HOME=${MASTERPIECE_DETECTOR_CODEX_HOME:-}
DETECTOR_CANARY_PLAN=${MASTERPIECE_DETECTOR_CANARY_PLAN:-}
DETECTOR_CANARY_PLAN_SHA256=${MASTERPIECE_DETECTOR_CANARY_PLAN_SHA256:-}
LAUNCH_STAGGER=${MASTERPIECE_LAUNCH_STAGGER:-1}
MAX_PARALLEL=${MASTERPIECE_MAX_PARALLEL:-4}
RECOVERY=${MASTERPIECE_RECOVERY:-0}
ACTIVE_WRITERS=${MASTERPIECE_ACTIVE_WRITERS:--1}
QUOTA_RESET_AT=${MASTERPIECE_QUOTA_RESET_AT:-}

log(){ echo "[$(date '+%H:%M:%S')] $*"; }
die(){ log "FATAL: $*"; exit 2; }
sha256_file(){ python3 -B -c 'import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$1"; }
atomic_text(){
  local target=$1 value=$2 tmp
  tmp=$(mktemp "${target}.tmp.XXXXXX") || return 1
  printf '%b' "$value" > "$tmp" && mv -f "$tmp" "$target"
}

cd "$ROOT" || die "cannot cd to MASTERPIECE_ROOT=$ROOT"
ROOT=$(pwd -P)
GIT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || die "$ROOT is not a git worktree"
GIT_ROOT=$(CDPATH= cd -- "$GIT_ROOT" && pwd -P) || die "cannot resolve git root"
[ "$ROOT" = "$GIT_ROOT" ] || die "MASTERPIECE_ROOT must be the repository root (got $ROOT, expected $GIT_ROOT)"

[ -n "$CODEX_BIN" ] || die "MASTERPIECE_CODEX must pin a canonical absolute detector executable"
[ -n "$CODEX_SHA256" ] || die "MASTERPIECE_CODEX_SHA256 is required"
[ -n "$CODEX_VERSION" ] || die "MASTERPIECE_CODEX_VERSION is required"
[ -n "$DETECTOR_AUTH_HOME" ] || die "MASTERPIECE_DETECTOR_AUTH_HOME is required"
[ -n "$DETECTOR_CODEX_HOME" ] || die "MASTERPIECE_DETECTOR_CODEX_HOME is required"
[ -n "$DETECTOR_CANARY_PLAN" ] || die "MASTERPIECE_DETECTOR_CANARY_PLAN is required"
[ -n "$DETECTOR_CANARY_PLAN_SHA256" ] || die "MASTERPIECE_DETECTOR_CANARY_PLAN_SHA256 is required"
case "$CODEX_BIN:$DETECTOR_AUTH_HOME:$DETECTOR_CODEX_HOME:$DETECTOR_CANARY_PLAN" in
  /*:/*:/*:/*) ;;
  *) die "detector executable/auth homes/canary plan must be absolute paths" ;;
esac

STATE="$ROOT/scripts/masterpiece/state.json"
ANGLE_DIR="$ROOT/scripts/masterpiece/angles"
MATRIX_MANIFEST=${MASTERPIECE_MATRIX_MANIFEST:-}
[ -s "$STATE" ] || die "missing state: $STATE"
python3 -B scripts/masterpiece/control_plane.py validate-state \
  --root "$ROOT" >/dev/null \
  || die "canonical state is not committed and exact; refusing to trust its round plan"

STATE_FIELDS=$(python3 -B - "$STATE" <<'PY'
import json, sys
try:
    state = json.load(open(sys.argv[1]))
    plan = state.get("next_round_plan") or {}
    round_id = plan.get("round", state.get("round"))
    raw = plan.get("mode", state.get("round_mode"))
    if isinstance(round_id, bool) or not isinstance(round_id, int) or round_id < 1:
        raise ValueError("round must be a positive integer")
    modes = {
        "repeat_sweep": "repeat_sweep",
        "repeat_sweep_plus_self_review": "repeat_sweep",
        "fresh_sweep": "fresh_sweep",
        "regression_hunt": "regression_hunt",
    }
    if raw not in modes:
        raise ValueError(f"unsupported round mode {raw!r}")
    retired = state.get("retired_angles") or []
    if not isinstance(retired, list) or any(not isinstance(x, str) for x in retired):
        raise ValueError("retired_angles must be a string array")
    anchor_path = plan.get("anchor_path") or ""
    if not isinstance(anchor_path, str) or "\n" in anchor_path:
        raise ValueError("next_round_plan.anchor_path must be a single-line string")
    status = plan.get("status") or ""
    if not isinstance(status, str) or "\n" in status:
        raise ValueError("next_round_plan.status must be a single-line string")
    print(round_id); print(raw); print(modes[raw]); print(" ".join(retired))
    anchor_id = plan.get("anchor_id") or ""
    question = plan.get("question_fingerprint") or ""
    if any(not isinstance(value, str) or "\n" in value for value in (anchor_id, question)):
        raise ValueError("next_round_plan anchor identities must be single-line strings")
    print(anchor_path); print(status); print(anchor_id); print(question)
except (OSError, json.JSONDecodeError, ValueError) as error:
    print(f"ERROR: {error}", file=sys.stderr); sys.exit(2)
PY
) || die "cannot resolve round plan from $STATE"
ROUND=$(printf '%s\n' "$STATE_FIELDS" | sed -n '1p')
RAW_MODE=$(printf '%s\n' "$STATE_FIELDS" | sed -n '2p')
MODE=$(printf '%s\n' "$STATE_FIELDS" | sed -n '3p')
RETIRED=$(printf '%s\n' "$STATE_FIELDS" | sed -n '4p')
PLAN_ANCHOR=$(printf '%s\n' "$STATE_FIELDS" | sed -n '5p')
PLAN_STATUS=$(printf '%s\n' "$STATE_FIELDS" | sed -n '6p')
PLAN_ANCHOR_ID=$(printf '%s\n' "$STATE_FIELDS" | sed -n '7p')
PLAN_QUESTION=$(printf '%s\n' "$STATE_FIELDS" | sed -n '8p')
[ "$PLAN_STATUS" != COMPLETE ] || die "the frozen anchor already has two qualified repeat sweeps"
if [ -z "$MATRIX_MANIFEST" ]; then
  if [ -n "$PLAN_ANCHOR" ]; then MATRIX_MANIFEST=$PLAN_ANCHOR
  else MATRIX_MANIFEST="$ANGLE_DIR/manifest.json"
  fi
fi
case "$MATRIX_MANIFEST" in /*) ;; *) MATRIX_MANIFEST="$ROOT/$MATRIX_MANIFEST" ;; esac
[ -s "$MATRIX_MANIFEST" ] || die "missing authoritative matrix/anchor: $MATRIX_MANIFEST"
ANCHOR_MODE=false
if [ -n "$PLAN_ANCHOR" ] || [ -n "${MASTERPIECE_MATRIX_MANIFEST:-}" ]; then
  if python3 scripts/masterpiece/control_plane.py validate-anchor "$MATRIX_MANIFEST" >/dev/null 2>&1; then
    ANCHOR_MODE=true
  elif [ -n "$PLAN_ANCHOR" ]; then
    die "next-round frozen anchor failed validation"
  fi
fi
BOUNDED_MODE=false
if [ "$ANCHOR_MODE" = false ] && [ -n "${MASTERPIECE_MATRIX_MANIFEST:-}" ]; then
  if python3 scripts/masterpiece/control_plane.py validate-partition --plan "$MATRIX_MANIFEST" --root "$ROOT" >/dev/null; then
    BOUNDED_MODE=true
  fi
fi
if [ "$ANCHOR_MODE" = true ]; then
  python3 scripts/masterpiece/control_plane.py validate-control-inputs \
    --root "$ROOT" >/dev/null \
    || die "frozen-anchor control inputs are not committed, current, and complete"
else
  python3 -B scripts/masterpiece/control_plane.py \
    validate-blueprint-review-readiness --root "$ROOT" >/dev/null \
    || die "Blueprint reconciliation is incomplete or structurally invalid; no AI sweep was started"
fi
FROZEN_MATRIX_MODE=false
if [ "$ANCHOR_MODE" = true ] || [ "$BOUNDED_MODE" = true ]; then FROZEN_MATRIX_MODE=true; fi
if [ -n "$PLAN_ANCHOR" ]; then
  ACTUAL_ANCHOR_FIELDS=$(python3 -B - "$MATRIX_MANIFEST" <<'PY'
import json,sys
anchor=json.load(open(sys.argv[1])); print(anchor.get("anchor_id", "")); print(anchor.get("question_fingerprint", ""))
PY
  ) || die "cannot read frozen anchor identities"
  ACTUAL_ANCHOR_ID=$(printf '%s\n' "$ACTUAL_ANCHOR_FIELDS" | sed -n '1p')
  ACTUAL_QUESTION=$(printf '%s\n' "$ACTUAL_ANCHOR_FIELDS" | sed -n '2p')
  [ -n "$PLAN_ANCHOR_ID" ] && [ "$PLAN_ANCHOR_ID" = "$ACTUAL_ANCHOR_ID" ] || die "next-round anchor_id differs from the frozen anchor"
  [ -n "$PLAN_QUESTION" ] && [ "$PLAN_QUESTION" = "$ACTUAL_QUESTION" ] || die "next-round question fingerprint differs from the frozen anchor"
fi

case "$RECOVERY" in 0|1) ;; *) die "MASTERPIECE_RECOVERY must be 0 or 1" ;; esac
case "$ACTIVE_WRITERS" in
  -1) ;;
  ''|*[!0-9]*) die "MASTERPIECE_ACTIVE_WRITERS must be a non-negative integer" ;;
esac
case "$MAX_PARALLEL" in
  ''|*[!0-9]*) die "MASTERPIECE_MAX_PARALLEL must be an integer from 1 through 16" ;;
esac
[ "$MAX_PARALLEL" -ge 1 ] && [ "$MAX_PARALLEL" -le 16 ] \
  || die "MASTERPIECE_MAX_PARALLEL must be an integer from 1 through 16"

# Validate the declared set before cleanliness, so a missing question is not
# disguised as generic dirt.
DECLARED_TASK_IDS=$(python3 -B - "$MATRIX_MANIFEST" "$ANGLE_DIR" "${MASTERPIECE_ANGLE_COUNT:-}" "$ROOT" "$FROZEN_MATRIX_MODE" <<'PY'
import json, pathlib, re, sys
manifest_path, angle_dir, count_override, root, anchor_mode_s = sys.argv[1:]
try:
    data = json.load(open(manifest_path))
    anchor_mode = anchor_mode_s == "true"
    if data.get("schema_version") not in (1, 2, 3, 4, 6) or not isinstance(data.get("tasks"), list) or not data["tasks"]:
        raise ValueError("matrix must have a supported schema and a non-empty tasks array")
    ids, briefs = [], []
    for task in data["tasks"]:
        if not isinstance(task, dict): raise ValueError("every task must be an object")
        task_id, kind = task.get("id"), task.get("kind")
        if not isinstance(task_id, str) or not re.fullmatch(r"c[1-9][0-9]*", task_id): raise ValueError(f"invalid task id {task_id!r}")
        if task_id in ids: raise ValueError(f"duplicate task id {task_id}")
        if kind not in ("sweep", "self_review"): raise ValueError(f"task {task_id} has invalid kind {kind!r}")
        if kind == "self_review" and not str(task.get("pinned_ref") or "").strip(): raise ValueError(f"self-review task {task_id} has no pinned_ref")
        if anchor_mode:
            brief = task.get("brief_path")
            assigned = task.get("assigned_segments")
            if not isinstance(brief, str) or pathlib.PurePosixPath(brief).is_absolute() or ".." in pathlib.PurePosixPath(brief).parts: raise ValueError(f"task {task_id} has an unsafe anchored brief path")
            if not isinstance(assigned, list) or not assigned: raise ValueError(f"task {task_id} must assign exact frozen segments")
            if any(not isinstance(x, dict) or not isinstance(x.get("path"),str) or pathlib.PurePosixPath(x["path"]).is_absolute() or ".." in pathlib.PurePosixPath(x["path"]).parts for x in assigned): raise ValueError(f"task {task_id} has unsafe frozen segments")
            brief_path = pathlib.Path(root, brief)
        else:
            brief = task.get("brief")
            if not isinstance(brief, str) or pathlib.PurePosixPath(brief).name != brief: raise ValueError(f"task {task_id} has an unsafe brief path")
            brief_path = pathlib.Path(angle_dir, brief)
        if not brief_path.is_file() or brief_path.stat().st_size == 0: raise ValueError(f"angle brief missing or empty: {task_id} ({brief_path})")
        ids.append(task_id); briefs.append(brief)
    expected = [f"c{i}" for i in range(1, len(ids) + 1)]
    if ids != expected: raise ValueError(f"task ids must be ordered and contiguous: expected {expected}, got {ids}")
    if count_override:
        try: declared_count = int(count_override)
        except ValueError: raise ValueError("MASTERPIECE_ANGLE_COUNT must be an integer")
        if declared_count != len(ids): raise ValueError(f"MASTERPIECE_ANGLE_COUNT={declared_count} disagrees with manifest count {len(ids)}")
    if not anchor_mode:
        extras = sorted(p.name for p in pathlib.Path(angle_dir).glob("c*.txt") if p.name not in briefs)
        if extras: raise ValueError(f"undeclared angle briefs: {', '.join(extras)}")
    print(" ".join(ids))
except (OSError, json.JSONDecodeError, ValueError) as error:
    print(f"ERROR: {error}", file=sys.stderr); sys.exit(2)
PY
) || die "angle manifest validation failed"
[ -n "$DECLARED_TASK_IDS" ] || die "angle manifest resolved no tasks"

QUALIFICATION_ELIGIBLE=false
if [ "$MODE" = "repeat_sweep" ] && [ "$RECOVERY" = "0" ] && [ "$BOUNDED_MODE" = false ] && [ "$ANCHOR_MODE" = true ]; then QUALIFICATION_ELIGIBLE=true; fi

# The loop state may be rewritten by calibration/learning, while the audit
# ledger changes only through replayable control-plane transitions. Both are
# mutable control outputs rather than product source. Every other tracked or
# untracked path still makes a run ineligible or INDETERMINATE.
source_tree_is_clean(){
  python3 -B - "$ROOT" <<'PY'
import subprocess, sys
root = sys.argv[1]
mutable = {
    "scripts/masterpiece/state.json",
    "scripts/masterpiece/state.json.bak",
    "scripts/masterpiece/audited_files.json",
}
raw = subprocess.run(
    ["git", "status", "--porcelain=v1", "-z", "--untracked-files=all"],
    cwd=root, check=True, stdout=subprocess.PIPE,
).stdout
fields = raw.split(b"\0")
index = 0
dirty = False
while index < len(fields):
    record = fields[index]
    if not record:
        index += 1
        continue
    path_field = record[3:] if len(record) >= 3 and record[2:3] == b" " else record
    paths = [path_field.decode("utf-8", "surrogateescape")]
    has_original = (
        len(record) >= 2
        and (record[:1] in {b"R", b"C"} or record[1:2] in {b"R", b"C"})
        and index + 1 < len(fields)
        and fields[index + 1]
    )
    if has_original:
        paths.append(fields[index + 1].decode("utf-8", "surrogateescape"))
    if any(path not in mutable for path in paths):
        dirty = True
        break
    index += 2 if has_original else 1
sys.exit(1 if dirty else 0)
PY
}

if [ "$QUALIFICATION_ELIGIBLE" = true ]; then
  [ "$ACTIVE_WRITERS" = "0" ] || die "qualifying repeat sweep requires MASTERPIECE_ACTIVE_WRITERS=0"
  [ -z "$RETIRED" ] || die "qualifying repeat sweep forbids retirement; the declared matrix cannot shrink (retired:$RETIRED)"
  source_tree_is_clean || die "qualifying repeat sweep requires a clean audited source tree; use MASTERPIECE_RECOVERY=1 only for repair recovery"
fi

mkdir -p "$HOME_DIR" || die "cannot create rounds root $HOME_DIR"
HOME_DIR=$(CDPATH= cd -- "$HOME_DIR" && pwd -P) || die "cannot resolve rounds root"
LOCK_DIR="$HOME_DIR/.run-round.lock"
LOCK_OWNER="$(hostname 2>/dev/null || printf unknown):$$"
LOCK_TOKEN=$(python3 -B -c 'import secrets; print(secrets.token_hex(16))') || die "cannot create lock token"
mkdir "$LOCK_DIR" 2>/dev/null || die "another runner owns $LOCK_DIR; zero active writer/runners not established"
printf '%s\n%s\n' "$LOCK_OWNER" "$LOCK_TOKEN" > "$LOCK_DIR/owner"
cleanup(){
  if [ -f "$LOCK_DIR/owner" ] && [ "$(sed -n '2p' "$LOCK_DIR/owner" 2>/dev/null)" = "$LOCK_TOKEN" ]; then
    rm -f "$LOCK_DIR/owner"; rmdir "$LOCK_DIR" 2>/dev/null || true
  fi
}
trap cleanup EXIT HUP INT TERM

RD="$HOME_DIR/r$ROUND"
if [ -e "$RD" ] || [ -L "$RD" ]; then
  die "round $ROUND already has artifacts; detector runs are never resumable—use a new round directory"
fi
mkdir "$RD" || die "cannot create fresh round dir $RD"
mkdir "$RD/_prompts" || die "cannot create prompt dir $RD/_prompts"
RD=$(CDPATH= cd -- "$RD" && pwd -P) || die "cannot resolve round dir"
case "$RD/" in "$ROOT/"*) [ "$QUALIFICATION_ELIGIBLE" = false ] || die "qualifying artifacts must live outside the audited repository" ;; esac

DETECTOR_CONTRACT="$RD/_detector-contract.json"
python3 -B scripts/masterpiece/control_plane.py create-detector-execution-contract \
  --executable "$CODEX_BIN" --executable-sha256 "$CODEX_SHA256" \
  --version "$CODEX_VERSION" --authentication-home "$DETECTOR_AUTH_HOME" \
  --codex-auth-home "$DETECTOR_CODEX_HOME" --output "$DETECTOR_CONTRACT" >/dev/null \
  || die "cannot create exact detector execution contract"
DETECTOR_CONTRACT_SHA256=$(sha256_file "$DETECTOR_CONTRACT") || die "cannot hash detector contract"

DETECTOR_OUTPUT_SCHEMA="$RD/_detector-output.schema.json"
python3 -B scripts/masterpiece/control_plane.py create-detector-output-schema \
  --output "$DETECTOR_OUTPUT_SCHEMA" >/dev/null \
  || die "cannot create detector output schema"
DETECTOR_OUTPUT_SCHEMA_SHA256=$(sha256_file "$DETECTOR_OUTPUT_SCHEMA") \
  || die "cannot hash detector output schema"
python3 -B scripts/masterpiece/control_plane.py validate-detector-canary-plan \
  --root "$ROOT" --plan "$DETECTOR_CANARY_PLAN" \
  --plan-sha256 "$DETECTOR_CANARY_PLAN_SHA256" >/dev/null \
  || die "detector canary plan is not canonical, committed, and caller-pinned"

QUOTA_BLOCK="$RD/_quota-block.json"

snapshot_source(){
  local out=$1
  local args=(create-source-snapshot --root "$ROOT" --output "$out")
  if [ "$FROZEN_MATRIX_MODE" = true ]; then
    args+=(--matrix "$MATRIX_MANIFEST" --frozen-matrix)
  fi
  python3 -B scripts/masterpiece/control_plane.py "${args[@]}" >/dev/null
}

PRE_SNAPSHOT="$RD/_source.pre.json"; POST_SNAPSHOT="$RD/_source.post.json"
snapshot_source "$PRE_SNAPSHOT" || die "cannot fingerprint source before dispatch"
SOURCE_FINGERPRINT=$(python3 -B -c 'import json,sys; print(json.load(open(sys.argv[1]))["fingerprint"])' "$PRE_SNAPSHOT") || die "cannot read source fingerprint"
PRE_CLEAN=$(python3 -B -c 'import json,sys; print(str(json.load(open(sys.argv[1]))["clean"]).lower())' "$PRE_SNAPSHOT") || die "cannot read cleanliness"
if [ "$QUALIFICATION_ELIGIBLE" = true ] && [ "$PRE_CLEAN" != true ]; then die "source moved before fingerprinting"; fi

CANONICAL_CHECK=$(node scripts/canonical-backend-verification.mjs check 2>&1)
CANONICAL_STATUS=$?
[ "$CANONICAL_STATUS" -eq 0 ] \
  || die "canonical backend receipt is not current: $CANONICAL_CHECK"
TEST_PAIR=$(printf '%s\n' "$CANONICAL_CHECK" \
  | grep -oE 'tests=[0-9]+/[0-9]+' | tail -1)
TEST_PASSED=${TEST_PAIR#tests=}
TEST_TOTAL=${TEST_PASSED#*/}
TEST_PASSED=${TEST_PASSED%/*}
case "$TEST_PASSED:$TEST_TOTAL" in
  ''|*:|0:*|*:*[!0-9]*|*[!0-9]*:*)
    die "canonical backend receipt reported no valid test total: $CANONICAL_CHECK" ;;
esac
[ "$TEST_PASSED" -eq "$TEST_TOTAL" ] \
  || die "canonical backend receipt is not fully passing: $CANONICAL_CHECK"
TESTS="Tests: $TEST_TOTAL (canonical receipt current)"
COMMITS=$(git log --oneline origin/main..HEAD 2>/dev/null | wc -l | tr -d ' ')
COMMON_TMP=$(mktemp "$RD/_common.txt.tmp.XXXXXX") || die "cannot allocate common brief"
if [ "$FROZEN_MATRIX_MODE" = true ]; then
  python3 -B - "$MATRIX_MANIFEST" > "$COMMON_TMP" <<'PY'
import json, sys
anchor=json.load(open(sys.argv[1])); text=anchor.get("frozen_prompt",{}).get("text")
if not isinstance(text,str) or not text.strip(): raise SystemExit("frozen matrix prompt is empty")
sys.stdout.write(text)
PY
  [ $? -eq 0 ] || { rm -f "$COMMON_TMP"; die "cannot materialize frozen matrix prompt"; }
else
  python3 scripts/masterpiece/loop.py brief "$TESTS @ $COMMITS commits" > "$COMMON_TMP" || { rm -f "$COMMON_TMP"; die "loop.py brief failed"; }
fi
[ -s "$COMMON_TMP" ] || { rm -f "$COMMON_TMP"; die "loop.py brief produced an empty brief"; }
mv -f "$COMMON_TMP" "$RD/_common.txt"

# Resolve exact assignments and prompts. Assignment paths are injected so the
# agent's examined inventory can be checked rather than trusted as prose.
RUN_PLAN="$RD/_run-plan.json"
RUN_PLAN_ARGS=(
  create-detector-run-plan --root "$ROOT" --manifest "$MATRIX_MANIFEST"
  --source-snapshot "$PRE_SNAPSHOT" --common-prompt "$RD/_common.txt"
  --round-dir "$RD" --round "$ROUND" --raw-mode "$RAW_MODE" --mode "$MODE"
  --output "$RUN_PLAN" --detector-contract "$DETECTOR_CONTRACT"
)
if [ "$FROZEN_MATRIX_MODE" = true ]; then RUN_PLAN_ARGS+=(--frozen-matrix); fi
python3 -B scripts/masterpiece/control_plane.py "${RUN_PLAN_ARGS[@]}" >/dev/null \
  || die "failed to create exact detector run plan; use a new round"
[ -s "$RUN_PLAN" ] || die "failed to resolve task matrix"
MATRIX_FINGERPRINT=$(python3 -B -c 'import json,sys; print(json.load(open(sys.argv[1]))["matrix_fingerprint"])' "$RUN_PLAN") || die "cannot read matrix fingerprint"
RUN_PLAN_SHA256=$(sha256_file "$RUN_PLAN") || die "cannot hash detector run plan"

# A declared lens may expand into many bounded source shards. Schedule the
# exact captured run-plan inventory, not the original angle-manifest IDs.
TASK_IDS=$(python3 -B - "$RUN_PLAN" "$RUN_PLAN_SHA256" <<'PY'
import hashlib, json, pathlib, sys
payload = pathlib.Path(sys.argv[1]).read_bytes()
if hashlib.sha256(payload).hexdigest() != sys.argv[2]:
    raise SystemExit("detector scheduling run-plan digest changed")
plan = json.loads(payload)
tasks = plan.get("tasks")
if plan.get("schema_version") != 3 or not isinstance(tasks, list) or not tasks:
    raise SystemExit("detector scheduling task inventory is absent or unsupported")
ids = [task.get("id") if isinstance(task, dict) else None for task in tasks]
if ids != [f"c{index + 1}" for index in range(len(tasks))]:
    raise SystemExit("detector scheduling task IDs are not exact and contiguous")
print(" ".join(ids))
PY
) || die "cannot schedule exact expanded detector task inventory"

DETECTOR_CALIBRATION="$RD/_detector-calibration.json"
DETECTOR_CALIBRATION_EVIDENCE="$RD/_detector-calibration-evidence"
python3 -B scripts/masterpiece/control_plane.py run-detector-calibration \
  --root "$ROOT" --run-plan "$RUN_PLAN" --run-plan-sha256 "$RUN_PLAN_SHA256" \
  --detector-contract "$DETECTOR_CONTRACT" \
  --detector-contract-sha256 "$DETECTOR_CONTRACT_SHA256" \
  --canary-plan "$DETECTOR_CANARY_PLAN" \
  --canary-plan-sha256 "$DETECTOR_CANARY_PLAN_SHA256" \
  --receipt "$DETECTOR_CALIBRATION" --evidence-root "$DETECTOR_CALIBRATION_EVIDENCE" \
  --lock-dir "$LOCK_DIR" --lock-owner "$LOCK_OWNER" --lock-token "$LOCK_TOKEN" >/dev/null \
  || die "detector sensitivity calibration execution failed; this attempt remains durably tainted"
DETECTOR_CALIBRATION_SHA256=$(sha256_file "$DETECTOR_CALIBRATION") \
  || die "cannot hash detector calibration receipt"
python3 -B scripts/masterpiece/control_plane.py validate-detector-calibration \
  --root "$ROOT" --receipt "$DETECTOR_CALIBRATION" \
  --receipt-sha256 "$DETECTOR_CALIBRATION_SHA256" >/dev/null \
  || die "detector sensitivity calibration did not meet 100% recall and 70% precision"
DETECTOR_ADMISSION="$RD/_detector-admission.json"
python3 -B scripts/masterpiece/control_plane.py create-detector-admission \
  --root "$ROOT" --run-plan "$RUN_PLAN" --run-plan-sha256 "$RUN_PLAN_SHA256" \
  --detector-contract "$DETECTOR_CONTRACT" \
  --detector-contract-sha256 "$DETECTOR_CONTRACT_SHA256" \
  --calibration "$DETECTOR_CALIBRATION" \
  --calibration-sha256 "$DETECTOR_CALIBRATION_SHA256" \
  --round-dir "$RD" --output "$DETECTOR_ADMISSION" \
  --lock-dir "$LOCK_DIR" --lock-owner "$LOCK_OWNER" --lock-token "$LOCK_TOKEN" >/dev/null \
  || die "detector calibration failed the pre-fanout admission barrier"

# A fresh anchor may exist only after the complete Blueprint contract has
# survived its own calibrated bounded review and separate synthesis. Exact
# repeats replay the already-frozen review through validate-anchor above; they
# never rerun it or substitute live repository files.
if [ "$ANCHOR_MODE" = false ]; then
  BLUEPRINT_REVIEW_CONTRACT="$RD/_blueprint-review-contract.json"
  python3 -B scripts/masterpiece/control_plane.py create-blueprint-review-contract \
    --detector-contract "$DETECTOR_CONTRACT" \
    --detector-contract-sha256 "$DETECTOR_CONTRACT_SHA256" \
    --output "$BLUEPRINT_REVIEW_CONTRACT" >/dev/null \
    || die "cannot create the Blueprint-specific review execution contract"
  BLUEPRINT_REVIEW_CONTRACT_SHA256=$(sha256_file "$BLUEPRINT_REVIEW_CONTRACT") \
    || die "cannot hash the Blueprint review contract"
  python3 -B scripts/masterpiece/control_plane.py run-blueprint-review \
    --root "$ROOT" --run-plan "$RUN_PLAN" --run-plan-sha256 "$RUN_PLAN_SHA256" \
    --detector-contract "$DETECTOR_CONTRACT" \
    --detector-contract-sha256 "$DETECTOR_CONTRACT_SHA256" \
    --review-contract "$BLUEPRINT_REVIEW_CONTRACT" \
    --review-contract-sha256 "$BLUEPRINT_REVIEW_CONTRACT_SHA256" \
    --round-dir "$RD" --receipt "$RD/_blueprint-review.json" \
    --evidence-root "$RD/_blueprint-review-evidence" \
    --lock-dir "$LOCK_DIR" --lock-owner "$LOCK_OWNER" --lock-token "$LOCK_TOKEN" >/dev/null \
    || die "Blueprint semantic review rejected or produced incomplete evidence; ordinary sweep forbidden"
  python3 -B scripts/masterpiece/control_plane.py validate-blueprint-review \
    --root "$ROOT" --round-dir "$RD" >/dev/null \
    || die "Blueprint semantic review failed exact evidence replay"
fi

# INV-VERIFY-015: provider quota exhaustion is a stalled run, not a reason to
# fan out the remaining work.  A durable block is bound to this exact source
# and matrix; it is reopened automatically only after the recorded reset (or
# an explicit MASTERPIECE_QUOTA_RESET_AT supplied by the operator).
quota_block_is_active(){
  local marker=$1 source_fingerprint=$2 matrix_fingerprint=$3
  python3 -B - "$marker" "$source_fingerprint" "$matrix_fingerprint" "$QUOTA_RESET_AT" <<'PY'
import json, sys, time
from datetime import datetime, timezone

marker_path, source_fingerprint, matrix_fingerprint, override = sys.argv[1:]
try:
    marker = json.load(open(marker_path))
    if marker.get("schema_version") != 1:
        raise ValueError("unsupported quota block schema")
    if marker.get("source_fingerprint") != source_fingerprint:
        raise SystemExit(1)
    if marker.get("matrix_fingerprint") != matrix_fingerprint:
        raise SystemExit(1)
    retry = marker.get("retry_after_epoch")
    value = override.strip()
    if value:
        try:
            retry = float(value)
        except ValueError:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            retry = parsed.timestamp()
    if retry is None:
        print("quota cooldown has no known reset time; set MASTERPIECE_QUOTA_RESET_AT after provider recovery")
        raise SystemExit(0)
    if not isinstance(retry, (int, float)):
        raise ValueError("retry_after_epoch must be numeric or null")
    if time.time() < float(retry):
        print(f"quota cooldown active until epoch {float(retry):.0f}")
        raise SystemExit(0)
    raise SystemExit(1)
except (OSError, json.JSONDecodeError, ValueError) as error:
    print(f"invalid quota block: {error}", file=sys.stderr)
    raise SystemExit(2)
PY
}

if [ -s "$QUOTA_BLOCK" ]; then
  QUOTA_GATE=$(quota_block_is_active "$QUOTA_BLOCK" "$SOURCE_FINGERPRINT" "$MATRIX_FINGERPRINT")
  QUOTA_GATE_STATUS=$?
  case "$QUOTA_GATE_STATUS" in
    0) log "round $ROUND: dispatch paused — $QUOTA_GATE"; exit 1 ;;
    1) log "round $ROUND: prior quota block is stale or its reset elapsed; resuming pending tasks" ;;
    *) die "quota block validation failed" ;;
  esac
fi

PENDING="$TASK_IDS"

quota_signature(){
  local log_path=$1
  [ -s "$log_path" ] || return 1
  # Detector output is intentionally allowed to quote source strings such as
  # “Quota exceeded” and “try again after”.  Only classify a provider block
  # when the signature is on a CLI error line; otherwise a legitimate terminal
  # artifact can falsely stop the matrix and strand all remaining tasks.
  # Keep the diagnostic prefix case-sensitive and CLI-shaped. Detector output
  # routinely contains JSON/source fields such as `error: "Too many
  # requests..."`; treating those as provider diagnostics falsely stalls the
  # matrix after a valid artifact has already been written.
  grep -Eq '^[[:space:]]*(ERROR|Error):[^[:cntrl:]]*(usage[[:space:]]+limit|rate[[:space:]]+limit|quota[[:space:]]+(exceeded|exhausted)|too[[:space:]]+many[[:space:]]+requests|resource[[:space:]]+exhausted|capacity[[:space:]]+exceeded|reset[[:space:]]+(at|in)|try[[:space:]]+again[[:space:]]+after)' "$log_path"
}

quota_reset_epoch(){
  local log_path=$1
  python3 -B - "$log_path" "$QUOTA_RESET_AT" <<'PY'
import re, sys
from datetime import datetime, timezone

log_path, override = sys.argv[1:]
def parse(value):
    value = value.strip()
    if not value:
        return None
    try:
        return float(value)
    except ValueError:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.timestamp()

try:
    explicit = parse(override)
    if explicit is not None:
        print(explicit)
        raise SystemExit(0)
    text = open(log_path, encoding="utf-8", errors="replace").read()
    context = re.compile(r"(?:reset|retry|available|try again)[^\n]{0,120}", re.IGNORECASE)
    iso = re.compile(r"\b20\d{2}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?\b")
    human = re.compile(r"\b(20\d{2}-\d{2}-\d{2})[ T](\d{1,2}:\d{2})(?:\s*([AP]M))?\b", re.IGNORECASE)
    for match in context.finditer(text):
        fragment = match.group(0)
        found = iso.search(fragment)
        if found:
            value = parse(found.group(0))
            if value is not None:
                print(value)
                raise SystemExit(0)
        found = human.search(fragment)
        if found:
            date, clock, meridiem = found.groups()
            value = datetime.strptime(
                f"{date} {clock} {meridiem or ''}".strip(),
                "%Y-%m-%d %I:%M %p" if meridiem else "%Y-%m-%d %H:%M",
            ).replace(tzinfo=timezone.utc).timestamp()
            print(value)
            raise SystemExit(0)
except (OSError, ValueError):
    pass
print("")
PY
}

write_quota_block(){
  local tasks=$1 reset_epoch=$2
  python3 -B - "$QUOTA_BLOCK" "$ROUND" "$SOURCE_FINGERPRINT" "$MATRIX_FINGERPRINT" "$tasks" "$reset_epoch" <<'PY'
import json, os, pathlib, sys, tempfile

target, round_s, source, matrix, task_text, reset_text = sys.argv[1:]
tasks = sorted(set(task_text.split()))
reset = None if not reset_text else float(reset_text)
payload = {
    "schema_version": 1,
    "status": "BLOCKED_QUOTA",
    "round": int(round_s),
    "source_fingerprint": source,
    "matrix_fingerprint": matrix,
    "blocked_tasks": tasks,
    "retry_after_epoch": reset,
    "reason": "provider quota/rate limit prevented a terminal detector artifact; remaining tasks were not dispatched",
}
path = pathlib.Path(target)
fd, temporary = tempfile.mkstemp(prefix=path.name + ".tmp.", dir=path.parent)
with os.fdopen(fd, "w") as handle:
    json.dump(payload, handle, sort_keys=True, indent=2)
    handle.write("\n")
os.replace(temporary, path)
PY
}

PIDS=""; LAUNCHED=""; BATCH_COUNT=0; QUOTA_HIT=0; QUOTA_TASKS=""; QUOTA_RESET_EPOCH=""
wait_batch(){
  local entry task_id pid rc quota_log
  for entry in $PIDS; do
    task_id=${entry%%:*}; pid=${entry##*:}
    wait "$pid"; rc=$?
    [ "$rc" -eq 0 ] || log "task $task_id failed validation/exited $rc"
    quota_log="$RD/$task_id.log"
    [ ! -s "$RD/$task_id.stderr.log" ] || quota_log="$RD/$task_id.stderr.log"
    if quota_signature "$quota_log"; then
      QUOTA_HIT=1
      QUOTA_TASKS="$QUOTA_TASKS $task_id"
      if [ -z "$QUOTA_RESET_EPOCH" ]; then
        QUOTA_RESET_EPOCH=$(quota_reset_epoch "$quota_log")
      fi
      log "task $task_id hit a provider quota/rate limit; remaining tasks will stay pending"
    fi
  done
  PIDS=""
  BATCH_COUNT=0
}
[ -z "$PENDING" ] || log "round $ROUND: dispatching with concurrency cap $MAX_PARALLEL"
for task_id in $PENDING; do
  [ "$QUOTA_HIT" -eq 0 ] || break
  (
    python3 -B scripts/masterpiece/control_plane.py run-detector-task \
      --root "$ROOT" --run-plan "$RUN_PLAN" --run-plan-sha256 "$RUN_PLAN_SHA256" \
      --detector-contract "$DETECTOR_CONTRACT" \
      --detector-contract-sha256 "$DETECTOR_CONTRACT_SHA256" \
      --output-schema "$DETECTOR_OUTPUT_SCHEMA" \
      --output-schema-sha256 "$DETECTOR_OUTPUT_SCHEMA_SHA256" \
      --round-dir "$RD" --task-id "$task_id" \
      --lock-dir "$LOCK_DIR" --lock-owner "$LOCK_OWNER" --lock-token "$LOCK_TOKEN" \
      > "$RD/$task_id.log" 2>&1
  ) &
  PIDS="$PIDS $task_id:$!"; LAUNCHED="$LAUNCHED $task_id"
  BATCH_COUNT=$((BATCH_COUNT + 1))
  [ "$LAUNCH_STAGGER" = "0" ] || sleep "$LAUNCH_STAGGER"
  [ "$BATCH_COUNT" -lt "$MAX_PARALLEL" ] || wait_batch
done

wait_batch
log "round $ROUND: dispatched$LAUNCHED — every fresh child reached a terminal status"

if [ "$QUOTA_HIT" -eq 1 ]; then
  write_quota_block "$QUOTA_TASKS" "$QUOTA_RESET_EPOCH" || die "cannot persist quota block"
  snapshot_source "$POST_SNAPSHOT" || die "cannot fingerprint source after quota failure"
  log "round $ROUND: quota failure is durably tainted; start a new round after provider recovery"
  exit 1
fi

snapshot_source "$POST_SNAPSHOT" || die "cannot fingerprint source after dispatch"
DISPATCH_ARGS=(
  write-partition-dispatch --root "$ROOT" --run-plan "$RUN_PLAN"
  --pre-snapshot "$PRE_SNAPSHOT" --post-snapshot "$POST_SNAPSHOT"
  --round-dir "$RD" --output "$RD/_dispatch.json"
  --active-writers "$ACTIVE_WRITERS" --lock-dir "$LOCK_DIR"
  --lock-owner "$LOCK_OWNER" --lock-token "$LOCK_TOKEN"
)
if [ "$QUALIFICATION_ELIGIBLE" = true ]; then
  DISPATCH_ARGS+=(--qualification-eligible)
fi
if [ "$RECOVERY" = 1 ]; then DISPATCH_ARGS+=(--recovery); fi
for retired_angle in $RETIRED; do
  DISPATCH_ARGS+=(--retired-angle "$retired_angle")
done
python3 -B scripts/masterpiece/control_plane.py "${DISPATCH_ARGS[@]}" >/dev/null \
  || { log "round $ROUND: detector evidence is incomplete or tainted; no COMPLETE dispatch published"; exit 1; }
OUTCOME=$(python3 -B -c 'import json,sys; print(json.load(open(sys.argv[1]))["outcome"])' "$RD/_dispatch.json")
COMPLETE_N=$(python3 -B -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["completed_tasks"]))' "$RD/_dispatch.json")
EXPECTED_N=$(python3 -B -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["expected_tasks"]))' "$RD/_dispatch.json")
if [ "$OUTCOME" != COMPLETE ]; then log "round $ROUND: DETECTION INDETERMINATE — $COMPLETE_N/$EXPECTED_N validated; see $RD/_dispatch.json"; exit 1; fi
python3 -B scripts/masterpiece/control_plane.py validate-partition-dispatch \
  --dispatch "$RD/_dispatch.json" \
  --reachable "$ROOT/scripts/masterpiece/reachable_files.json" \
  --round-dir "$RD" --root "$ROOT" >/dev/null \
  || die "terminal detector dispatch failed strict execution/calibration replay"
if [ "$QUALIFICATION_ELIGIBLE" = true ]; then log "round $ROUND: qualifying repeat detection COMPLETE — $COMPLETE_N/$EXPECTED_N; matrix=$MATRIX_FINGERPRINT"
else log "round $ROUND: recovery/non-counting detection COMPLETE — $COMPLETE_N/$EXPECTED_N; qualification-ineligible"; fi
exit 0
