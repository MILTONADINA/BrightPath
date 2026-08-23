#!/usr/bin/env bash
# Local mirror of the CI gates that have been failing — run this and get it
# fully green BEFORE pushing. Mirrors the exact find/awk/scan commands from
# .github/workflows/{code-quality-gates,flutter-ci}.yml so local == CI.
# Usage: bash scripts/ci-local-gates.sh   (run from repo root)
set -uo pipefail
cd "$(dirname "$0")/.."
fail=0
hr(){ echo "------------------------------------------------------------"; }

# A god-file gate that finds NOTHING is indistinguishable from one whose tree
# has vanished — `find missing/dir` prints an error to stderr and exits, and the
# empty result reads as PASS. Every size gate below therefore asserts it saw a
# plausible number of files first. Discovered when a frozen-copy run printed
# PASS for gates [1]-[4] with "find: backend/src: No such file or directory".
require_files() { # require_files <label> <count> <minimum>
  if [ "$2" -lt "$3" ]; then
    echo "FAIL: $1 scanned only $2 files (expected >= $3) — the tree is missing"
    echo "      or the pattern broke, so an empty result is NOT a pass."
    fail=1
    return 1
  fi
  return 0
}

hr; echo "[1] Backend services <=200 lines"
svc_count=$(find backend/src -name "*.service.ts" -not -name "*.spec.ts" | wc -l | tr -d ' ')
over=$(find backend/src -name "*.service.ts" -not -name "*.spec.ts" -exec wc -l {} \; | awk '$1 > 200 {print}')
if require_files "backend services" "$svc_count" 200; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($svc_count files)"; fi
fi

hr; echo "[2] Backend controllers <=150 lines"
ctl_count=$(find backend/src -name "*.controller.ts" -not -name "*.spec.ts" | wc -l | tr -d ' ')
over=$(find backend/src -name "*.controller.ts" -not -name "*.spec.ts" -exec wc -l {} \; | awk '$1 > 150 {print}')
if require_files "backend controllers" "$ctl_count" 100; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($ctl_count files)"; fi
fi

hr; echo "[3] Portal files <=300 lines"
skip_list="types/database.types.ts|integrations/supabase/types.ts|lib/rbac/roles.ts|lib/rbac-constants.ts|lib/i18n-error-messages.ts|lib/constants/countries.ts|types/database.ts|types/common.ts|types/models/index.ts|lib/features/featureRegistry.ts|lib/features/planMatrix.ts|lib/error-messages.ts|lib/templates/csv-templates.ts"
portal_count=$(find apps/portal/src \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" ! -name "*.spec.*" ! -path "*/tests/*" | wc -l | tr -d ' ')
over=$(find apps/portal/src \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" ! -name "*.spec.*" ! -path "*/tests/*" -exec wc -l {} \; | awk '$1 > 300 {print}' | grep -Ev "$skip_list")
if require_files "portal src" "$portal_count" 500; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($portal_count files)"; fi
fi

hr; echo "[4] Flutter lib <=200 lines"
dart_count=$(find apps/flutter/lib -name "*.dart" ! -name "*.g.dart" ! -name "*.freezed.dart" ! -path "apps/flutter/lib/l10n/app_localizations*" | wc -l | tr -d ' ')
over=$(find apps/flutter/lib -name "*.dart" ! -name "*.g.dart" ! -name "*.freezed.dart" ! -path "apps/flutter/lib/l10n/app_localizations*" -exec wc -l {} \; | awk '$1 > 200 {print}')
if require_files "flutter lib" "$dart_count" 200; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($dart_count files)"; fi
fi

hr; echo "[5] No unbounded findMany (honors prisma-scan-allow-unbounded marker)"
python3 - <<'PY'
import os,re,sys
def fmb(s,i):
    d=1;i+=1
    while i<len(s) and d>0:
        c=s[i]; d+= 1 if c=='{' else -1 if c=='}' else 0; i+=1
    return i-1 if d==0 else -1
v=[]
scanned=0
for r,_,fs in os.walk('backend/src'):
    for f in fs:
        if not f.endswith('.ts') or f.endswith(('.spec.ts','.test.ts')): continue
        p=os.path.join(r,f); c=open(p,encoding='utf-8',errors='replace').read()
        scanned+=1
        for m in re.finditer(r'\.findMany\(\s*\{',c):
            be=fmb(c,m.end()-1)
            if be==-1: continue
            body=c[m.end()-1:be+1]
            if 'prisma-scan-allow-unbounded' in body: continue
            # The take must cap THIS query, not a nested relation. A
            # `take` inside include/select bounds the child rows per parent
            # while the parent set stays unbounded — which read as a pass.
            depth=0; top_take=False
            for tok in re.finditer(r'[{}]|\btake\b', body):
                t=tok.group(0)
                if t=='{': depth+=1
                elif t=='}': depth-=1
                elif depth==1: top_take=True
            if not top_take: v.append(f"{p}:{c[:m.start()].count(chr(10))+1}")
# A walk that finds nothing is not a pass — see require_files above.
if scanned < 400:
    print(f"FAIL: scanned only {scanned} backend source files (expected >= 400)")
    print("      — the tree is missing or the pattern broke.")
    raise SystemExit(1)
print("FAIL:" if v else "PASS"); [print(" ",x) for x in v]
sys.exit(1 if v else 0)
PY
[ $? -ne 0 ] && fail=1

hr; echo "[6] Backend compiles (tsc build — ts-jest is transpile-only, so unit"
echo "    tests do NOT catch type errors that break 'nest build'/deploy)"
# Capture BOTH the output and the exit status. Grepping the pipe for "error TS"
# meant a tsc that never ran (missing binary, bad config, OOM) produced no
# matching line and the gate reported PASS — a compile gate that passes when the
# compiler is absent protects nothing. npx is avoided for the same reason it is
# avoided elsewhere in this repo: it resolves a doubled node_modules path here.
# Regenerate the Prisma client FIRST. It is a build artefact of schema.prisma
# that lives in node_modules, so it never reinstalls on a warm tree — and a
# stale client makes tsc validate against a schema that no longer exists. That
# is not hypothetical: it hid a service upserting on a compound unique the
# current schema does not declare, and both this gate and the full backend
# suite reported green.
PRISMA_GEN_OUT=$( cd backend && ./node_modules/.bin/prisma generate 2>&1 )
if [ $? -ne 0 ]; then
  echo "FAIL: prisma generate (tsc would run against a stale client):"
  echo "$PRISMA_GEN_OUT" | tail -10
  fail=1
fi
TSC_OUT=$( cd backend && ./node_modules/.bin/tsc --noEmit -p tsconfig.build.json 2>&1 )
TSC_STATUS=$?
if [ "$TSC_STATUS" -ne 0 ] || echo "$TSC_OUT" | grep -q "error TS"; then
  echo "FAIL: backend tsc (exit $TSC_STATUS):"
  echo "$TSC_OUT" | grep "error TS" | head -20
  [ -z "$( echo "$TSC_OUT" | grep 'error TS' )" ] && echo "  (no 'error TS' lines — tsc failed to run at all)"
  fail=1
else echo "PASS"; fi

hr; echo "[7] Security overrides agree between package.json (pnpm 9, what CI uses)"
echo "    and pnpm-workspace.yaml (pnpm 10+). Drift here silently downgrades"
echo "    CVE pins the moment 'packageManager' is bumped."
python3 - <<'PY'
import json, re, sys
pj = json.load(open('package.json')).get('pnpm', {}).get('overrides', {})
ws, inblock = {}, False
for line in open('pnpm-workspace.yaml'):
    if line.startswith('overrides:'):
        inblock = True; continue
    if inblock:
        if line.strip().startswith('#') or not line.strip():
            continue
        if not line.startswith(' '):
            break
        m = re.match(r"\s+'?([^':]+?)'?\s*:\s*'?([^'\n]+?)'?\s*$", line)
        if m:
            ws[m.group(1).strip()] = m.group(2).strip()
bad = []
for k in sorted(set(pj) | set(ws)):
    if k not in ws:
        bad.append(f"missing from pnpm-workspace.yaml: {k} ({pj[k]})")
    elif k not in pj:
        bad.append(f"missing from package.json pnpm.overrides: {k} ({ws[k]})")
    elif pj[k] != ws[k]:
        bad.append(f"value differs: {k} package.json={pj[k]} workspace={ws[k]}")
print("FAIL:" if bad else "PASS")
for b in bad:
    print("  ", b)
sys.exit(1 if bad else 0)
PY
[ $? -ne 0 ] && fail=1

hr; echo "[7b] React Router RSC advisory applicability guard"
node scripts/check-react-router-rsc-exposure.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[7c] Compatibility-sensitive transitive overrides stay exact and importable."
echo "     INV-STRUCT-007: an open-ended security override may cross a module"
echo "     boundary even when the advisory is fixed; bind both manifests and"
echo "     locks, then smoke the real CommonJS consumers."
node scripts/check-override-runtime-compat.mjs --selftest && node scripts/check-override-runtime-compat.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[8] Custom semgrep invariants (.claude/semgrep/) — ratchet."
echo "     Floor: MIN_TARGETS in the ratchet — a walk delegated to a"
echo "     SUBPROCESS is invisible to the meta-gate, and a scan that covers"
echo "     nothing reports 0 findings, which reads as compliance."
echo "    These rules are named in CLAUDE.md and as check S4 in VERIFICATION.md"
echo "    but nothing ran them: the CI semgrep job passes only registry rulesets"
echo "    and ends in '|| true'. Skips cleanly if semgrep is not installed."
sh scripts/semgrep-invariants-ratchet.sh --selftest && bash scripts/semgrep-invariants-ratchet.sh
[ $? -ne 0 ] && fail=1
node scripts/check-direct-db-calls.mjs --selftest \
  && node scripts/check-direct-db-calls.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[9] Portal typecheck ratchet. The portal's own 'typecheck' script points"
echo "    at a solution tsconfig with files:[] and checks ZERO files; this"
echo "    ratchet is the real check — and until now NOTHING invoked it."
bash scripts/portal-typecheck-ratchet.sh
[ $? -ne 0 ] && fail=1

hr; echo "[10] No mutation-test stubs left in source. The audit protocol requires"
echo "     agents to temporarily GUT a fix to prove its test fails without it"
echo "     (revert -> RED -> restore). A run killed mid-check would leave a"
echo "     stubbed-out authorization function on disk — an automated security"
echo "     scan caught exactly that window today. This makes the window fatal"
echo "     instead of silent."
# Marker list widened 2026-07-25 after a killed agent left
#   if (process.env.__INERT_CHECK_REVERT__ === 'never') await assertNoConflicts(...)
# in timetable-entries.service.ts — a double-booking guard that could never run.
# The first version of this gate only matched the literal 'INERT-CHECK' and
# missed it, so the pattern (not just one spelling) is matched now: any
# double-underscore process.env flag in source is a mutation-test artefact,
# never a real config knob.
# Widened again 2026-07-27: an agent left `if (false && error instanceof
# RetryableMpesaSettlementError)` in the M-PESA WEBHOOK, disabling the branch
# that asks Safaricom to retry a settlement — a dead retry path in a payment
# handler. The previous pattern list matched only env-flag spellings, so a
# short-circuited `if (false &&` / `if (0 &&` sailed through. Any always-false
# conjunction in source is a mutation-test artefact, never real config.
# A grep over a missing tree returns nothing, which reads as PASS. Count the
# files first so an absent checkout fails loudly instead of certifying clean.
#
# R122: the count covered TWO of the four grepped roots. 8,606 healthy
# backend/portal files kept the single aggregate floor satisfied while
# apps/flutter/lib and supabase/functions were asserted stub-free with no proof
# they had ever been opened — rename either one and the gate still printed PASS
# over an `if (false && ...)` in a payment edge function. Each root now carries
# its own floor (INV-VERIFY-002), and a corpus that fails one is not scanned at
# all rather than reported clean. (The old `|| MUT_SKIP=1` set a variable no
# line ever read; require_files already sets fail=1 itself.)
MUT_BACKEND=$(find backend/src -name "*.ts" 2>/dev/null | wc -l | tr -d ' ')
MUT_PORTAL=$(find apps/portal/src \( -name "*.ts" -o -name "*.tsx" \) 2>/dev/null | wc -l | tr -d ' ')
MUT_FLUTTER=$(find apps/flutter/lib -name "*.dart" 2>/dev/null | wc -l | tr -d ' ')
MUT_EDGE=$(find supabase/functions -name "*.ts" 2>/dev/null | wc -l | tr -d ' ')
MUT_CORPUS_OK=1
require_files "mutation-stub scan (backend/src)" "$MUT_BACKEND" 3000 || MUT_CORPUS_OK=0
require_files "mutation-stub scan (apps/portal/src)" "$MUT_PORTAL" 4000 || MUT_CORPUS_OK=0
require_files "mutation-stub scan (apps/flutter/lib)" "$MUT_FLUTTER" 300 || MUT_CORPUS_OK=0
require_files "mutation-stub scan (supabase/functions)" "$MUT_EDGE" 350 || MUT_CORPUS_OK=0
if [ "$MUT_CORPUS_OK" -ne 1 ]; then
  echo "FAIL: mutation-stub corpus incomplete — a root above is missing or was"
  echo "      renamed, so its absence of matches proves nothing."
else
  STUBS=$(grep -rnE 'INERT[-_]CHECK|__INERT|process\.env\.__|if \(false( |\)|&)|if \(0 &&|&& false\)|enforcement temporarily (gutted|disabled)|MUTATION[- ]TEST STUB|TEMPORARILY DISABLED FOR TEST' \
    backend/src apps/portal/src apps/flutter/lib supabase/functions 2>/dev/null \
    | grep -vE '\.spec\.|\.test\.|_test\.' || true)
  if [ -n "$STUBS" ]; then
    echo "FAIL: mutation-test stub left in source:"; echo "$STUBS"; fail=1
  else
    echo "PASS ($MUT_BACKEND backend, $MUT_PORTAL portal, $MUT_FLUTTER flutter, $MUT_EDGE edge files scanned)"
  fi
fi

hr; echo "[11] Assertion-free spec ratchet. 2,461 blocks of the form"
echo "     try { await x(); } catch (_) {} execute code, swallow every"
echo "     exception and assert NOTHING — they inflate the 99/99/99/80 coverage"
echo "     gate while protecting nothing. Count may only go DOWN."
sh scripts/assertion-free-spec-ratchet.sh --selftest \
  && sh scripts/assertion-free-spec-ratchet.sh
[ $? -ne 0 ] && fail=1

hr; echo "[12] Edge-function (Deno) test suite. NOTHING ran these — not CI, not"
echo "     this script — so 5 of the 554 tests were red and unnoticed, including"
echo "     one asserting a table name that does not exist and one pinned to a"
echo "     renamed migration. An unrun test suite is worse than no suite: it"
echo "     reads as coverage while protecting nothing."
echo "     --no-check is required: 'deno check' fails on a pre-existing"
echo "     npm:@types/node resolution issue unrelated to any change."
if command -v deno >/dev/null 2>&1; then
  STRIPE_BEHAVIOR_OUT=$(deno test --no-lock --no-check --allow-all \
    supabase/functions/stripe-webhook/fee-settlement-idempotency_test.ts 2>&1)
  STRIPE_BEHAVIOR_STATUS=$?
  STRIPE_BEHAVIOR_PASSES=$(printf '%s\n' "$STRIPE_BEHAVIOR_OUT" \
    | grep -oE '[0-9]+ passed' | tail -1 | awk '{print $1}')
  STRIPE_BEHAVIOR_PASSES=${STRIPE_BEHAVIOR_PASSES:-0}
  if [ "$STRIPE_BEHAVIOR_STATUS" -ne 0 ] \
      || [ "$STRIPE_BEHAVIOR_PASSES" -lt 4 ]; then
    echo "FAIL: Stripe fee-settlement behavior suite (exit $STRIPE_BEHAVIOR_STATUS):"
    printf '%s\n' "$STRIPE_BEHAVIOR_OUT"
    fail=1
  else
    echo "PASS: Stripe fee-settlement behavior ($STRIPE_BEHAVIOR_PASSES tests)"
  fi

  DENO_OUT=$(deno test --no-lock --no-check --allow-all supabase/functions/ 2>&1)
  DENO_STATUS=$?
  # Gate on the real exit status, not on grepping the output — the pattern that
  # let gate [6] pass when tsc could not run at all.
  #
  # …AND on a floor. Deno discovers by the `*_test.ts` SUFFIX, so a rename or a
  # deletion silently shrinks the suite and still exits 0: the count used to be
  # interpolated into the PASS line and compared to nothing. Every sibling suite
  # gate in this file pins a minimum (Stripe >= 4 above, dangerous-bash >= 10,
  # loop-graph >= 23, migration regression >= 25); this one did not, for 201
  # test files.
  DENO_PASSES=$(printf '%s\n' "$DENO_OUT" | grep -oE '[0-9]+ passed' | tail -1 | awk '{print $1}')
  DENO_PASSES=${DENO_PASSES:-0}
  DENO_IGNORED=$(printf '%s\n' "$DENO_OUT" | grep -oE '[0-9]+ ignored' | tail -1 | awk '{print $1}')
  DENO_IGNORED=${DENO_IGNORED:-0}
  # A missing baseline used to degrade to `echo 0`, which is a floor every run
  # clears — so deleting the baseline file turned the shrink guard off without
  # turning anything red. The absence of the evidence a check depends on must be
  # fatal, not a default (INV-VERIFY-002/INV-VERIFY-010).
  if [ ! -f .deno-test-baseline ]; then
    echo "FAIL: .deno-test-baseline is missing — the edge shrink floor cannot be evaluated."
    fail=1
    DENO_FLOOR=""
  else
    DENO_FLOOR=$(tr -d '[:space:]' < .deno-test-baseline)
    case "$DENO_FLOOR" in
      ''|*[!0-9]*)
        echo "FAIL: .deno-test-baseline is not a number: '$DENO_FLOOR'"
        fail=1
        DENO_FLOOR=""
        ;;
    esac
  fi
  if [ -z "$DENO_FLOOR" ]; then DENO_FLOOR=999999; fi
  if [ "$DENO_STATUS" -ne 0 ]; then
    echo "FAIL: deno test (exit $DENO_STATUS):"
    echo "$DENO_OUT" | grep -E "FAILED|error:|AssertionError" | head -20
    fail=1
  elif [ "$DENO_PASSES" -lt "$DENO_FLOOR" ]; then
    echo "FAIL: edge suite shrank — $DENO_PASSES passed, floor $DENO_FLOOR."
    echo "      A renamed or deleted *_test.ts file leaves this run GREEN."
    echo "      If the drop is deliberate, lower .deno-test-baseline in the same commit."
    fail=1
  elif [ "$DENO_IGNORED" -gt 0 ]; then
    echo "FAIL: $DENO_IGNORED edge test(s) IGNORED — a skipped test is not a passing one:"
    printf '%s\n' "$DENO_OUT" | grep -E "ignored" | head -10
    fail=1
  else
    if [ "$DENO_PASSES" -gt "$DENO_FLOOR" ]; then
      echo "     (floor can tighten: $DENO_FLOOR -> $DENO_PASSES in .deno-test-baseline)"
    fi
    echo "PASS ($DENO_PASSES passed, floor $DENO_FLOOR)"
  fi
else
  # Same shape as the semgrep skip: acceptable on a laptop, never in CI, where a
  # "not evaluated" line is indistinguishable from a passing suite.
  if [ -n "${CI:-}" ]; then
    echo "FAIL: deno is not installed, but CI is set — the edge suite cannot be skipped in CI."
    fail=1
  else
    echo "SKIP: deno not installed locally (CI's edge-function-tests job is the gate)"
  fi
fi

hr; echo "[13] Git hooks are EXECUTABLE. Git silently ignores a hook without the"
echo "     +x bit — it prints a hint and proceeds. The exec bits were lost"
echo "     moving this checkout Windows->macOS, so .husky/pre-commit had not"
echo "     run on any commit since: that hook is the staged-secret scan (service"
echo "     -role keys, live payment keys, private-key blocks) plus the backend"
echo "     manifest/lock consistency check. A planted credential confirmed the"
echo "     hook was inert, and confirmed it blocks again after chmod +x."
sh .husky/pre-commit --selftest
[ $? -ne 0 ] && fail=1
# 2026-08-20: `[ -f "$h" ] || continue` also made ABSENCE pass. In a fresh
# clone, after `pnpm install --ignore-scripts`, or after `rm -rf .husky/_`,
# neither path exists, HOOK_BAD stays empty, and the gate certified a tree with
# NO pre-commit hook at all — i.e. the staged-secret scan not running reads
# exactly like it running clean. Presence is now mandatory.
HOOK_BAD=""
HOOK_MISSING=""
HOOKS_DIR=$(git config core.hooksPath 2>/dev/null || echo ".git/hooks")
# The tracked source of the scan, and the installed hook git will actually run.
for h in .husky/pre-commit "$HOOKS_DIR"/pre-commit; do
  if [ ! -f "$h" ]; then
    HOOK_MISSING="$HOOK_MISSING $h"
  elif [ ! -x "$h" ]; then
    HOOK_BAD="$HOOK_BAD $h"
  fi
done
if [ -n "$HOOK_MISSING" ]; then
  echo "FAIL: no pre-commit hook installed at:$HOOK_MISSING"
  echo "  The staged-secret scan is NOT running. fix: pnpm install (runs husky)"
  fail=1
elif [ -n "$HOOK_BAD" ]; then
  echo "FAIL: hook(s) present but NOT executable (git will skip them):$HOOK_BAD"
  echo "  fix: chmod +x$HOOK_BAD"
  fail=1
else echo "PASS"; fi

hr; echo "[14] No .gitignore rule can hide files inside SOURCE trees. A bare"
echo "     'reports/' rule swallowed report components and tests, leaving the"
echo "     portal unable to build from a clean checkout."
echo "     [14a] CI rule audit (works in a fresh checkout):"
# CI cannot observe an ignored file that was never committed. Feed the tracked
# source inventory through Git's own ignore matcher instead: an unanchored rule
# colliding with an existing source path would also silently hide new siblings,
# recreating the missing report components that broke clean-clone portal builds.
python3 - <<'PY'
import re
import subprocess
import sys

source_path = re.compile(
    rb"^(?:apps/[^/]+/src|backend/src|packages/[^/]+/src|supabase/functions)(?:/|$)"
)

try:
    tracked = subprocess.run(
        ["git", "ls-files", "-z"],
        check=True,
        stdout=subprocess.PIPE,
    ).stdout.split(b"\0")
    candidates = [path for path in tracked if path and source_path.match(path)]
    # PER-ROOT FLOORS. Without any floor this gate fed git check-ignore an EMPTY
    # list and printed PASS: a renamed tree (or a regex that stopped matching
    # it) reads exactly like "no rule hides a source file".
    #
    # R122: one AGGREGATE floor of 8,000 was the shape INV-VERIFY-002 forbids —
    # 5,107 portal + 3,530 backend paths satisfy it on their own, so
    # supabase/functions (442) or packages/shared/src (8) could vanish entirely
    # and this gate would still certify that no ignore rule hides them. Each
    # tree is now named and floored on its own, so a missing sibling FAILS
    # instead of being absorbed by a healthy neighbour. Counts measured
    # 2026-08-22; the floors sit just under them.
    ROOT_FLOORS = (
        (rb"apps/portal/src", 4500),
        (rb"apps/marketing/src", 20),
        (rb"backend/src", 3000),
        (rb"packages/shared/src", 5),
        (rb"supabase/functions", 350),
    )
    shortfalls = []
    for root, floor in ROOT_FLOORS:
        seen = sum(
            1
            for path in candidates
            if path == root or path.startswith(root + b"/")
        )
        if seen < floor:
            shortfalls.append(
                f"{root.decode()}: scanned only {seen} tracked paths "
                f"(floor {floor})"
            )
    if shortfalls:
        print(
            "FAIL: the ignore audit did not see a source tree it claims to "
            "cover, so its empty result is NOT a pass:"
        )
        for shortfall in shortfalls:
            print(f"  {shortfall}")
        sys.exit(1)
    result = subprocess.run(
        ["git", "check-ignore", "--no-index", "--verbose", "-z", "--stdin"],
        input=b"\0".join(candidates) + (b"\0" if candidates else b""),
        stdout=subprocess.PIPE,
    )
except (OSError, subprocess.CalledProcessError) as error:
    print(f"FAIL: could not audit .gitignore rules: {error}")
    sys.exit(1)

# git check-ignore returns 1 when no candidate is ignored; only values above 1
# mean the audit itself failed.
if result.returncode not in (0, 1):
    print(f"FAIL: git check-ignore exited {result.returncode}")
    sys.exit(1)

fields = result.stdout.split(b"\0")
if fields and fields[-1] == b"":
    fields.pop()
if len(fields) % 4:
    print("FAIL: unexpected git check-ignore --verbose output")
    sys.exit(1)

collisions = {}
for index in range(0, len(fields), 4):
    origin, line_number, pattern, path = (
        field.decode("utf-8", "surrogateescape")
        for field in fields[index : index + 4]
    )
    # Comments and blank lines never reach Git's matcher. A leading "!" is an
    # exception, while an escaped "\\!" remains a real (and unanchored) pattern.
    if not origin.endswith(".gitignore") or pattern.startswith(("!", "/")):
        continue
    collisions.setdefault((origin, line_number, pattern), path)

if collisions:
    print("FAIL: unanchored .gitignore rule(s) match tracked source paths:")
    for (origin, line_number, pattern), path in sorted(collisions.items()):
        print(f"  {origin}:{line_number}: {pattern!r} matches {path}")
    print("  Anchor repository-output rules at '/' (for example, '/reports/').")
    sys.exit(1)

print("PASS")
PY
[ $? -ne 0 ] && fail=1

echo "     [14b] LOCAL ONLY working-tree audit (useful before pushing):"
# This half catches ignored, untracked files that exist on a developer machine,
# but it is necessarily empty in CI when the ignore rule prevented checkout.
# The same absence-check floor: `git status -- <missing path>` writes to stderr
# and prints nothing, and nothing printed reads as "no ignored source file".
IGNORED_ROOTS_OK=1
for ignored_root in apps/portal/src apps/marketing/src backend/src packages/shared/src supabase/functions; do
  [ -d "$ignored_root" ] || { echo "FAIL: $ignored_root is missing — the working-tree ignore audit cannot cover it."; IGNORED_ROOTS_OK=0; fail=1; }
done
IGNORED_SRC=$(git status --porcelain --ignored \
  -- apps/*/src backend/src packages/*/src supabase/functions 2>/dev/null \
  | grep '^!!' | grep -v node_modules | sed 's/^!! //')
if [ "$IGNORED_ROOTS_OK" -ne 1 ]; then
  echo "FAIL: working-tree ignore audit corpus incomplete (see above)."
elif [ -n "$IGNORED_SRC" ]; then
  echo "FAIL: ignored path(s) inside a source tree — absent from a clean clone:"
  echo "$IGNORED_SRC" | sed 's/^/  /'
  echo "  Anchor the offending .gitignore rule (e.g. '/reports/' not 'reports/')."
  fail=1
else echo "PASS"; fi

hr; echo "[15a] Backend lint (the exact lint:ci command used by deploy CI)"
# A CI-only lint check is precisely how backend lint rot accumulated unnoticed.
# Gate on the real exit status, never grepped output: failure to start must fail.
LINT_OUT=$( cd backend && npm run lint:ci 2>&1 )
LINT_STATUS=$?
if [ "$LINT_STATUS" -ne 0 ]; then
  echo "FAIL: backend lint:ci (exit $LINT_STATUS):"
  echo "$LINT_OUT"
  fail=1
else echo "PASS"; fi

echo "     [15b] Portal lint (the exact lint:ci command used by web CI)"
# Keep the local mirror faithful to the portal workflow. Capture and check the
# real exit status so configuration, startup, warnings, and lint errors all fail.
PORTAL_LINT_OUT=$(pnpm --filter @brightpath/portal lint:ci 2>&1)
PORTAL_LINT_STATUS=$?
if [ "$PORTAL_LINT_STATUS" -ne 0 ]; then
  echo "FAIL: portal lint:ci (exit $PORTAL_LINT_STATUS):"
  echo "$PORTAL_LINT_OUT"
  fail=1
else echo "PASS"; fi

hr; echo "[16] No credentials or unguarded auth seeding in supabase/migrations."
# 2026-07-27: 20260208001000_seed_all_test_users.sql shipped 56 auth.users all
# sharing ONE password written in cleartext in its own header, every account
# email_confirmed_at=now(), including an UNSCOPED platform_admin — and it
# reached PRODUCTION, because migrations/ is the only sanctioned DB path and the
# file had no environment guard. Nothing had ever read these files: no candidate
# generator globs them, every semgrep rule is `languages: [ts]`, and
# guard-invariants.mjs classifies .sql as a doc. This gate is that missing eye.
# Same reasoning as require_files: a grep over a missing supabase/migrations
# returns nothing and reads as "no credentials", certifying a tree it never saw.
MIG_SCANNED=$(find supabase/migrations -name "*.sql" 2>/dev/null | wc -l | tr -d ' ')
require_files "migration credential scan" "$MIG_SCANNED" 100 || true
# 2026-08-20: the three chained greps that used to live here were all blind —
# line-based (so a wrapped INSERT INTO / auth.users never matched), a blanket
# `grep -viE gen_random_uuid` that discarded every seed VALUES row wholesale,
# and a `grep -v "^\s*--"` that could never fire because `grep -rn` prefixes
# each line with `file:line:`. The scanner below parses comments and strings
# instead, matches across newlines, and selftests itself before it certifies.
if ! node scripts/migration-credential-scan.mjs supabase/migrations; then
  fail=1
else echo "PASS"; fi

hr; echo "[17] All migration semantic regression suites."
# The glob automatically includes every migration test file, while the runner
# also pins the current filenames and minimum counts. Deleting, emptying, or
# failing a suite must therefore turn this all-PR gate red.
MIGRATION_GATE_OUT=$(bash scripts/run-migration-regression-gate.sh 2>&1)
MIGRATION_GATE_STATUS=$?
if [ "$MIGRATION_GATE_STATUS" -ne 0 ]; then
  printf '%s\n' "$MIGRATION_GATE_OUT"
  fail=1
else
  printf '%s\n' "$MIGRATION_GATE_OUT"
fi

# A `node --test` invocation on an EMPTIED file reports "# pass 1" and exits 0,
# so four gates below proved nothing about the file they name: deleting the
# body of scripts/lighthouse-ci.test.mjs left them printing PASS. Gates that
# already inline this shape (18, 19, 20, ...) carry their own floors; this
# helper gives the remaining four the same no-silent-shrink guard
# (INV-VERIFY-002): the run must succeed, every test must pass, and the count
# may never fall below the floor measured when the floor was set.
node_test_floor() {
  _ntf_label="$1"; _ntf_file="$2"; _ntf_floor="$3"
  _ntf_out=$(node --test --test-reporter=tap "$_ntf_file" 2>&1)
  _ntf_status=$?
  _ntf_tests=$(printf '%s\n' "$_ntf_out" | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
  _ntf_pass=$(printf '%s\n' "$_ntf_out" | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
  _ntf_tests=${_ntf_tests:-0}; _ntf_pass=${_ntf_pass:-0}
  if [ "$_ntf_status" -ne 0 ] \
      || [ "$_ntf_tests" -lt "$_ntf_floor" ] \
      || [ "$_ntf_pass" -ne "$_ntf_tests" ]; then
    echo "FAIL: $_ntf_label (exit $_ntf_status, $_ntf_pass/$_ntf_tests, floor $_ntf_floor):"
    printf '%s\n' "$_ntf_out"
    return 1
  fi
  echo "PASS ($_ntf_pass/$_ntf_tests, floor $_ntf_floor)"
  return 0
}

python_test_floor() {
  _ptf_label="$1"; _ptf_floor="$2"; shift 2
  _ptf_out=$(PYTHONDONTWRITEBYTECODE=1 python3 -m unittest "$@" 2>&1)
  _ptf_status=$?
  _ptf_tests=$(printf '%s\n' "$_ptf_out" \
    | awk '/^Ran [0-9]+ tests? in / {print $2}' | tail -1)
  _ptf_tests=${_ptf_tests:-0}
  if [ "$_ptf_status" -ne 0 ] || [ "$_ptf_tests" -lt "$_ptf_floor" ]; then
    echo "FAIL: $_ptf_label (exit $_ptf_status, $_ptf_tests tests, floor $_ptf_floor):"
    printf '%s\n' "$_ptf_out"
    return 1
  fi
  echo "PASS ($_ptf_tests tests, floor $_ptf_floor)"
  return 0
}

hr; echo "[18] PreToolUse safety-rail regression suites (dangerous-bash, god-files, invariants)."
# This hook must inspect quoted/heredoc SQL without blocking harmless prose.
# Gate both behavior and test count so the safety rail cannot silently go inert.
# R122: the other two registered PreToolUse hooks had NO test in either
# direction. god-files-guard.mjs classified paths relative to process.cwd(), so
# it exited 0 for every over-limit write in any session not started at the repo
# root (and in every worktree checkout); guard-invariants.mjs refused ordinary
# `totalPages: number` declarations while admitting `amount!: number`, the
# dominant spelling of the money field it exists to catch. A registered hook
# that nothing exercises is the same dead check as an unrun suite.
DANGEROUS_BASH_OUT=$(node --test --test-reporter=tap \
  .claude/hooks/guard-dangerous-bash.test.mjs 2>&1)
DANGEROUS_BASH_STATUS=$?
DANGEROUS_BASH_TESTS=$(printf '%s\n' "$DANGEROUS_BASH_OUT" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
DANGEROUS_BASH_PASSES=$(printf '%s\n' "$DANGEROUS_BASH_OUT" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
DANGEROUS_BASH_TESTS=${DANGEROUS_BASH_TESTS:-0}
DANGEROUS_BASH_PASSES=${DANGEROUS_BASH_PASSES:-0}
if [ "$DANGEROUS_BASH_STATUS" -ne 0 ] \
    || [ "$DANGEROUS_BASH_TESTS" -lt 10 ] \
    || [ "$DANGEROUS_BASH_PASSES" -ne "$DANGEROUS_BASH_TESTS" ]; then
  echo "FAIL: dangerous-bash regression tests (exit $DANGEROUS_BASH_STATUS):"
  printf '%s\n' "$DANGEROUS_BASH_OUT"
  fail=1
else
  echo "PASS ($DANGEROUS_BASH_PASSES/$DANGEROUS_BASH_TESTS)"
fi
node_test_floor 'god-file guard regression suite' .claude/hooks/god-files-guard.test.mjs 12
[ $? -ne 0 ] && fail=1
node_test_floor 'invariant guard regression suite' .claude/hooks/guard-invariants.test.mjs 9
[ $? -ne 0 ] && fail=1

hr; echo "[19] Offline service-worker E2E policy regression suite."
# R95 added a policy test that distinguishes a truthful skip from mandatory
# production-worker coverage, but no package script or CI gate invoked it.
# Require all three branches so deleting the fail-closed assertion cannot turn
# the check green.
OFFLINE_POLICY_OUT=$(node --test --test-reporter=tap \
  apps/portal/e2e/offline-service-worker-policy.check.ts 2>&1)
OFFLINE_POLICY_STATUS=$?
OFFLINE_POLICY_TESTS=$(printf '%s\n' "$OFFLINE_POLICY_OUT" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
OFFLINE_POLICY_PASSES=$(printf '%s\n' "$OFFLINE_POLICY_OUT" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
OFFLINE_POLICY_TESTS=${OFFLINE_POLICY_TESTS:-0}
OFFLINE_POLICY_PASSES=${OFFLINE_POLICY_PASSES:-0}
if [ "$OFFLINE_POLICY_STATUS" -ne 0 ] \
    || [ "$OFFLINE_POLICY_TESTS" -lt 3 ] \
    || [ "$OFFLINE_POLICY_PASSES" -ne "$OFFLINE_POLICY_TESTS" ]; then
  echo "FAIL: offline service-worker policy tests (exit $OFFLINE_POLICY_STATUS):"
  printf '%s\n' "$OFFLINE_POLICY_OUT"
  fail=1
else
  echo "PASS ($OFFLINE_POLICY_PASSES/$OFFLINE_POLICY_TESTS)"
fi

hr; echo "[20] Loop-graph orchestrator regression suite."
# The loop runner's resume, scope, evidence, and exclusive-lock behavior had 23
# tests but nothing required them. Gate the file and its minimum count so an
# emptied or partially disconnected suite cannot silently pass.
LOOP_GRAPH_OUT=$(node --test --test-reporter=tap \
  scripts/loop-graph/graph.test.mjs 2>&1)
LOOP_GRAPH_STATUS=$?
LOOP_GRAPH_TESTS=$(printf '%s\n' "$LOOP_GRAPH_OUT" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
LOOP_GRAPH_PASSES=$(printf '%s\n' "$LOOP_GRAPH_OUT" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
LOOP_GRAPH_TESTS=${LOOP_GRAPH_TESTS:-0}
LOOP_GRAPH_PASSES=${LOOP_GRAPH_PASSES:-0}
if [ "$LOOP_GRAPH_STATUS" -ne 0 ] \
    || [ "$LOOP_GRAPH_TESTS" -lt 23 ] \
    || [ "$LOOP_GRAPH_PASSES" -ne "$LOOP_GRAPH_TESTS" ]; then
  echo "FAIL: loop-graph regression tests (exit $LOOP_GRAPH_STATUS):"
  printf '%s\n' "$LOOP_GRAPH_OUT"
  fail=1
else
  echo "PASS ($LOOP_GRAPH_PASSES/$LOOP_GRAPH_TESTS)"
fi

hr; echo "[21] Portal Vitest discovery matches every source test file."
# The old include was rooted at src/tests/, so colocated tests under hooks/ and
# lib/ existed but no runner could see them. Compare Vitest's actual discovery
# to the filesystem inventory; this fails if the include narrows again.
node scripts/test-portal-vitest-discovery.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[22] Flutter workflow trigger and failure-propagation guards."
# This also runs in workflow-guard-tests.yml. Keep an independent invocation in
# the all-PR code-quality gate so deleting that workflow step cannot disconnect
# the guard from every required check at once.
bash scripts/test-flutter-workflow-guards.sh
[ $? -ne 0 ] && fail=1

hr; echo "[23] Shared TypeScript package typechecks and is consumed by the portal."
# A green orphan-package typecheck does not prove either web surface consumes
# the shared contract. Mutation tests keep this check fail-closed, then the live
# check requires both the authenticated API factory and RBAC bridge.
node_test_floor 'shared/portal consumption proof' scripts/check-shared-portal-consumption.test.mjs 4
[ $? -ne 0 ] && fail=1

SHARED_CONSUMPTION_OUT=$(node scripts/check-shared-portal-consumption.mjs 2>&1)
SHARED_CONSUMPTION_STATUS=$?
if [ "$SHARED_CONSUMPTION_STATUS" -ne 0 ]; then
  echo "FAIL: shared portal consumption (exit $SHARED_CONSUMPTION_STATUS):"
  printf '%s\n' "$SHARED_CONSUMPTION_OUT"
  fail=1
else
  printf '%s\n' "$SHARED_CONSUMPTION_OUT"
fi

# Capture the real compiler status too: a missing compiler is a failure, not a
# green source-code grep.
SHARED_TYPECHECK_OUT=$(pnpm --filter @brightpath/shared typecheck 2>&1)
SHARED_TYPECHECK_STATUS=$?
if [ "$SHARED_TYPECHECK_STATUS" -ne 0 ]; then
  echo "FAIL: shared package typecheck (exit $SHARED_TYPECHECK_STATUS):"
  printf '%s\n' "$SHARED_TYPECHECK_OUT"
  fail=1
else echo "PASS"; fi

hr; echo "[24] Lighthouse performance workflow is fail-closed."
# The upstream action currently discards `lhci assert`'s exit status. These
# regression tests require valid budget shape, an assertion-only follow-up
# step, a pinned CLI, and failure propagation for both assertion passes.
node_test_floor 'lighthouse workflow proof' scripts/lighthouse-ci.test.mjs 12
[ $? -ne 0 ] && fail=1

hr; echo "[25] OpenAPI freshness guard behavior."
# Prove that the gate compares against a real export, including the historical
# false-green case where a stale spec received an unrelated incidental edit.
node_test_floor 'openapi freshness proof' scripts/check-openapi-freshness.test.mjs 3
[ $? -ne 0 ] && fail=1

hr; echo "[26] OpenAPI document exactly matches a deterministic fresh export."
OPENAPI_FRESHNESS_OUT=$(node scripts/check-openapi-freshness.mjs 2>&1)
OPENAPI_FRESHNESS_STATUS=$?
if [ "$OPENAPI_FRESHNESS_STATUS" -ne 0 ]; then
  echo "FAIL: OpenAPI freshness (exit $OPENAPI_FRESHNESS_STATUS):"
  printf '%s\n' "$OPENAPI_FRESHNESS_OUT"
  fail=1
else
  printf '%s\n' "$OPENAPI_FRESHNESS_OUT"
fi

hr; echo "[27] Generated mobile Dart SDK matches the canonical OpenAPI slice."
# This is the real pinned generator + build_runner comparison, not merely a
# workflow-text guard. Capture its exit code so missing Dart/Java/network fails
# closed and the remaining gates can still report their own results.
MOBILE_SDK_OUT=$(bash scripts/mobile-dart-sdk.sh --check 2>&1)
MOBILE_SDK_STATUS=$?
if [ "$MOBILE_SDK_STATUS" -ne 0 ]; then
  echo "FAIL: mobile Dart SDK freshness (exit $MOBILE_SDK_STATUS):"
  printf '%s\n' "$MOBILE_SDK_OUT"
  fail=1
else
  printf '%s\n' "$MOBILE_SDK_OUT"
fi
LEGACY_SDK_OUT=$(
  bash packages/dart-sdk/tool/regenerate_contract_apis.sh --selftest \
    && bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check 2>&1
)
LEGACY_SDK_STATUS=$?
if [ "$LEGACY_SDK_STATUS" -ne 0 ]; then
  echo "FAIL: legacy Dart SDK contract freshness (exit $LEGACY_SDK_STATUS):"
  printf '%s\n' "$LEGACY_SDK_OUT"
  fail=1
else
  printf '%s\n' "$LEGACY_SDK_OUT"
fi
# Freshness proves the generated client matches the spec it was generated from.
# It says nothing about which URL that client actually posts to — and the one
# real (non-stub) suite in packages/dart-sdk/test/ that asserts exactly that was
# executed by NOTHING: flutter-ci.yml and gate [40] both run `flutter test` with
# working-directory apps/flutter, which never reaches a path dependency's test/
# directory, and there is no melos/Makefile/package script that does. The
# directory's README justified the gap with "until at least one file contains an
# expect() there is nothing here for CI to verify" — a precondition
# generated_contract_routing_test.dart met when it was written.
if ! command -v dart >/dev/null 2>&1; then
  echo "FAIL: dart is not on PATH, so the generated-SDK contract suite cannot run."
  echo "      A skipped check is the failure mode this file exists to prevent."
  fail=1
else
  SDK_CONTRACT_SUITE=test/generated_contract_routing_test.dart
  if [ ! -f packages/dart-sdk/.dart_tool/package_config.json ]; then
    # packages/dart-sdk/.gitignore excludes pubspec.lock, so a fresh CI checkout
    # has none to enforce; enforce it where it exists rather than pretending.
    SDK_PUB_FLAGS=""
    [ -f packages/dart-sdk/pubspec.lock ] && SDK_PUB_FLAGS="--enforce-lockfile"
    SDK_PUB_OUT=$(cd packages/dart-sdk && FLUTTER_SUPPRESS_ANALYTICS=true dart pub get $SDK_PUB_FLAGS 2>&1)
    if [ $? -ne 0 ]; then
      echo "FAIL: dart pub get in packages/dart-sdk:"
      printf '%s\n' "$SDK_PUB_OUT" | tail -20
      fail=1
    fi
  fi
  SDK_CONTRACT_OUT=$(cd packages/dart-sdk && FLUTTER_SUPPRESS_ANALYTICS=true dart test "$SDK_CONTRACT_SUITE" 2>&1)
  SDK_CONTRACT_STATUS=$?
  # `+N` is the running pass count; the last one is the total that passed.
  SDK_CONTRACT_PASSES=$(printf '%s\n' "$SDK_CONTRACT_OUT" | grep -oE "\+[0-9]+" | tail -1 | tr -d '+')
  SDK_CONTRACT_PASSES=${SDK_CONTRACT_PASSES:-0}
  if [ "$SDK_CONTRACT_STATUS" -ne 0 ] || [ "$SDK_CONTRACT_PASSES" -lt 5 ]; then
    echo "FAIL: generated Dart SDK contract routing suite (exit $SDK_CONTRACT_STATUS, $SDK_CONTRACT_PASSES passed, floor 5):"
    printf '%s\n' "$SDK_CONTRACT_OUT" | tail -30
    fail=1
  else
    echo "PASS: generated Dart SDK contract routing — $SDK_CONTRACT_PASSES tests"
  fi
fi

hr; echo "[28] Canonical backend verification receipt is fail-closed."
# Uses a fake Docker binary and temporary Git repositories. It proves live
# environment values cannot reach the canonical container and that HEAD,
# staged/unstaged tracked changes, missing Jest summaries, low coverage, and a
# failed child all invalidate the receipt. It never runs the backend suite.
node_test_floor 'canonical backend verification proof' scripts/canonical-backend-verification.test.mjs 18
[ $? -ne 0 ] && fail=1
# The receipt bound HEAD and tracked state but said NOTHING about the tree the
# suite actually imported: /app/node_modules is the persistent named volume
# bp_nm, mounted over the checkout, and nothing installed into it. A dependency
# bump was therefore never loaded, and the gate certified a tree CI never runs.
# The container now reinstalls from the lockfile whenever the volume's stamp
# does not match the checkout's fingerprint, and the receipt records it.
node_test_floor 'canonical backend dependency binding' scripts/canonical-backend-verification-deps.test.mjs 8
[ $? -ne 0 ] && fail=1

hr; echo "[29] Portal CSP is singular, Stripe-capable, and not broadly widened."
node scripts/check-portal-csp.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[30] Verification workflows are wired and fail closed."
python3 scripts/test-verification-workflow-guards.py
[ $? -ne 0 ] && fail=1

hr; echo "[31] Vendored applied DDL matches supabase/migrations."
# The cascade drift test re-derives the live cascade set from raw DDL, but the
# canonical Docker verification mounts backend/ ONLY, so supabase/migrations is
# invisible there. backend/prisma/applied-ddl.sql vendors that DDL inside the
# mount; if it goes stale the drift test silently stops seeing new cascades.
DDL_TMP=$(mktemp)
node -e "import('./scripts/vendor-applied-ddl.mjs').then(m=>{require('fs').writeFileSync(process.argv[1], m.buildAppliedDdl().text)})" "$DDL_TMP"
if ! diff -q "$DDL_TMP" backend/prisma/applied-ddl.sql >/dev/null 2>&1; then
  echo "FAIL: backend/prisma/applied-ddl.sql is stale."
  echo "      Regenerate with: node scripts/vendor-applied-ddl.mjs"
  diff "$DDL_TMP" backend/prisma/applied-ddl.sql | head -20
  fail=1
else
  echo "PASS: vendored applied DDL is current."
fi
rm -f "$DDL_TMP"
# The BASELINE half of the same evidence had no gate at all: vendor-applied-ddl
# excludes baselines from what it regenerates, so a stale
# backend/prisma/migrations/0_baseline/migration.sql could not be contradicted
# by its canonical source, which does not exist inside the backend-only mount.
# Compares the public-schema object contract the consumers actually read — the
# vendored copy legitimately carries the auth schema and generated-column
# clauses the Supabase dump does not.
node scripts/check-vendored-baseline-freshness.mjs --selftest && node scripts/check-vendored-baseline-freshness.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[32] Auth-bypass e2e spec still asserts (static guard)."
# R106: the auth-bypass loop in apps/portal/e2e/security.spec.ts did
# `if (!response) continue` when the API was unreachable, so all four probes
# skipped their expect() and Playwright reported PASS — on the production
# deploy path. The spec cannot run here (needs Chromium + a server), so a
# static check guards its shape. Requiring all four branches means deleting an
# assertion cannot turn this green. Wired here because the check shipped
# orphaned, which is the same dead-check shape it was written to prevent.
SEC_SPEC_OUT=$(node --test --test-reporter=tap \
  apps/portal/e2e/security-spec-assertions.check.ts 2>&1)
SEC_SPEC_STATUS=$?
SEC_SPEC_TESTS=$(printf '%s\n' "$SEC_SPEC_OUT" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
SEC_SPEC_PASSES=$(printf '%s\n' "$SEC_SPEC_OUT" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
SEC_SPEC_TESTS=${SEC_SPEC_TESTS:-0}
SEC_SPEC_PASSES=${SEC_SPEC_PASSES:-0}
if [ "$SEC_SPEC_STATUS" -ne 0 ] \
    || [ "$SEC_SPEC_TESTS" -lt 4 ] \
    || [ "$SEC_SPEC_PASSES" -ne "$SEC_SPEC_TESTS" ]; then
  echo "FAIL: auth-bypass e2e static guard (exit $SEC_SPEC_STATUS):"
  printf '%s\n' "$SEC_SPEC_OUT"
  fail=1
else
  echo "PASS ($SEC_SPEC_PASSES/$SEC_SPEC_TESTS)"
fi

hr; echo "[33] Portal tests may not vi.mock the module under test."
# Eight portal page suites did `vi.mock('@/pages/X', () => ({ default: stub }))`
# and then asserted on that stub, so the page never rendered — three of them
# carried a comment blaming a source bug that did not exist. A suite that
# describes its own stub cannot fail, which is the same dead-check shape as an
# unwired gate. Run the guard's own tests first (a scanner that always returns
# an empty list would otherwise report PASS forever), then the live scan, and
# require the scanned-file count so an empty walk cannot pass vacuously.
SELF_MOCK_TEST_OUT=$(node --test --test-reporter=tap \
  scripts/check-portal-self-mocks.test.mjs 2>&1)
SELF_MOCK_TEST_STATUS=$?
SELF_MOCK_TESTS=$(printf '%s\n' "$SELF_MOCK_TEST_OUT" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
SELF_MOCK_PASSES=$(printf '%s\n' "$SELF_MOCK_TEST_OUT" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
SELF_MOCK_TESTS=${SELF_MOCK_TESTS:-0}
SELF_MOCK_PASSES=${SELF_MOCK_PASSES:-0}
if [ "$SELF_MOCK_TEST_STATUS" -ne 0 ] \
    || [ "$SELF_MOCK_TESTS" -lt 18 ] \
    || [ "$SELF_MOCK_PASSES" -ne "$SELF_MOCK_TESTS" ]; then
  echo "FAIL: self-mock guard regression tests (exit $SELF_MOCK_TEST_STATUS):"
  printf '%s\n' "$SELF_MOCK_TEST_OUT"
  fail=1
else
  SELF_MOCK_OUT=$(node scripts/check-portal-self-mocks.mjs 2>&1)
  SELF_MOCK_STATUS=$?
  SELF_MOCK_SCANNED=$(printf '%s\n' "$SELF_MOCK_OUT" \
    | grep -oE 'portal test files scanned: [0-9]+' | tail -1 | grep -oE '[0-9]+$')
  SELF_MOCK_SCANNED=${SELF_MOCK_SCANNED:-0}
  if [ "$SELF_MOCK_STATUS" -ne 0 ] || [ "$SELF_MOCK_SCANNED" -lt 1500 ]; then
    echo "FAIL: portal self-mock scan (exit $SELF_MOCK_STATUS, scanned $SELF_MOCK_SCANNED):"
    printf '%s\n' "$SELF_MOCK_OUT"
    fail=1
  else
    echo "PASS ($SELF_MOCK_PASSES/$SELF_MOCK_TESTS guard tests; $SELF_MOCK_SCANNED test files clean)"
  fi
fi

hr; echo "[34] Portal vacuous-test ratchet. Gate [11] covers backend spec files"
echo "     only, for one shape, so all 2,313 portal test files were ungated —"
echo "     and portal vacuity looks different: an it() with zero assertions, or"
echo "     one whose only expect() hides inside .forEach()/if() over something"
echo "     never proved non-empty (queryAllBy* returns [], so the callback never"
echo "     runs). Count may only go DOWN. List them with:"
echo "       sh scripts/portal-vacuous-test-ratchet.sh --list"
# Prove the detector can still fire BEFORE believing its number, and require
# the fixture count: a ratchet whose detector was quietly gutted reports a
# falling count and reads as progress.
VACUOUS_SELFTEST=$(sh scripts/portal-vacuous-test-ratchet.sh --selftest 2>&1)
VACUOUS_SELFTEST_STATUS=$?
VACUOUS_CASES=$(printf '%s\n' "$VACUOUS_SELFTEST" \
  | awk '/^selftest cases:/ {print $3 + $6}' | tail -1)
VACUOUS_CASES=${VACUOUS_CASES:-0}
if [ "$VACUOUS_SELFTEST_STATUS" -ne 0 ] || [ "$VACUOUS_CASES" -lt 30 ]; then
  echo "FAIL: vacuity detector selftest (exit $VACUOUS_SELFTEST_STATUS, $VACUOUS_CASES cases):"
  printf '%s\n' "$VACUOUS_SELFTEST"
  fail=1
else
  VACUOUS_OUT=$(sh scripts/portal-vacuous-test-ratchet.sh 2>&1)
  VACUOUS_STATUS=$?
  printf '%s\n' "$VACUOUS_OUT"
  if [ "$VACUOUS_STATUS" -ne 0 ]; then
    fail=1
  else
    echo "($VACUOUS_CASES detector selftest cases green)"
  fi
fi

hr; echo "[34b] Backend vacuous-test ratchet (the residue gate [11] cannot see)."
echo "     Gate [11] ratchets try/catch-swallow blocks; gate [34] walks only"
echo "     apps/portal/src. A backend it() with NO assertion and NO swallow was"
echo "     invisible to both while still feeding the 99/99/99/80 coverage gate."
echo "     Same detector as [34], pointed at backend/src with the swallow blocks"
echo "     excluded so the number is actionable rather than a shadow of [11]."
echo "     Floors sit JUST under the measured values (1,333 files / 19,636"
echo "     parsed blocks on 2026-08-20), for the reason the ratchet documents:"
echo "     slack lets a parser regression report PASS while it is going blind."
BE_VACUOUS_OUT=$(SCAN_ROOT=backend/src TEST_SUFFIXES=.spec.ts LABEL=backend \
  EXCLUDE_CATCH_SWALLOW=1 BASELINE_FILE=backend/.vacuous-test-baseline \
  MIN_FILES=1300 MIN_BLOCKS=19000 \
  sh scripts/portal-vacuous-test-ratchet.sh 2>&1)
BE_VACUOUS_STATUS=$?
printf '%s\n' "$BE_VACUOUS_OUT"
[ "$BE_VACUOUS_STATUS" -ne 0 ] && fail=1

hr; echo "[36] Portal tests must reference the product they claim to test."
# 31 suites imported nothing but vitest and asserted on literals they had just
# written — including one that re-implemented sanitizeHTML inside the test while
# the real @/lib/input-sanitization (SecureForm, useFileUpload, bulk import) went
# untouched. Gate [33] needs a vi.mock to see a file and gate [34] needs a
# missing or tautological assertion; these had neither, so 411 green tests
# covered nothing. The checker selftests its classifier before it certifies.
node scripts/check-portal-orphan-tests.mjs apps/portal/src
[ $? -ne 0 ] && fail=1

hr; echo "[37] A role RANK is never the authorization for a record."
echo "     getRoleLevel(role) <= MAX_INVITER_LEVEL answers \"may this person"
echo "     invite someone\". Three edge functions used it to answer \"may this"
echo "     person read a child's grades\", which admits bursar/finance/professor"
echo "     /exam_officer (35), attachment_coordinator (34), industrial_liaison"
echo "     (33), games_master (32), platform_admin (5) and vendor (1). It was"
echo "     fixed in three separate rounds because each pass covered only the"
echo "     instances that had been reported — so it is enforced mechanically."
node scripts/check-role-rank-gates.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[38] A money Semgrep rule must match money as this repo spells it."
echo "     brightpath-no-parsefloat-on-money was written with \\w*, which cannot"
echo "     cross a '.' or a '[' — so parseFloat(invoice.amount), the DOMINANT"
echo "     spelling, never matched and the rule reported clean over exactly the"
echo "     code it exists to find. The ratchet counted that zero as compliance."
node scripts/check-semgrep-money-patterns.mjs --selftest \
  && node scripts/check-semgrep-money-patterns.mjs \
  && python3 scripts/check-flutter-money-scale.py --selftest \
  && python3 scripts/check-flutter-money-scale.py
[ $? -ne 0 ] && fail=1

hr; echo "[39] Portal money is never formatted without saying WHICH money."
echo "     apps/portal/src/lib/utils.ts declares formatCurrency(amount,"
echo "     currency = \"KES\"), so formatCurrency(x) stamps Kenyan shillings on"
echo "     a figure whose denomination the call site never established."
echo "     invoices.currency/payments.currency are VARCHAR(3) PER ROW, so the"
echo "     default is wrong for every non-KES tenant and every mixed ledger."
echo "     R119 fixed the four parent-home sites; a hand sweep will not hold"
echo "     the rest, because the failure is invisible on a KES tenant. Ratchet."
node scripts/check-portal-money-currency.mjs --selftest && node scripts/check-portal-money-currency.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[40] The Flutter app analyzes clean and its whole suite passes."
echo "     This script calls itself a local mirror of the CI gates, but it"
echo "     never ran flutter at all: gate [22] only checks the WORKFLOW's"
echo "     trigger/failure wiring statically and gate [4] only counts lines."
echo "     That is how 196 broken Flutter tests and an exit-1 analyze sat in"
echo "     the tree with all 39 other gates green. flutter-ci.yml would have"
echo "     caught it, but only after a push — which is exactly the gap a local"
echo "     mirror exists to close. The floor is the no-silent-shrink guard:"
echo "     a runner that dies early reports few tests, not zero."
FLUTTER_MIN_TESTS=2700
if ! command -v flutter >/dev/null 2>&1; then
  echo "FAIL: flutter is not on PATH, so this gate cannot run."
  echo "      A skipped check is the failure mode this file exists to prevent."
  echo "      Install Flutter (apps/flutter/.fvmrc pins the version) or run the"
  echo "      gates in the CI image, which installs it via subosito/flutter-action."
  fail=1
else
  FLUTTER_ANALYZE_OUT=$(cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze --no-fatal-infos 2>&1)
  if [ $? -ne 0 ]; then
    echo "FAIL: flutter analyze (errors/warnings are fatal; infos are not):"
    printf '%s\n' "$FLUTTER_ANALYZE_OUT" | grep -E "^[[:space:]]*(error|warning) " | head -40
    fail=1
  else
    echo "PASS: flutter analyze — 0 errors, 0 warnings"
  fi
  FLUTTER_TEST_OUT=$(cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test 2>&1)
  FLUTTER_TEST_STATUS=$?
  # `+N` is the running pass count; the last one is the total that passed.
  FLUTTER_PASSED=$(printf '%s\n' "$FLUTTER_TEST_OUT" | grep -oE "\+[0-9]+" | tail -1 | tr -d '+')
  FLUTTER_PASSED=${FLUTTER_PASSED:-0}
  if [ "$FLUTTER_TEST_STATUS" -ne 0 ]; then
    echo "FAIL: flutter test ($FLUTTER_PASSED passed before failing):"
    printf '%s\n' "$FLUTTER_TEST_OUT" | sed -n '/^Failing tests:/,$p' | head -40
    fail=1
  elif [ "$FLUTTER_PASSED" -lt "$FLUTTER_MIN_TESTS" ]; then
    echo "FAIL: flutter test reported only $FLUTTER_PASSED tests (floor $FLUTTER_MIN_TESTS)."
    echo "      A green run over a shrunken suite is not a pass — the runner"
    echo "      died early, or tests were deleted rather than fixed."
    fail=1
  else
    echo "PASS: flutter test — $FLUTTER_PASSED passed (floor $FLUTTER_MIN_TESTS)"
  fi
fi

hr; echo "[41] Spec-driven development: every rule is a clause, every gate"
echo "     is traceable to one. docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
echo "     is the loop's source of truth. Forty-two gates had accumulated with"
echo "     no written statement of WHICH guarantee each one protects, so a"
echo "     weakened gate was indistinguishable from a deliberately narrowed"
echo "     one, and the invariants in CLAUDE.md were violated dozens of times"
echo "     because prose in a rules file is not a check. Cited paths must be"
echo "     runner-wired checks or suite-collected tests; human agent controls"
echo "     are separately ratcheted as PROCESS rather than mechanical proof."
node scripts/check-spec-traceability.mjs --selftest && node scripts/check-spec-traceability.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[42] DTO validation bounds fit the columns they ultimately write."
echo "     INV-CONTRACT-007: @Max, @MaxLength and bounded numeric regexes"
echo "     are useful only when the accepted value fits the destination; a"
echo "     database overflow turns an actionable field-level 400 into a 500."
echo "     The explicit binding ratchet fails closed when either end moves."
node scripts/check-dto-column-bounds.mjs --selftest && node scripts/check-dto-column-bounds.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[43] Shipped code may depend only on the applied database schema."
echo "     INV-CONTRACT-008 / INV-VERIFY-011 / INV-VERIFY-023: RPC, Prisma"
echo "     delegate, raw-SQL table, and Prisma-column references resolve against"
echo "     APPLIED DDL with qualifier-independent parsers. Pending test doubles"
echo "     are labelled as undeployed; every known blocker is ratcheted."
node scripts/check-applied-schema-deps.mjs --selftest && node scripts/check-applied-schema-deps.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[44] An invokable subject needs a behavioural regression proof."
echo "     INV-VERIFY-024: reading source proves only that a guard exists and"
echo "     stays green when the guard is neutered. Exported/injectable, hard-wired"
echo "     and unexported text-only handler buckets are independently ratcheted;"
echo "     legitimate class/topology sweeps remain allowed."
node scripts/check-behavioural-proofs.mjs --selftest && node scripts/check-behavioural-proofs.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[45] Supabase edge writes must inspect the resolved error result."
echo "     INV-CONC-003: supabase-js resolves failed writes as { error }; it"
echo "     does not throw. The detector walks every deployable edge source,"
echo "     fails closed on a shrunken corpus, and is ratcheted at zero."
node_test_floor 'edge unchecked-write detector proof' scripts/scan-edge-unchecked-writes.test.mjs 14
[ $? -ne 0 ] && fail=1
node scripts/scan-edge-unchecked-writes.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[46] Whole Nest request objects use runtime-validatable DTO classes."
echo "     INV-CONTRACT-011: Record/any/interfaces disappear at runtime, so"
echo "     the global ValidationPipe cannot whitelist or validate their fields."
node scripts/check-controller-dto-bindings.mjs --selftest && node scripts/check-controller-dto-bindings.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[47] Prisma native date/money types match the applied DDL."
echo "     INV-TIME-002: schema.prisma alone cannot prove the production column"
echo "     precision/type; compare it to baseline plus vendored applied DDL."
node scripts/check-prisma-applied-native-types.mjs --selftest && node scripts/check-prisma-applied-native-types.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[48] Clean-sweep state is derived from frozen, exclusive evidence."
echo "     INV-VERIFY-026/027/028: exact lane + recovered-fleet receipts, every"
echo "     manifest-derived <=40-file angle/surface, frozen repeat identity,"
echo "     bounded detector fan-out, central finalize-under-lock, and atomic"
echo "     publication reject mutations."
python_test_floor 'masterpiece Python control-plane proofs' 43 \
  scripts/masterpiece/test_control_plane.py \
  scripts/masterpiece/test_coverage_contract.py \
  scripts/masterpiece/test_loop_learning.py \
  scripts/masterpiece/test_reachability.py \
  scripts/masterpiece/test_fix_waves.py
[ $? -ne 0 ] && fail=1
node_test_floor 'masterpiece frozen-runner mutation proof' scripts/masterpiece/run-round.test.mjs 29
[ $? -ne 0 ] && fail=1
python3 scripts/masterpiece/loop.py --self-test
[ $? -ne 0 ] && fail=1

hr; echo "[49] New web styling uses MUI sx/styled; Tailwind debt only shrinks."
echo "     INV-STRUCT-008: an existing utility initializer is grandfathered"
echo "     only at its exact path and normalized shape. Moving it into a new"
echo "     component is new Tailwind code even when the total count is flat."
node scripts/check-web-mui-only.mjs --selftest && node scripts/check-web-mui-only.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[50] Async Flutter tests wait for causes, not scheduler-turn counts."
echo "     INV-VERIFY-029: a fixed number of event-loop turns is load-dependent;"
echo "     causal waits remain bounded by a real elapsed-time deadline."
node scripts/check-flutter-async-test-waits.mjs --selftest && node scripts/check-flutter-async-test-waits.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[35] Every tree-walking gate asserts it scanned something."
# Enforced mechanically because fixing it by sweep failed three times: gates
# 1/2/4, then 3 + the backend ratchet, then 5/10/16 — each pass covered the
# reported instances rather than all of them. A find/grep over a missing tree
# returns nothing, and nothing found reads as nothing wrong.
node scripts/check-gate-floors.mjs
[ $? -ne 0 ] && fail=1

hr
if [ "$fail" -ne 0 ]; then echo "GATES: FAILED"; exit 1; else echo "GATES: ALL PASS"; fi
