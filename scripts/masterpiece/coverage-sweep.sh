#!/usr/bin/env bash
# Exhaustive, resumable coverage sweep bound to one plan and one source snapshot.
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd -P)
OUT_ARG=${1:?usage: coverage-sweep.sh <output-dir> [max-concurrent]}
MAX=${2:-8}
CHUNKS="$SCRIPT_DIR/coverage_chunks.json"
CONTRACT="$SCRIPT_DIR/coverage_contract.py"

case "$MAX" in
  ''|*[!0-9]*) echo "max-concurrent must be a positive integer" >&2; exit 2 ;;
  0) echo "max-concurrent must be greater than zero" >&2; exit 2 ;;
esac

mkdir -p "$OUT_ARG"
OUT=$(CDPATH= cd -- "$OUT_ARG" && pwd -P)
COMMON="$OUT/_common.txt"
cd "$ROOT"

# A manifest may only be created before any result exists. On resume, this call
# verifies that neither the plan nor one byte of a planned source file changed.
python3 "$CONTRACT" init --repo-root "$ROOT" --plan "$CHUNKS" --input-dir "$OUT"
if [ ! -f "$COMMON" ]; then
  common_tmp="$OUT/.common.tmp"
  python3 "$SCRIPT_DIR/loop.py" brief > "$common_tmp"
  mv "$common_tmp" "$COMMON"
fi

CHUNK_IDS=()
while IFS= read -r id; do
  CHUNK_IDS+=("$id")
done < <(python3 - "$CHUNKS" <<'PY'
import json, sys
chunks = json.load(open(sys.argv[1], encoding="utf-8"))
for chunk in chunks:
    print(chunk["id"])
PY
)
echo "coverage sweep: ${#CHUNK_IDS[@]} chunks, max $MAX concurrent, out=$OUT"

pids=()
child_ids=()
failures=0

wait_batch() {
  local index
  for index in "${!pids[@]}"; do
    if ! wait "${pids[$index]}"; then
      echo "coverage chunk ${child_ids[$index]} failed" >&2
      failures=$((failures + 1))
    fi
  done
  pids=()
  child_ids=()
}

run_chunk() {
  local id=$1
  local pending="$OUT/.pending_$id"
  local result="$pending/cov_$id.json"
  mkdir -p "$pending"
  cp "$OUT/_coverage_manifest.json" "$pending/_coverage_manifest.json"

  python3 - "$CHUNKS" "$id" "$COMMON" > "$pending/prompt.txt" <<'PY'
import json, sys
chunks = json.load(open(sys.argv[1], encoding="utf-8"))
cid = int(sys.argv[2])
chunk = next((item for item in chunks if item["id"] == cid), None)
if chunk is None:
    raise SystemExit(f"chunk {cid} is absent from the plan")
common = open(sys.argv[3], encoding="utf-8").read()
files = "\n".join("  " + path for path in chunk["files"])
print(f"""{common}

=== ANGLE: EXHAUSTIVE FILE-SCOPED AUDIT (coverage chunk {cid}, area {chunk['area']}) ===
Audit EXACTLY these {len(chunk['files'])} files. Read every one. Do not wander
outside the list except to inspect a definition needed to judge a listed file.

{files}

Reachability is a precondition. For a portal finding, name its routed screen and
capability; for Flutter, its route/screen; for backend, its controller route and
guard; edge functions are URL-invoked. If production cannot reach a listed file,
report one low-severity dead-code candidate rather than a user-facing defect.

Return ONE strict JSON object and no prose/fence. It MUST contain:
  "angle": a non-empty string,
  "examined": an array containing every planned path above exactly once (context
    files may also be listed),
  "findings": an array of objects with title, severity, file, trigger,
    wrong_outcome, evidence, ruled_out, and fix_sketch.
An empty findings array is valid. Omitting an examined file is not.
""")
PY

  codex exec --dangerously-bypass-approvals-and-sandbox \
    -o "$result" "$(<"$pending/prompt.txt")" \
    < /dev/null > "$OUT/cov_$id.log" 2>&1
  python3 "$CONTRACT" validate --repo-root "$ROOT" --plan "$CHUNKS" \
    --input-dir "$pending" --chunk "$id"
  mv "$result" "$OUT/cov_$id.json"
  rm "$pending/prompt.txt" "$pending/_coverage_manifest.json"
  rmdir "$pending"
}

for id in "${CHUNK_IDS[@]}"; do
  if python3 "$CONTRACT" validate --repo-root "$ROOT" --plan "$CHUNKS" \
      --input-dir "$OUT" --chunk "$id" >/dev/null 2>&1; then
    continue
  fi

  run_chunk "$id" &
  pids+=("$!")
  child_ids+=("$id")
  if [ "${#pids[@]}" -ge "$MAX" ]; then
    wait_batch
  fi
done
if [ "${#pids[@]}" -gt 0 ]; then
  wait_batch
fi

if [ "$failures" -ne 0 ]; then
  echo "coverage sweep: FAIL ($failures child process(es) failed)" >&2
  exit 1
fi
python3 "$CONTRACT" validate --repo-root "$ROOT" --plan "$CHUNKS" --input-dir "$OUT"
echo "COVERAGE SWEEP COMPLETE: ${#CHUNK_IDS[@]}/${#CHUNK_IDS[@]} valid chunks"
