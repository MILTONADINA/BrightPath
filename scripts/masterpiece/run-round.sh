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
HOME_DIR=${MASTERPIECE_ROUNDS_DIR:-/Users/milto/.claude/projects/-Users-milto-Projects-BrightPath}
CODEX_BIN=${MASTERPIECE_CODEX:-codex}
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
TASK_IDS=$(python3 -B - "$MATRIX_MANIFEST" "$ANGLE_DIR" "${MASTERPIECE_ANGLE_COUNT:-}" "$ROOT" "$FROZEN_MATRIX_MODE" <<'PY'
import json, pathlib, re, sys
manifest_path, angle_dir, count_override, root, anchor_mode_s = sys.argv[1:]
try:
    data = json.load(open(manifest_path))
    anchor_mode = anchor_mode_s == "true"
    if data.get("schema_version") not in (1, 2, 3) or not isinstance(data.get("tasks"), list) or not data["tasks"]:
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
            assigned = task.get("assigned_paths")
            if not isinstance(brief, str) or pathlib.PurePosixPath(brief).is_absolute() or ".." in pathlib.PurePosixPath(brief).parts: raise ValueError(f"task {task_id} has an unsafe anchored brief path")
            if not isinstance(assigned, list) or not 1 <= len(assigned) <= 40 or len(assigned) != len(set(assigned)): raise ValueError(f"task {task_id} must assign 1..40 unique frozen paths")
            if any(not isinstance(x, str) or pathlib.PurePosixPath(x).is_absolute() or ".." in pathlib.PurePosixPath(x).parts for x in assigned): raise ValueError(f"task {task_id} has unsafe frozen paths")
            brief_path = pathlib.Path(root, brief)
        else:
            brief, includes = task.get("brief"), task.get("include")
            if not isinstance(brief, str) or pathlib.PurePosixPath(brief).name != brief: raise ValueError(f"task {task_id} has an unsafe brief path")
            if not isinstance(includes, list) or not includes or any(not isinstance(x, str) or not x for x in includes): raise ValueError(f"task {task_id} must declare include patterns")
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
[ -n "$TASK_IDS" ] || die "angle manifest resolved no tasks"

QUALIFICATION_ELIGIBLE=false
if [ "$MODE" = "repeat_sweep" ] && [ "$RECOVERY" = "0" ] && [ "$BOUNDED_MODE" = false ]; then QUALIFICATION_ELIGIBLE=true; fi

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
mkdir -p "$RD/_prompts" || die "cannot create round dir $RD"
RD=$(CDPATH= cd -- "$RD" && pwd -P) || die "cannot resolve round dir"
case "$RD/" in "$ROOT/"*) [ "$QUALIFICATION_ELIGIBLE" = false ] || die "qualifying artifacts must live outside the audited repository" ;; esac

QUOTA_BLOCK="$RD/_quota-block.json"

# sha256(canonical JSON {head,files:[{path,sha256}]}); the manifest includes
# every tracked audit input except mutable loop-control outputs. Porcelain is
# hashed separately so all other untracked/mode movement makes the run
# INDETERMINATE.
snapshot_source(){
  local out=$1
  python3 -B - "$ROOT" "$out" "$MATRIX_MANIFEST" "$FROZEN_MATRIX_MODE" <<'PY'
import hashlib, json, os, pathlib, subprocess, sys, tempfile
root, out, matrix_path = map(pathlib.Path, sys.argv[1:4])
frozen_matrix = sys.argv[4] == "true"
mutable = {
    "scripts/masterpiece/state.json",
    "scripts/masterpiece/state.json.bak",
    "scripts/masterpiece/audited_files.json",
}
def git(*args): return subprocess.run(["git", *args], cwd=root, check=True, stdout=subprocess.PIPE).stdout
head = git("rev-parse", "HEAD").decode().strip(); base_tree = git("rev-parse", "HEAD^{tree}").decode().strip()
raw = git("ls-files", "-z")
paths = set(
    x.decode("utf-8", "surrogateescape")
    for x in raw.split(b"\0")
    if x and x.decode("utf-8", "surrogateescape") not in mutable
)
explicit_paths = set()
if frozen_matrix:
    matrix = json.load(open(matrix_path))
    for task in matrix.get("tasks", []):
        assigned = task.get("assigned_paths")
        if not isinstance(assigned, list):
            raise SystemExit("frozen task assignments are missing")
        for relative in assigned:
            if not isinstance(relative, str):
                raise SystemExit(f"unsafe frozen source path: {relative!r}")
            candidate = pathlib.PurePosixPath(relative)
            if (
                candidate.is_absolute()
                or ".." in candidate.parts
                or candidate.as_posix() != relative
            ):
                raise SystemExit(f"unsafe frozen source path: {relative!r}")
            if relative not in mutable:
                paths.add(relative)
                explicit_paths.add(relative)
paths = sorted(paths)
files = []
for rel in paths:
    path = root / rel
    try: payload = os.fsencode(os.readlink(path)) if path.is_symlink() else path.read_bytes()
    except OSError:
        if rel in explicit_paths:
            raise SystemExit(f"explicit frozen source path is missing: {rel}")
        payload = b"MISSING\0" + os.fsencode(rel)
    files.append({"path": rel, "sha256": hashlib.sha256(payload).hexdigest()})
canonical = json.dumps({"head": head, "files": files}, sort_keys=True, separators=(",", ":")).encode()
raw_status = git("status", "--porcelain=v1", "-z", "--untracked-files=all")
fields = raw_status.split(b"\0")
status_fields = []
index = 0
while index < len(fields):
    record = fields[index]
    if not record:
        index += 1
        continue
    path_field = record[3:] if len(record) >= 3 and record[2:3] == b" " else record
    status_paths = [path_field.decode("utf-8", "surrogateescape")]
    has_original = (
        len(record) >= 2
        and (record[:1] in {b"R", b"C"} or record[1:2] in {b"R", b"C"})
        and index + 1 < len(fields)
        and fields[index + 1]
    )
    if has_original:
        status_paths.append(fields[index + 1].decode("utf-8", "surrogateescape"))
    if any(path not in mutable for path in status_paths):
        status_fields.append(record)
        if has_original:
            status_fields.append(fields[index + 1])
    index += 2 if has_original else 1
status = b"\0".join(status_fields) + (b"\0" if status_fields else b"")
data = {"head":head, "base_tree":base_tree, "manifest":files,
        "fingerprint":hashlib.sha256(canonical).hexdigest(), "clean":not bool(status),
        "status_sha256":hashlib.sha256(status).hexdigest()}
fd,tmp=tempfile.mkstemp(prefix=out.name+".tmp.",dir=out.parent)
with os.fdopen(fd,"w") as handle: json.dump(data,handle,sort_keys=True,separators=(",",":")); handle.write("\n")
os.replace(tmp,out)
PY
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
python3 -B - "$ROOT" "$MATRIX_MANIFEST" "$PRE_SNAPSHOT" "$RD/_common.txt" "$RD" "$ROUND" "$RAW_MODE" "$MODE" "$RUN_PLAN" "$FROZEN_MATRIX_MODE" "$BOUNDED_MODE" <<'PY'
import fnmatch, hashlib, json, os, pathlib, subprocess, sys, tempfile
(root_s, manifest_s, source_s, common_s, rd_s, round_s, raw_mode, mode, out_s, frozen_mode_s, bounded_mode_s)=sys.argv[1:]
root,manifest_path,source_path=map(pathlib.Path,(root_s,manifest_s,source_s)); rd,out=pathlib.Path(rd_s),pathlib.Path(out_s)
manifest=json.load(open(manifest_path)); source=json.load(open(source_path)); source_files={x["path"]:x["sha256"] for x in source["manifest"]}; common=pathlib.Path(common_s).read_bytes()
anchor_mode=frozen_mode_s=="true"; bounded_mode=bounded_mode_s=="true"
tasks=[]
for declared in manifest["tasks"]:
    task_id=declared["id"]
    if anchor_mode: brief_path=root/declared["brief_path"]
    else: brief_path=manifest_path.parent/declared["brief"]
    brief=brief_path.read_bytes()
    brief_rel=brief_path.resolve().relative_to(root.resolve()).as_posix()
    if brief_rel not in source_files: raise SystemExit(f"brief {brief_rel} is not part of git ls-files")
    if anchor_mode:
        missing=sorted(set(declared["assigned_paths"])-set(source_files))
        if missing: raise SystemExit(f"task {task_id}: frozen assignment paths vanished: {missing[:3]}")
        assigned=[{"path":p,"sha256":source_files[p]} for p in declared["assigned_paths"]]
    else:
        candidate_paths=set(source_files)
        if declared.get("assignment")=="pinned_diff":
            if declared["kind"]!="self_review": raise SystemExit(f"task {task_id}: pinned_diff requires self_review")
            changed=subprocess.run(["git","diff-tree","--no-commit-id","--name-only","-r",f"{declared['pinned_ref']}^",declared["pinned_ref"]],cwd=root,check=True,stdout=subprocess.PIPE,text=True).stdout.splitlines()
            candidate_paths=set(changed)&set(source_files)
        assigned=sorted(({"path":p,"sha256":source_files[p]} for p in candidate_paths if any(fnmatch.fnmatchcase(p,g) for g in declared["include"])),key=lambda x:x["path"])
    if not assigned: raise SystemExit(f"task {task_id} resolved zero assigned files")
    if anchor_mode and len(assigned)>40: raise SystemExit(f"task {task_id} exceeds the frozen 40-file cap")
    pinned=None
    if declared["kind"]=="self_review":
        pinned=subprocess.run(["git","rev-parse","--verify",f"{declared['pinned_ref']}^{{commit}}"],cwd=root,check=True,stdout=subprocess.PIPE,text=True).stdout.strip()
        if anchor_mode and pinned!=declared["pinned_ref"]: raise SystemExit(f"task {task_id}: pinned commit changed")
    assignment_digest=hashlib.sha256(json.dumps(assigned,sort_keys=True,separators=(",",":")).encode()).hexdigest()
    lines=["", "RUNNER-AUTHORITATIVE ASSIGNMENT:", f"task={task_id} source_fingerprint={source['fingerprint']}", f"assigned_files={len(assigned)} assignment_digest={assignment_digest}"]
    if pinned: lines.append(f"self_review_pinned_ref={pinned}")
    lines.extend(f"ASSIGNED\t{x['path']}\t{x['sha256']}" for x in assigned)
    lines.append(f'Return strict JSON only: {{"angle":"{task_id}","examined":[EVERY exact ASSIGNED path],"coverage":{{"assigned_file_count":{len(assigned)},"reviewed_file_count":{len(assigned)},"limit_hit":false}},"findings":[structured findings]}}. If any assigned file was not fully reviewed or any tool/context/output limit was hit, set the honest coverage value; that artifact will be nonterminal and must be rerun.')
    prompt=common+b"\n"+brief+("\n".join(lines)+"\n").encode(); prompt_path=rd/"_prompts"/f"{task_id}.txt"
    fd,tmp=tempfile.mkstemp(prefix=prompt_path.name+".tmp.",dir=prompt_path.parent)
    with os.fdopen(fd,"wb") as handle: handle.write(prompt)
    os.replace(tmp,prompt_path)
    tasks.append({"id":task_id,"angle_id":declared.get("angle_id",task_id),"shard":declared.get("shard",1),
      "angle_scope_sha256":declared.get("angle_scope_sha256",assignment_digest),
      "kind":declared["kind"],"pinned_ref":pinned,"brief_path":brief_rel,
      "brief_sha256":hashlib.sha256(brief).hexdigest(),"prompt_path":str(prompt_path),"prompt_sha256":hashlib.sha256(prompt).hexdigest(),
      "assigned_files":assigned,"source_fingerprint":source["fingerprint"]})
descriptors=[{k:t[k] for k in ("id","angle_id","shard","angle_scope_sha256","kind","pinned_ref","brief_path","brief_sha256","prompt_sha256","assigned_files")} for t in sorted(tasks,key=lambda x:x["id"])]
matrix_contract=manifest.get("matrix_contract")
matrix_payload={"mode":mode,"matrix_contract":matrix_contract,"tasks":descriptors}
matrix_fp=hashlib.sha256(json.dumps(matrix_payload,sort_keys=True,separators=(",",":")).encode()).hexdigest()
plan={"schema_version":1,"round":int(round_s),"raw_mode":raw_mode,"mode":mode,"source_fingerprint":source["fingerprint"],
 "matrix_fingerprint":matrix_fp,"manifest_path":str(manifest_path),"manifest_sha256":hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
 "anchor_id":manifest.get("anchor_id") if anchor_mode else None,
 "question_fingerprint":(manifest.get("question_fingerprint") or manifest.get("matrix_id")) if anchor_mode else None,
 "bounded_partition":bounded_mode,"matrix_contract":matrix_contract,"tasks":tasks}
fd,tmp=tempfile.mkstemp(prefix=out.name+".tmp.",dir=out.parent)
with os.fdopen(fd,"w") as handle: json.dump(plan,handle,sort_keys=True,separators=(",",":")); handle.write("\n")
os.replace(tmp,out)
PY
[ -s "$RUN_PLAN" ] || die "failed to resolve task matrix"
MATRIX_FINGERPRINT=$(python3 -B -c 'import json,sys; print(json.load(open(sys.argv[1]))["matrix_fingerprint"])' "$RUN_PLAN") || die "cannot read matrix fingerprint"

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

terminal_state(){
  local task_id=$1
  python3 -B - "$RUN_PLAN" "$RD" "$task_id" <<'PY'
import hashlib,json,pathlib,sys
plan,rd,task_id=json.load(open(sys.argv[1])),pathlib.Path(sys.argv[2]),sys.argv[3]; task=next(x for x in plan["tasks"] if x["id"]==task_id)
status,receipt_path,result_path=rd/f"{task_id}.status",rd/f"{task_id}.receipt.json",rd/f"{task_id}.json"
try:
    if status.read_bytes()!=b"exit 0\n": raise ValueError("nonterminal status")
    receipt=json.load(open(receipt_path)); data=json.load(open(result_path))
    if not isinstance(data,dict) or set(data)!={"angle","examined","coverage","findings"}: raise ValueError("shape")
    if data["angle"]!=task_id: raise ValueError("angle")
    if not isinstance(data["examined"],list) or any(not isinstance(x,str) for x in data["examined"]): raise ValueError("examined")
    assigned={x["path"] for x in task["assigned_files"]}
    if len(data["examined"])!=len(assigned) or set(data["examined"])!=assigned: raise ValueError("coverage")
    coverage=data["coverage"]
    if not isinstance(coverage,dict) or set(coverage)!={"assigned_file_count","reviewed_file_count","limit_hit"}: raise ValueError("coverage shape")
    if coverage["limit_hit"] is not False: raise ValueError("limit hit")
    if coverage["assigned_file_count"]!=len(assigned) or coverage["reviewed_file_count"]!=len(assigned): raise ValueError("partial review")
    if not isinstance(data["findings"],list): raise ValueError("findings")
    required={"title","severity","file","trigger","wrong_outcome","evidence","ruled_out","fix_sketch"}
    for finding in data["findings"]:
        if not isinstance(finding,dict) or any(not isinstance(finding.get(k),str) or not finding[k].strip() for k in required): raise ValueError("finding")
        if finding["severity"].lower() not in {"critical","high","medium","low"}: raise ValueError("severity")
    digest=hashlib.sha256(result_path.read_bytes()).hexdigest()
    expected={"schema_version":1,"terminal":True,"task_id":task_id,"round":plan["round"],"raw_mode":plan["raw_mode"],"mode":plan["mode"],
      "source_fingerprint":plan["source_fingerprint"],"matrix_fingerprint":plan["matrix_fingerprint"],"brief_sha256":task["brief_sha256"],
      "prompt_sha256":task["prompt_sha256"],"exit_code":0,"artifact_path":f"{task_id}.json","artifact_sha256":digest,"artifact_valid":True,
      "artifact_error":None,"status_file":f"{task_id}.status"}
    if any(receipt.get(k)!=v for k,v in expected.items()): raise ValueError("binding")
    print("completed")
except (OSError,json.JSONDecodeError,ValueError,StopIteration): print("incomplete")
PY
}

RESUME_TSV="$RD/_resume.tsv"; : > "$RESUME_TSV"; PENDING=""
for task_id in $TASK_IDS; do
  if [ "$(terminal_state "$task_id")" = completed ]; then
    log "task $task_id has a validated terminal artifact — kept"; printf '%s\tresumed\n' "$task_id" >> "$RESUME_TSV"
  else
    PENDING="$PENDING $task_id"; printf '%s\tpending\n' "$task_id" >> "$RESUME_TSV"
  fi
done

write_dispatch(){
  local post_snapshot=$1 phase=$2
  python3 -B - "$RUN_PLAN" "$PRE_SNAPSHOT" "$post_snapshot" "$RD" "$RESUME_TSV" "$ROOT" \
    "$QUALIFICATION_ELIGIBLE" "$RECOVERY" "$ACTIVE_WRITERS" "$LOCK_OWNER" "$LOCK_TOKEN" "$LOCK_DIR" "$RETIRED" "$phase" <<'PY'
import hashlib,json,os,pathlib,sys,tempfile
(plan_s,pre_s,post_s,rd_s,resume_s,root_s,eligible_s,recovery_s,writers_s,owner,token,lock_path,retired_s,phase)=sys.argv[1:]
plan,pre,post=json.load(open(plan_s)),json.load(open(pre_s)),json.load(open(post_s)); rd=pathlib.Path(rd_s)
resume=dict(line.rstrip("\n").split("\t",1) for line in open(resume_s) if line.strip())
required={"title","severity","file","trigger","wrong_outcome","evidence","ruled_out","fix_sketch"}
def inspect(task):
    i=task["id"]; status,receipt_path,result=rd/f"{i}.status",rd/f"{i}.receipt.json",rd/f"{i}.json"
    entry={k:task[k] for k in ("id","angle_id","shard","angle_scope_sha256","kind","pinned_ref","brief_path","brief_sha256","prompt_sha256","assigned_files","source_fingerprint")}
    entry.update({"status":"incomplete","exit_code":None,"artifact_path":f"{i}.json","artifact_sha256":None,"artifact_valid":False,
      "artifact_error":"no validated terminal artifact","status_file":f"{i}.status","resumed":resume.get(i)=="resumed"})
    try:
        receipt=json.load(open(receipt_path)); entry["exit_code"]=receipt.get("exit_code"); data=json.load(open(result))
        if status.read_bytes()!=b"exit 0\n" or not isinstance(data,dict) or set(data)!={"angle","examined","coverage","findings"}: raise ValueError("invalid status/result shape")
        if data["angle"]!=i or not isinstance(data["examined"],list) or any(not isinstance(x,str) for x in data["examined"]): raise ValueError("invalid angle/examined")
        assigned={x["path"] for x in task["assigned_files"]}
        if len(data["examined"])!=len(assigned) or set(data["examined"])!=assigned: raise ValueError("examined inventory differs from assigned files")
        coverage=data["coverage"]
        if not isinstance(coverage,dict) or set(coverage)!={"assigned_file_count","reviewed_file_count","limit_hit"}: raise ValueError("invalid coverage shape")
        if coverage["limit_hit"] is not False: raise ValueError("detector hit a limit")
        if coverage["assigned_file_count"]!=len(assigned) or coverage["reviewed_file_count"]!=len(assigned): raise ValueError("detector review is partial")
        if not isinstance(data["findings"],list): raise ValueError("findings is not an array")
        for f in data["findings"]:
            if not isinstance(f,dict) or any(not isinstance(f.get(k),str) or not f[k].strip() for k in required): raise ValueError("invalid structured finding")
            if f["severity"].lower() not in {"critical","high","medium","low"}: raise ValueError("invalid severity")
        digest=hashlib.sha256(result.read_bytes()).hexdigest()
        expected={"schema_version":1,"terminal":True,"task_id":i,"round":plan["round"],"raw_mode":plan["raw_mode"],"mode":plan["mode"],
          "source_fingerprint":plan["source_fingerprint"],"matrix_fingerprint":plan["matrix_fingerprint"],"brief_sha256":task["brief_sha256"],
          "prompt_sha256":task["prompt_sha256"],"exit_code":0,"artifact_path":f"{i}.json","artifact_sha256":digest,"artifact_valid":True,
          "artifact_error":None,"status_file":f"{i}.status"}
        if any(receipt.get(k)!=v for k,v in expected.items()): raise ValueError("receipt binding mismatch")
        entry.update({"status":"completed","exit_code":0,"artifact_sha256":digest,"artifact_valid":True,"artifact_error":None})
    except (OSError,json.JSONDecodeError,ValueError) as error: entry["artifact_error"]=str(error)
    return entry
tasks=[inspect(t) for t in plan["tasks"]]; expected=[t["id"] for t in tasks]; completed=[t["id"] for t in tasks if t["status"]=="completed"]
incomplete=[i for i in expected if i not in completed]; moved=pre["fingerprint"]!=post["fingerprint"] or pre["status_sha256"]!=post["status_sha256"]
eligible=eligible_s=="true"; recovery=recovery_s=="1"; reasons=[]
if recovery: reasons.append("recovery mode is never qualification-eligible")
if plan.get("bounded_partition"): reasons.append("bounded partition establishes an anchor; it is not a repeat qualification")
if plan["mode"]!="repeat_sweep": reasons.append(f"mode {plan['mode']} does not count")
if retired_s.strip(): reasons.append("retired angles were ignored; matrix was not shrunk")
if not pre["clean"] or not post["clean"]: reasons.append("source tree is not clean")
if int(writers_s)!=0: reasons.append("active writers were not attested as zero")
if moved: reasons.append("source tree moved during detection")
if incomplete: reasons.append("expected tasks lack validated terminal artifacts")
outcome="COMPLETE" if not moved and not incomplete else "INDETERMINATE"; assignments={}
anchor_eligible=(plan["mode"]=="fresh_sweep" and plan.get("bounded_partition") is True and not recovery)
anchor_reasons=[]
if plan["mode"]!="fresh_sweep": anchor_reasons.append(f"mode {plan['mode']} cannot establish an anchor")
if plan.get("bounded_partition") is not True: anchor_reasons.append("anchor establishment requires a bounded partition")
if recovery: anchor_reasons.append("recovery mode cannot establish an anchor")
if retired_s.strip(): anchor_reasons.append("anchor establishment forbids retired angles")
if not pre["clean"] or not post["clean"]: anchor_reasons.append("anchor source tree is not clean")
if int(writers_s)!=0: anchor_reasons.append("anchor establishment requires zero active writers")
if moved: anchor_reasons.append("anchor source tree moved during detection")
if incomplete: anchor_reasons.append("anchor tasks lack validated terminal artifacts")
anchor_preconditions_met=anchor_eligible and not anchor_reasons
for task in tasks:
    for item in task["assigned_files"]:
        record=assignments.setdefault(item["path"],{"path":item["path"],"sha256":item["sha256"],"tasks":[]})
        if record["sha256"]!=item["sha256"]: raise ValueError("assignment digest disagreement")
        record["tasks"].append(task["id"])
for item in assignments.values(): item["tasks"].sort()
quota_block=None
quota_path=rd/"_quota-block.json"
if quota_path.is_file():
    with quota_path.open() as handle:
        quota_block=json.load(handle)
dispatch={"schema_version":2,"outcome":outcome,"round":plan["round"],"round_dir":str(rd.resolve()),"raw_mode":plan["raw_mode"],"mode":plan["mode"],
 "matrix_fingerprint":plan["matrix_fingerprint"],"anchor_id":plan.get("anchor_id"),"question_fingerprint":plan.get("question_fingerprint"),
 "matrix_contract":plan.get("matrix_contract"),
 "bounded_partition":plan.get("bounded_partition",False),
 "qualification":{"eligible":eligible,"recovery":recovery,
   "preconditions_met":eligible and pre["clean"] and int(writers_s)==0 and not retired_s.strip(),"clean_source":pre["clean"] and post["clean"],
   "anchor_eligible":anchor_eligible,"anchor_preconditions_met":anchor_preconditions_met,"anchor_reasons":anchor_reasons,
   "active_writers_declared":int(writers_s),"exclusive_lock":{"held":True,"owner":owner,"token":token,"path":str(pathlib.Path(lock_path).resolve())},"retirement_forbidden":eligible,"reasons":reasons},
 "source":{"repo_root":str(pathlib.Path(root_s).resolve()),"head":pre["head"],"base_tree":pre["base_tree"],"pre_tree_fingerprint":pre["fingerprint"],
   "post_tree_fingerprint":post["fingerprint"],"moved":moved,"manifest":pre["manifest"]},
 "manifest":{"path":plan["manifest_path"],"sha256":plan["manifest_sha256"]},"expected_tasks":expected,"completed_tasks":completed,
 "incomplete_tasks":incomplete,"task_count":len(tasks),"assigned_files":sorted(assignments.values(),key=lambda x:x["path"]),"tasks":tasks,
 "quota_block":quota_block,
 "complete":outcome=="COMPLETE","phase":phase}
target=rd/"_dispatch.json"; fd,tmp=tempfile.mkstemp(prefix=target.name+".tmp.",dir=target.parent)
with os.fdopen(fd,"w") as handle: json.dump(dispatch,handle,sort_keys=True,indent=2); handle.write("\n")
os.replace(tmp,target)
PY
}

write_dispatch "$PRE_SNAPSHOT" "dispatching" || die "cannot write initial dispatch receipt"

validate_result(){
  python3 -B - "$RUN_PLAN" "$2" "$1" <<'PY'
import json,sys
plan,task_id,path=json.load(open(sys.argv[1])),sys.argv[2],sys.argv[3]; task=next(x for x in plan["tasks"] if x["id"]==task_id)
required={"title","severity","file","trigger","wrong_outcome","evidence","ruled_out","fix_sketch"}
try:
    data=json.load(open(path))
    if not isinstance(data,dict) or set(data)!={"angle","examined","coverage","findings"}: raise ValueError("top level must contain exactly angle, examined, coverage, findings")
    if data["angle"]!=task_id: raise ValueError(f"angle must equal {task_id}")
    if not isinstance(data["examined"],list) or any(not isinstance(x,str) for x in data["examined"]): raise ValueError("examined must be strings")
    missing=sorted({x["path"] for x in task["assigned_files"]}-set(data["examined"]))
    if missing: raise ValueError(f"examined misses {len(missing)} assigned files")
    assigned={x["path"] for x in task["assigned_files"]}
    if len(data["examined"])!=len(assigned) or set(data["examined"])!=assigned: raise ValueError("examined must be the exact assigned inventory")
    coverage=data["coverage"]
    if not isinstance(coverage,dict) or set(coverage)!={"assigned_file_count","reviewed_file_count","limit_hit"}: raise ValueError("coverage has an invalid shape")
    if coverage["limit_hit"] is not False: raise ValueError("detector hit a limit")
    if coverage["assigned_file_count"]!=len(assigned) or coverage["reviewed_file_count"]!=len(assigned): raise ValueError("detector did not review every assigned file")
    if not isinstance(data["findings"],list): raise ValueError("findings must be an array")
    for f in data["findings"]:
        if not isinstance(f,dict) or any(not isinstance(f.get(k),str) or not f[k].strip() for k in required): raise ValueError("finding lacks structured fields")
        if f["severity"].lower() not in {"critical","high","medium","low"}: raise ValueError("invalid severity")
except (OSError,json.JSONDecodeError,ValueError) as error: print(error); sys.exit(1)
PY
}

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

archive_attempt(){
  local task_id=$1 archive_dir suffix has_previous=0
  for suffix in status receipt.json json invalid.json log; do
    if [ -e "$RD/$task_id.$suffix" ]; then has_previous=1; break; fi
  done
  [ "$has_previous" -eq 1 ] || return 0
  mkdir -p "$RD/_attempts/$task_id" || die "cannot create attempt archive for $task_id"
  archive_dir=$(mktemp -d "$RD/_attempts/$task_id/attempt.XXXXXX") || die "cannot allocate attempt archive for $task_id"
  for suffix in status receipt.json json invalid.json log; do
    [ -e "$RD/$task_id.$suffix" ] || continue
    cp -p "$RD/$task_id.$suffix" "$archive_dir/$task_id.$suffix" || die "cannot archive prior $task_id.$suffix"
  done
}

PIDS=""; LAUNCHED=""; BATCH_COUNT=0; QUOTA_HIT=0; QUOTA_TASKS=""; QUOTA_RESET_EPOCH=""
wait_batch(){
  local entry task_id pid rc
  for entry in $PIDS; do
    task_id=${entry%%:*}; pid=${entry##*:}
    wait "$pid"; rc=$?
    [ "$rc" -eq 0 ] || log "task $task_id failed validation/exited $rc"
    if quota_signature "$RD/$task_id.log"; then
      QUOTA_HIT=1
      QUOTA_TASKS="$QUOTA_TASKS $task_id"
      if [ -z "$QUOTA_RESET_EPOCH" ]; then
        QUOTA_RESET_EPOCH=$(quota_reset_epoch "$RD/$task_id.log")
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
  archive_attempt "$task_id"
  atomic_text "$RD/$task_id.status" "running $(date -u '+%Y-%m-%dT%H:%M:%SZ')\n" || die "cannot mark $task_id running"
  (
    output_tmp=$(mktemp "$RD/.$task_id.output.XXXXXX") || exit 125; prompt_path="$RD/_prompts/$task_id.txt"
    "$CODEX_BIN" exec --sandbox read-only -o "$output_tmp" "$(cat "$prompt_path")" < /dev/null > "$RD/$task_id.log" 2>&1
    child_rc=$?; artifact_valid=false; artifact_error=null; artifact_sha=null
    if [ "$child_rc" -eq 0 ]; then
      error_text=$(validate_result "$output_tmp" "$task_id" 2>&1)
      if [ $? -eq 0 ]; then mv -f "$output_tmp" "$RD/$task_id.json"; artifact_valid=true; artifact_sha=$(sha256_file "$RD/$task_id.json")
      else artifact_error=$error_text; mv -f "$output_tmp" "$RD/$task_id.invalid.json"; fi
    else
      artifact_error="codex exited $child_rc"; [ ! -s "$output_tmp" ] || mv -f "$output_tmp" "$RD/$task_id.invalid.json"; [ -e "$output_tmp" ] && rm -f "$output_tmp"
    fi
    atomic_text "$RD/$task_id.status" "exit $child_rc\n"
    python3 -B - "$RUN_PLAN" "$RD" "$task_id" "$child_rc" "$artifact_valid" "$artifact_sha" "$artifact_error" <<'PY'
import json,os,pathlib,sys,tempfile
plan=json.load(open(sys.argv[1])); rd=pathlib.Path(sys.argv[2]); task_id,rc_s,valid_s,digest,error=sys.argv[3:8]
task=next(x for x in plan["tasks"] if x["id"]==task_id); valid=valid_s=="true"
receipt={"schema_version":1,"terminal":True,"task_id":task_id,"round":plan["round"],"raw_mode":plan["raw_mode"],"mode":plan["mode"],
 "source_fingerprint":plan["source_fingerprint"],"matrix_fingerprint":plan["matrix_fingerprint"],"brief_sha256":task["brief_sha256"],
 "prompt_sha256":task["prompt_sha256"],"exit_code":int(rc_s),"artifact_path":f"{task_id}.json","artifact_sha256":digest if valid else None,
 "artifact_valid":valid,"artifact_error":None if valid else error,"status_file":f"{task_id}.status"}
target=rd/f"{task_id}.receipt.json"; fd,tmp=tempfile.mkstemp(prefix=target.name+".tmp.",dir=target.parent)
with os.fdopen(fd,"w") as handle: json.dump(receipt,handle,sort_keys=True,separators=(",",":")); handle.write("\n")
os.replace(tmp,target)
PY
    if [ "$child_rc" -eq 0 ] && [ "$artifact_valid" = true ]; then exit 0; fi
    [ "$child_rc" -ne 0 ] && exit "$child_rc"; exit 1
  ) &
  PIDS="$PIDS $task_id:$!"; LAUNCHED="$LAUNCHED $task_id"
  BATCH_COUNT=$((BATCH_COUNT + 1))
  [ "$LAUNCH_STAGGER" = "0" ] || sleep "$LAUNCH_STAGGER"
  [ "$BATCH_COUNT" -lt "$MAX_PARALLEL" ] || wait_batch
done

if [ -n "$LAUNCHED" ]; then
  wait_batch
  log "round $ROUND: dispatched$LAUNCHED — every child reached a terminal status"
else log "round $ROUND: every task has a validated terminal artifact; no relaunch"; fi

DISPATCH_PHASE=terminal
if [ "$QUOTA_HIT" -eq 1 ]; then
  write_quota_block "$QUOTA_TASKS" "$QUOTA_RESET_EPOCH" || die "cannot persist quota block"
  DISPATCH_PHASE=quota_blocked
  log "round $ROUND: quota block persisted; rerun is paused until provider recovery"
fi

snapshot_source "$POST_SNAPSHOT" || die "cannot fingerprint source after dispatch"
write_dispatch "$POST_SNAPSHOT" "$DISPATCH_PHASE" || die "cannot write terminal dispatch receipt"
OUTCOME=$(python3 -B -c 'import json,sys; print(json.load(open(sys.argv[1]))["outcome"])' "$RD/_dispatch.json")
COMPLETE_N=$(python3 -B -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["completed_tasks"]))' "$RD/_dispatch.json")
EXPECTED_N=$(python3 -B -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["expected_tasks"]))' "$RD/_dispatch.json")
if [ "$OUTCOME" != COMPLETE ]; then log "round $ROUND: DETECTION INDETERMINATE — $COMPLETE_N/$EXPECTED_N validated; see $RD/_dispatch.json"; exit 1; fi
if [ "$QUALIFICATION_ELIGIBLE" = true ]; then log "round $ROUND: qualifying repeat detection COMPLETE — $COMPLETE_N/$EXPECTED_N; matrix=$MATRIX_FINGERPRINT"
else log "round $ROUND: recovery/non-counting detection COMPLETE — $COMPLETE_N/$EXPECTED_N; qualification-ineligible"; fi
exit 0
