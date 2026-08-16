#!/usr/bin/env bash
# Dispatch a conflict-free, resumable campaign of fix agents.
#
# Every wave is validated before any agent starts. A result JSON is the resume
# marker, so completed waves are never spent twice after a runner interruption.
set -uo pipefail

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

# Validate the complete plan before creating prompts or launching agents. The
# declared file list must agree with the findings, otherwise a hidden collision
# could evade a check of either representation alone.
if ! wave_ids=$(python3 - "$WAVES" <<'PY'
import json
from pathlib import Path
import re
import sys

path = Path(sys.argv[1])
try:
    document = json.loads(path.read_text(encoding="utf-8"))
    waves = document["waves"]
except (OSError, KeyError, TypeError, json.JSONDecodeError) as exc:
    print(f"REFUSING TO START: cannot load wave plan {path}: {exc}", file=sys.stderr)
    raise SystemExit(2)

if not isinstance(waves, list) or not waves:
    print("REFUSING TO START: wave plan must contain a non-empty waves array", file=sys.stderr)
    raise SystemExit(2)

owners = {}
wave_ids = set()
errors = []
for index, wave in enumerate(waves):
    if not isinstance(wave, dict):
        errors.append(f"wave at index {index} is not an object")
        continue
    raw_wave_id = wave.get("id")
    if not isinstance(raw_wave_id, (str, int)) or isinstance(raw_wave_id, bool):
        errors.append(f"wave at index {index} has a missing or invalid id")
        continue
    wave_id = str(raw_wave_id)
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", wave_id):
        errors.append(f"wave at index {index} has unsafe or missing id {wave_id!r}")
        continue
    if wave_id in wave_ids:
        errors.append(f"duplicate wave id {wave_id}")
        continue
    wave_ids.add(wave_id)

    findings = wave.get("findings")
    declared = wave.get("files")
    if not isinstance(findings, list) or not findings:
        errors.append(f"{wave_id} has no findings array")
        continue
    if not isinstance(declared, list) or any(not isinstance(item, str) for item in declared):
        errors.append(f"{wave_id} has an invalid declared files list")
        continue

    actual = set()
    for finding_index, finding in enumerate(findings):
        if not isinstance(finding, dict) or not isinstance(finding.get("path"), str):
            errors.append(f"{wave_id} finding {finding_index} has no string path")
            continue
        actual.add(finding["path"])
    declared_set = set(declared)
    if len(declared_set) != len(declared):
        errors.append(f"{wave_id} declares a file more than once")
    if declared_set != actual:
        missing = sorted(actual - declared_set)
        extra = sorted(declared_set - actual)
        errors.append(
            f"{wave_id} declared/findings file mismatch; missing={missing}, extra={extra}"
        )
        continue

    for source_file in sorted(actual):
        previous = owners.setdefault(source_file, wave_id)
        if previous != wave_id:
            errors.append(f"FILE COLLISION: {source_file} is in {previous} and {wave_id}")

if errors:
    print("REFUSING TO START: wave plan is not file-disjoint", file=sys.stderr)
    for error in errors:
        print(f"  - {error}", file=sys.stderr)
    raise SystemExit(2)

print(
    f"wave plan OK: {len(waves)} waves, {len(owners)} files are disjoint",
    file=sys.stderr,
)
for wave in waves:
    print(wave["id"])
PY
); then
  exit 2
fi

mkdir -p "$OUT"
total=$(printf '%s\n' "$wave_ids" | sed '/^$/d' | wc -l | tr -d ' ')
echo "fix waves: $total waves, max $MAX concurrent, out=$OUT"

dry_run_count=0
for id in $wave_ids; do
  # Resume: never redo a wave that already produced a result.
  [ -s "$OUT/wave_$id.json" ] && continue

  if [ "${DRY_RUN:-0}" = "1" ] && [ -n "${DRY_RUN_LIMIT:-}" ] \
    && [ "$dry_run_count" -ge "$DRY_RUN_LIMIT" ]; then
    break
  fi

  # Block until one of this shell's own children frees a slot.
  while [ "$(jobs -pr | wc -l | tr -d ' ')" -ge "$MAX" ]; do sleep 2; done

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
        "wave": wave_id,
        "fixed": [
            {
                "title": "",
                "commit": "",
                "mutation_under": "",
                "mutation_over": "",
            }
        ],
        "refuted": [{"title": "", "disproving_line": ""}],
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
* Verify what you touched: portal `cd apps/portal && ./node_modules/.bin/vitest run <files>` (NEVER pnpm install there); backend `docker run --rm -v "$PWD/backend":/app -v bp_nm:/app/node_modules -v bp_npmcache:/root/.npm -w /app node:24 bash -c "npx jest <paths> --silent"`; flutter `FLUTTER_SUPPRESS_ANALYTICS=true flutter test <paths>`; edge `deno test --no-lock --no-check --allow-all <paths>`.
* NEVER run `supabase start`, `supabase db push`, or `docker login` — they trigger an interactive keychain prompt on the owner's machine and will hang you.
* Never git reset/checkout/stash/rm -rf. Stage explicit paths; never `git add` a directory. COMMIT EARLY AND OFTEN — agents here have died at token limits and lost uncommitted work.
* FINAL MESSAGE = strict JSON {final_shape}
""")
PY

  if [ "${DRY_RUN:-0}" = "1" ]; then
    printf 'DRY RUN: codex exec --dangerously-bypass-approvals-and-sandbox -o %q "$(< %q)" < /dev/null > %q 2>&1\n' \
      "$OUT/wave_$id.json" "$OUT/prompt_$id.txt" "$OUT/wave_$id.log"
    dry_run_count=$((dry_run_count + 1))
    continue
  fi

  PROMPT=$(< "$OUT/prompt_$id.txt")
  codex exec --dangerously-bypass-approvals-and-sandbox \
    -o "$OUT/wave_$id.json" "$PROMPT" \
    < /dev/null > "$OUT/wave_$id.log" 2>&1 &
  sleep 1
done

wait
if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "DRY RUN COMPLETE"
else
  echo "FIX WAVE DISPATCH COMPLETE"
fi
