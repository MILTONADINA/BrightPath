#!/bin/sh
# Assertion-free spec RATCHET (2026-07-25).
#
# 2,461 blocks across 167 backend spec files look like this:
#
#     try { await controller.doThing(...); } catch (_) {}
#
# They execute the code, swallow every exception, and assert NOTHING. The test
# passes whether the method returns correctly, returns garbage, or throws — so
# it protects nothing while counting toward the 99/99/99/80 coverage gate. The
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

COUNT=$(python3 - <<'PY'
import os, re, sys
# Any binding, and a body that is empty OR contains nothing but comments.
# The previous pattern required BOTH an underscore-prefixed binding and a
# strictly whitespace-only body, so `catch (err) {}` and — far more common —
# `catch (_) { /* expected to throw */ }` were invisible. 52 real
# assertion-free blocks hid behind that, and the counter could be driven DOWN
# simply by adding a comment to one.
pat = re.compile(
    r'catch\s*(?:\([^)]*\))?\s*\{\s*'
    r'(?://[^\n]*\s*|/\*(?:[^*]|\*(?!/))*\*/\s*)*'
    r'\}'
)
n = 0
for root, _dirs, files in os.walk('backend/src'):
    for f in files:
        if not f.endswith('.spec.ts'):
            continue
        p = os.path.join(root, f)
        try:
            c = open(p, encoding='utf-8', errors='replace').read()
        except OSError:
            continue
        n += len(pat.findall(c))
print(n)
PY
)

case "$COUNT" in
  ''|*[!0-9]*)
    echo "FAIL: could not count assertion-free spec blocks (scan did not run)."
    exit 1
    ;;
esac

if [ "${1:-}" = "--update" ]; then
  echo "$COUNT" > "$BASELINE_FILE"
  echo "baseline updated -> $COUNT"
  exit 0
fi

BASELINE=$(cat "$BASELINE_FILE" 2>/dev/null || echo "")
if [ -z "$BASELINE" ]; then
  echo "FAIL: $BASELINE_FILE missing. Seed it: sh $0 --update"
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
