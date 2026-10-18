#!/usr/bin/env bash
# Dispatch a conflict-free, resumable campaign of fix agents.
#
# Every wave is validated before any agent starts. A result JSON is the resume
# marker, so completed waves are never spent twice after a runner interruption.
set -uo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
CONTRACT="$SCRIPT_DIR/fix_wave_contract.py"
WAVES=${1:?usage: fix-waves.sh <waves.json> <out-dir> [max-concurrent]}
OUT=${2:?usage: fix-waves.sh <waves.json> <out-dir> [max-concurrent]}
MAX=${3:-6}

if ! [[ "$MAX" =~ ^[1-9][0-9]*$ ]]; then
  echo "ERROR max-concurrent must be a positive integer, got: $MAX" >&2
  exit 2
fi

if [ -n "${DRY_RUN_LIMIT:-}" ] && ! [[ "$DRY_RUN_LIMIT" =~ ^[1-9][0-9]*$ ]]; then
  echo "ERROR DRY_RUN_LIMIT must be a positive integer, got: $DRY_RUN_LIMIT" >&2
  exit 2
fi

# Validate the complete plan before creating prompts or launching agents.
if ! wave_ids=$(python3 "$CONTRACT" plan-ids "$WAVES"); then
  exit 2
fi

mkdir -p "$OUT"
total=$(printf '%s\n' "$wave_ids" | sed '/^$/d' | wc -l | tr -d ' ')
echo "fix waves: $total waves, max $MAX concurrent, out=$OUT"

pids=()
child_ids=()
failures=0

wait_batch() {
  local index
  for index in "${!pids[@]}"; do
    if ! wait "${pids[$index]}"; then
      echo "fix wave ${child_ids[$index]} failed or produced an invalid result" >&2
      failures=$((failures + 1))
    fi
  done
  pids=()
  child_ids=()
}

run_wave() {
  local id=$1
  local prompt
  local temporary="$OUT/.wave_${id}.attempt.json"
  prompt=$(< "$OUT/prompt_$id.txt")
  if ! codex exec --dangerously-bypass-approvals-and-sandbox \
      -o "$temporary" "$prompt" \
      < /dev/null > "$OUT/wave_$id.log" 2>&1; then
    return 1
  fi
  if ! python3 "$CONTRACT" validate-result "$WAVES" "$id" "$temporary"; then
    return 1
  fi
  mv "$temporary" "$OUT/wave_$id.json"
}

dry_run_count=0
for id in $wave_ids; do
  # Resume only from a complete, plan-bound result. Prose or partial JSON is
  # retained as evidence but never suppresses a retry.
  if python3 "$CONTRACT" validate-result \
      "$WAVES" "$id" "$OUT/wave_$id.json" >/dev/null 2>&1; then
    continue
  fi

  if [ "${DRY_RUN:-0}" = "1" ] && [ -n "${DRY_RUN_LIMIT:-}" ] \
    && [ "$dry_run_count" -ge "$DRY_RUN_LIMIT" ]; then
    break
  fi

  python3 - "$WAVES" "$id" > "$OUT/prompt_$id.txt" <<'PY'
import json
from pathlib import Path
import sys

document = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
wave_id = sys.argv[2]
wave = next(item for item in document["waves"] if str(item["id"]) == wave_id)

prompt_findings = []
for finding in wave["findings"]:
    location = finding.get("file") or finding["path"]
    if finding.get("line") is not None and location == finding["path"]:
        location = f"{location}:{finding['line']}"
    prompt_findings.append(
        {
            "id": finding["id"],
            "title": finding.get("title", ""),
            "file": location,
            "trigger": finding.get("trigger", ""),
            "wrong_outcome": finding.get("wrong_outcome", ""),
            "evidence": finding.get("evidence", ""),
            "fix_sketch": finding.get("fix_sketch", ""),
        }
    )

findings_json = json.dumps(prompt_findings, indent=2, ensure_ascii=False)
final_shape = json.dumps(
    {
        "schema_version": 1,
        "wave": wave_id,
        "complete": True,
        "fixed": [
            {
                "id": "",
                "title": "",
                "commit": "",
                "mutation_under": "",
                "mutation_over": "",
            }
        ],
        "refuted": [{"id": "", "title": "", "disproving_line": ""}],
    },
    separators=(",", ":"),
)

print(f"""You are the implementation agent for fix campaign wave {wave_id}.

=== LISTED FINDINGS ===
{findings_json}

=== STANDING FIX PROTOCOL ===
* Fix ONLY the listed findings, ONLY in the listed files. Another agent owns every other file.
* PROVE each finding first by quoting the offending line. If it is already fixed at HEAD or the claim is wrong, REFUTE it with the disproving line and change nothing — refutations are first-class and will be trusted.
* Fix the CAUSE, never mask. Error, loading, and genuinely-empty must remain structurally distinct states.
* Write a REGRESSION test that FAILS against pre-fix code, and PRESERVATION tests proving the legitimate path still works.
* MUTATION-PROVE BOTH DIRECTIONS and paste both: revert the fix -> the regression test fails; over-apply it (make the new guard maximally strict) -> a PRESERVATION test fails. If the over-reach mutation breaks nothing, the preservation tests assert nothing — strengthen them and say so.
* NO VACUOUS TESTS: if asserting over a list, assert it is non-empty FIRST; tag fixture values so a wrong-source value cannot coincidentally pass.
* File caps: backend service <=200 lines, controller <=150, portal src <=300, flutter lib <=200 -> extract a NEW helper file. MUI v7 only on portal (sx/styled, no Tailwind).
* Verify what you touched: portal `cd apps/portal && ./node_modules/.bin/vitest run <files>` (NEVER pnpm install there); backend `docker run --rm -v "$PWD/backend":/app -v bp_nm:/app/node_modules -v bp_npmcache:/root/.npm -w /app node:24 bash -c "npx jest <paths> --silent"`; flutter `FLUTTER_SUPPRESS_ANALYTICS=true flutter test <paths>`; edge `bash scripts/test-edge-functions.sh <supabase/functions/... paths>`.
* NEVER run `supabase start`, `supabase db push`, or `docker login` — they trigger an interactive keychain prompt on the owner's machine and will hang you.
* Never git reset/checkout/stash/rm -rf. Stage explicit paths; never `git add` a directory. COMMIT EARLY AND OFTEN — agents here have died at token limits and lost uncommitted work.
* FINAL MESSAGE = strict JSON {final_shape}. Preserve every listed id/title exactly, classify every id exactly once, set complete=true only after all work/proofs finish, and emit no extra keys.
""")
PY

  if [ "${DRY_RUN:-0}" = "1" ]; then
    printf 'DRY RUN: codex exec --dangerously-bypass-approvals-and-sandbox -o %q "$(< %q)" < /dev/null > %q 2>&1\n' \
      "$OUT/wave_$id.json" "$OUT/prompt_$id.txt" "$OUT/wave_$id.log"
    dry_run_count=$((dry_run_count + 1))
    continue
  fi

  run_wave "$id" &
  pids+=("$!")
  child_ids+=("$id")
  if [ "${#pids[@]}" -ge "$MAX" ]; then
    wait_batch
  fi
done

if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "DRY RUN COMPLETE"
  exit 0
fi
if [ "${#pids[@]}" -gt 0 ]; then
  wait_batch
fi
if [ "$failures" -ne 0 ]; then
  echo "FIX WAVE DISPATCH FAILED: $failures child process(es) failed" >&2
  exit 1
fi
if ! python3 "$CONTRACT" validate-all "$WAVES" "$OUT"; then
  echo "FIX WAVE DISPATCH FAILED: result set is incomplete" >&2
  exit 1
fi
central_verifier="$SCRIPT_DIR/fix-wave-central-verify.sh"
if [ "${FIX_WAVE_TEST_MODE:-0}" = "1" ]; then
  central_verifier=${FIX_WAVE_TEST_VERIFIER:?test verifier path is required}
fi
if ! "$central_verifier"; then
  echo "FIX WAVE DISPATCH FAILED: central zero-writer verification failed" >&2
  exit 1
fi
echo "FIX WAVE DISPATCH COMPLETE: $total/$total valid waves"
