#!/bin/sh
# Assertion-free spec RATCHET (2026-07-25).
#
# 2,461 blocks across 167 backend spec files look like this:
#
#     try { await controller.doThing(...); } catch (_) {}
#
# They execute the code, swallow every exception, and assert NOTHING. The test
# passes whether the method returns correctly, returns garbage, or throws — so
# it protects nothing while counting toward the 99/99/99/81 coverage gate. The
# headline coverage number is therefore inflated by this padding, and a
# regression to throwing on these paths would ship green.
#
# Deleting them wholesale would drop measured coverage below the gate in one
# step, so this is a RATCHET (same pattern as portal-typecheck / semgrep): the
# count may only go DOWN. Replace a block with a real assertion about the
# behaviour, then re-baseline.
#
# Usage: sh scripts/assertion-free-spec-ratchet.sh          # gate
#        sh scripts/assertion-free-spec-ratchet.sh --update # tighten baseline
set -u

cd "$(dirname "$0")/.." || { echo "FAIL: repo root not found"; exit 1; }
BASELINE_FILE="backend/.assertion-free-spec-baseline"
DETECTOR="scripts/count-assertion-free-specs.py"

read_baseline() {
  python3 - "$1" <<'PY'
from pathlib import Path
import re
import sys

path = Path(sys.argv[1])
try:
    meaningful = [
        line.strip()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]
except OSError as error:
    sys.stderr.write(f"FAIL: cannot read {path}: {error}\n")
    raise SystemExit(1)

if len(meaningful) != 1 or re.fullmatch(r"[0-9]+", meaningful[0]) is None:
    sys.stderr.write(
        f"FAIL: {path} must contain exactly one unsigned integer plus optional comments.\n"
    )
    raise SystemExit(1)
print(meaningful[0])
PY
}

if [ "${1:-}" = "--selftest" ]; then
  python3 "$DETECTOR" --selftest || exit 1
  SELFTEST_DIR=$(mktemp -d) || exit 1
  trap 'rm -rf "$SELFTEST_DIR"' EXIT HUP INT TERM
  printf '# provenance\n  2498  \n# trailing note\n' > "$SELFTEST_DIR/valid"
  if [ "$(read_baseline "$SELFTEST_DIR/valid")" != "2498" ]; then
    echo "FAIL: a commented numeric baseline did not parse to its integer."
    exit 1
  fi
  printf '# no value\n' > "$SELFTEST_DIR/missing"
  if read_baseline "$SELFTEST_DIR/missing" >/dev/null 2>&1; then
    echo "FAIL: a comment-only baseline was accepted."
    exit 1
  fi
  printf '2498\n2499\n' > "$SELFTEST_DIR/ambiguous"
  if read_baseline "$SELFTEST_DIR/ambiguous" >/dev/null 2>&1; then
    echo "FAIL: an ambiguous two-value baseline was accepted."
    exit 1
  fi
  echo "PASS: assertion-free baseline parser (3 mutation shapes)"
  exit 0
fi

MIN_SPEC_FILES=800
# Blindness floor, kept JUST under the measured count. The ratchet drives the
# count DOWN as swallow blocks gain real assertions, so this floor must follow
# it down only with proof: 2026-11-26 the corpus measured 2491 at fa097efd15 and
# 2384 at aaaea6e353, with zero assertion-free blocks added in between (legacy
# route retirements and assertion sweeps, e.g. 826ff60bd9, e093b87fd3,
# 385a8727ca, eac791429c), and the detector selftest still catches every
# planted shape. Re-derive the same way; never set it above the live count.
# 2026-12-18: 2100 at feature/b80-cloud7-repair-real-tests-p1 (48 changed spec
# files, 284 -> 0 blocks, zero files gained a block; selftest PASS).
# 2026-12-22: 175 at feature/b85-integration-20261222 6224309197 (owner decision, 11:14 CST:
# this floor 2075 -> 150 and nothing else; the baseline stays 175 and may only shrink). The
# detector is byte-identical to dev 4469c7f68e; planted-block and blindness proofs are in
# docs/evidence/b85-assertion-free-floor-20261222.md.
MIN_BLOCKS=150
COUNT=$(python3 "$DETECTOR" backend/src "$MIN_SPEC_FILES" "$MIN_BLOCKS") || exit 1

case "$COUNT" in
  ''|*[!0-9]*)
    echo "FAIL: could not count assertion-free spec blocks (scan did not run)."
    exit 1
    ;;
esac

if [ "${1:-}" = "--update" ]; then
  TRANSITION=$(node scripts/shrink-only-ratchet-cli.mjs scalar "$BASELINE_FILE" "$COUNT") || exit 1
  echo "baseline $TRANSITION -> $COUNT"
  exit 0
fi

BASELINE=$(read_baseline "$BASELINE_FILE") || exit 1
if [ -z "$BASELINE" ]; then
  echo "FAIL: $BASELINE_FILE has no numeric ratchet value. Seed it: sh $0 --update"
  exit 1
fi

echo "assertion-free spec blocks: $COUNT (baseline $BASELINE)"
if [ "$COUNT" -gt "$BASELINE" ]; then
  echo "FAIL: assertion-free spec blocks INCREASED ($BASELINE -> $COUNT)."
  echo "      A try/catch(_){} with no assertion inflates coverage and proves"
  echo "      nothing. Assert the behaviour instead."
  exit 1
fi
if [ "$COUNT" -lt "$BASELINE" ]; then
  echo "PASS (improved — tighten with: sh $0 --update)"
else
  echo "PASS"
fi