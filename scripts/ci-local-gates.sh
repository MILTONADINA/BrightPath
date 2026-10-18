#!/usr/bin/env bash
# Local mirror of the CI gates that have been failing — run this and get it
# fully green BEFORE pushing. Mirrors the exact find/awk/scan commands from
# .github/workflows/{code-quality-gates,flutter-ci}.yml so local == CI.
# Usage: bash scripts/ci-local-gates.sh   (run from repo root)
set -uo pipefail
cd "$(dirname "$0")/.."
fail=0
hr(){ echo "------------------------------------------------------------"; }

# The v3 manifest is committed only after GREEN, so RED cannot read it. Select
# one immutable graph proof test from the exact PR base -> checked-out head
# diff. The same entry point is used by hosted CI and the local mirror.
if [ "$#" -gt 0 ] && [ "$1" != '--graph-proof-only' ]; then
  echo "FAIL: unknown Local gates argument"; exit 1
fi
if [ "$#" -gt 1 ]; then echo "FAIL: too many Local gates arguments"; exit 1; fi
hr; echo "[graph proof] One source-bound graph unittest case"
python3 - <<'PY'
import os
import re
import subprocess
import sys

RECEIPT = 'BRIGHTPATH-GRAPH-PROOF/v1'
SHA = re.compile(r'[0-9a-f]{40}\Z')
PROOF = re.compile(r'scripts/masterpiece/test_[A-Za-z0-9_]+\.py\Z')
MARKER = '# BRIGHTPATH-GRAPH-PROOF-TEST: '
MAX_OUTPUT = 2_000_000

def fail(message):
    print(f'FAIL: graph proof: {message}', flush=True)
    raise SystemExit(1)

def git(*args):
    result = subprocess.run(['git', *args], stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=False)
    if result.returncode:
        fail(f'git {args[0]} failed: {result.stderr.decode(errors="replace").strip()}')
    return result.stdout

base = os.environ.get('GRAPH_PROOF_BASE_SHA', '')
head = os.environ.get('GRAPH_PROOF_HEAD_SHA', '')
if not base and not head:
    if os.environ.get('GITHUB_EVENT_NAME') == 'pull_request':
        fail('pull_request source SHAs are absent')
    print('SKIP: exact PR base/head SHAs not supplied; local graph proof unobserved')
    raise SystemExit(0)
if not SHA.fullmatch(base) or not SHA.fullmatch(head):
    fail('base/head must be exact lowercase 40-hex commit SHAs')
if git('rev-parse', 'HEAD').decode().strip() != head:
    fail('checked-out HEAD differs from the event-bound PR head')
git('cat-file', '-e', f'{base}^{{commit}}')
git('cat-file', '-e', f'{head}^{{commit}}')

changed = [os.fsdecode(item) for item in
           git('diff', '--name-only', '-z', base, head, '--', 'scripts/masterpiece/').split(b'\0') if item]
if not changed:
    print('SKIP: no scripts/masterpiece/ change in exact PR diff')
    raise SystemExit(0)
tests = [item for item in changed if PROOF.fullmatch(item)]
if len(tests) != 1:
    fail(f'exactly one changed scripts/masterpiece/test_*.py is required; found {len(tests)}')
path = tests[0]
entry = git('ls-tree', '-z', head, '--', path).rstrip(b'\0')
match = re.fullmatch(rb'(100644|100755) blob ([0-9a-f]{40})\t([^\0]+)', entry)
if not match or os.fsdecode(match.group(3)) != path:
    fail('selected proof is not one regular tracked Python test at PR head')
blob = match.group(2).decode()
if os.path.islink(path) or not os.path.isfile(path) or git('hash-object', '--', path).decode().strip() != blob:
    fail('selected proof file differs from its exact head blob')
with open(path, encoding='utf-8') as source:
    markers = [line.rstrip('\n') for line in source if line.startswith(MARKER)]
if len(markers) != 1:
    fail('selected proof must declare exactly one graph proof test ID')
test_id = markers[0][len(MARKER):]
module = path[:-3].replace('/', '.')
if not re.fullmatch(re.escape(module) + r'\.[A-Za-z_][A-Za-z0-9_]*\.test_[A-Za-z0-9_]+', test_id):
    fail('declared test ID must name one unittest case in the selected proof file')

# Ordinary test output does not decide the result: a fixed harness records
# unittest fields and captures Python-level output separately. This is not a
# sandbox for arbitrary Python; the immutable pre-RED test and independent
# graph-owner review remain the trust boundary.
HARNESS = r'''
import contextlib
import importlib
import io
import json
import sys
import unittest

RUN = unittest.TestCase.run
RESULT = unittest.TestResult
module_name, class_name, method_name = sys.argv[1].rsplit('.', 2)

class Capture(io.StringIO):
    def write(self, value):
        if self.tell() + len(value) > 500_000:
            raise RuntimeError('graph proof output exceeds 500 KB')
        return super().write(value)

capture = Capture()
invoked = [0]
with contextlib.redirect_stdout(capture), contextlib.redirect_stderr(capture):
    module = importlib.import_module(module_name)
    case_type = getattr(module, class_name)
    if not isinstance(case_type, type) or not issubclass(case_type, unittest.TestCase):
        raise TypeError('selected graph proof class is not a unittest.TestCase')
    case = case_type(method_name)
    original = getattr(case, method_name)
    if not callable(original):
        raise TypeError('selected graph proof method is not callable')
    def selected_case(*args, **kwargs):
        invoked[0] += 1
        return original(*args, **kwargs)
    for marker in ('__unittest_skip__', '__unittest_skip_why__', '__unittest_expecting_failure__'):
        if hasattr(original, marker):
            setattr(selected_case, marker, getattr(original, marker))
    setattr(case, method_name, selected_case)
    result = RESULT()
    RUN(case, result)

report = {
    'protocol': 'BRIGHTPATH-GRAPH-RESULT/v1',
    'test': sys.argv[1],
    'run': result.testsRun,
    'invoked': invoked[0],
    'failures': len(result.failures),
    'errors': len(result.errors),
    'skipped': len(result.skipped),
    'expected_failures': len(result.expectedFailures),
    'unexpected_successes': len(result.unexpectedSuccesses),
    'output': capture.getvalue(),
}
sys.stdout.write(json.dumps(report, separators=(',', ':')))
'''
child = subprocess.Popen([sys.executable, '-B', '-c', HARNESS, test_id],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
chunks = []
size = 0
while True:
    chunk = child.stdout.read(65536)
    if not chunk:
        break
    size += len(chunk)
    if size > MAX_OUTPUT:
        child.kill()
        child.wait()
        fail('selected test output exceeds the 2 MB bound')
    chunks.append(chunk)
status = child.wait()
raw = b''.join(chunks).decode(errors='replace')
if status:
    fail(f'controlled unittest harness failed (exit {status})')
try:
    import json
    report = json.loads(raw)
except (ValueError, UnicodeError):
    fail('controlled unittest harness did not emit one exact result')
if not isinstance(report, dict) or set(report) != {'protocol', 'test', 'run', 'invoked', 'failures', 'errors',
                   'skipped', 'expected_failures', 'unexpected_successes', 'output'} or \
        report['protocol'] != 'BRIGHTPATH-GRAPH-RESULT/v1' or report['test'] != test_id or \
        not all(type(report[key]) is int and report[key] >= 0 for key in
                ('run', 'invoked', 'failures', 'errors', 'skipped',
                 'expected_failures', 'unexpected_successes')) or \
        type(report['output']) is not str:
    fail('controlled unittest result has invalid shape or selected test')
if RECEIPT in report['output']:
    fail('selected test attempted to emit a reserved gate receipt')
if report['run'] != 1 or report['invoked'] != 1 or report['errors'] or \
        report['skipped'] or report['expected_failures'] or report['unexpected_successes'] or \
        report['failures'] not in (0, 1):
    fail('selected unittest did not execute exactly one ordinary unittest case')
print(report['output'], end='' if report['output'].endswith('\n') else '\n', flush=True)
result = 'PASS' if report['failures'] == 0 else 'FAIL'
print(f'{RECEIPT} path={path} test={test_id} blob={blob} base={base} head={head} result={result}', flush=True)
if result == 'FAIL':
    raise SystemExit(1)
PY
[ $? -ne 0 ] && fail=1
if [ "${1:-}" = '--graph-proof-only' ]; then exit "$fail"; fi

hr; echo "[1] Backend services <=200 lines"
over=$(find backend/src -name "*.service.ts" -not -name "*.spec.ts" -exec wc -l {} \; | awk '$1 > 200 {print}')
if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS"; fi

hr; echo "[2] Backend controllers <=150 lines"
over=$(find backend/src -name "*.controller.ts" -not -name "*.spec.ts" -exec wc -l {} \; | awk '$1 > 150 {print}')
if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS"; fi

hr; echo "[3] Portal files <=300 lines"
skip_list="types/database.types.ts|integrations/supabase/types.ts|lib/rbac/roles.ts|lib/rbac-constants.ts|lib/i18n-error-messages.ts|lib/constants/countries.ts|types/database.ts|types/common.ts|types/models/index.ts|lib/features/featureRegistry.ts|lib/features/planMatrix.ts|lib/error-messages.ts|lib/templates/csv-templates.ts"
over=$(find apps/portal/src \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" ! -name "*.spec.*" ! -path "*/tests/*" -exec wc -l {} \; | awk '$1 > 300 {print}' | grep -Ev "$skip_list")
if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS"; fi

hr; echo "[4] Flutter lib <=200 lines"
over=$(find apps/flutter/lib -name "*.dart" ! -name "*.g.dart" ! -name "*.freezed.dart" ! -path "apps/flutter/lib/l10n/app_localizations*" -exec wc -l {} \; | awk '$1 > 200 {print}')
if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS"; fi

hr; echo "[5] No unbounded findMany (honors prisma-scan-allow-unbounded marker)"
python3 - <<'PY'
import os,re,sys
def fmb(s,i):
    d=1;i+=1
    while i<len(s) and d>0:
        c=s[i]; d+= 1 if c=='{' else -1 if c=='}' else 0; i+=1
    return i-1 if d==0 else -1
v=[]
for r,_,fs in os.walk('backend/src'):
    for f in fs:
        if not f.endswith('.ts') or f.endswith(('.spec.ts','.test.ts')): continue
        p=os.path.join(r,f); c=open(p,encoding='utf-8',errors='replace').read()
        for m in re.finditer(r'\.findMany\(\s*\{',c):
            be=fmb(c,m.end()-1)
            if be==-1: continue
            body=c[m.end()-1:be+1]
            if 'prisma-scan-allow-unbounded' in body: continue
            if not re.search(r'\btake\b\s*[:,}]',body): v.append(f"{p}:{c[:m.start()].count(chr(10))+1}")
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

hr; echo "[8] Custom semgrep invariants (.claude/semgrep/) — ratchet."
echo "    These rules are named in CLAUDE.md and as check S4 in VERIFICATION.md"
echo "    but nothing ran them: the CI semgrep job passes only registry rulesets"
echo "    and ends in '|| true'. Skips cleanly if semgrep is not installed."
bash scripts/semgrep-invariants-ratchet.sh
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
STUBS=$(grep -rnE 'INERT[-_]CHECK|__INERT|process\.env\.__|if \(false( |\)|&)|if \(0 &&|&& false\)|enforcement temporarily (gutted|disabled)|MUTATION[- ]TEST STUB|TEMPORARILY DISABLED FOR TEST' \
  backend/src apps/portal/src apps/flutter/lib supabase/functions 2>/dev/null \
  | grep -vE '\.spec\.|\.test\.|_test\.' || true)
if [ -n "$STUBS" ]; then
  echo "FAIL: mutation-test stub left in source:"; echo "$STUBS"; fail=1
else echo "PASS"; fi

hr; echo "[11] Assertion-free spec ratchet. 2,461 blocks of the form"
echo "     try { await x(); } catch (_) {} execute code, swallow every"
echo "     exception and assert NOTHING — they inflate the 99/99/99/80 coverage"
echo "     gate while protecting nothing. Count may only go DOWN."
sh scripts/assertion-free-spec-ratchet.sh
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
  if [ "$DENO_STATUS" -ne 0 ]; then
    echo "FAIL: deno test (exit $DENO_STATUS):"
    echo "$DENO_OUT" | grep -E "FAILED|error:|AssertionError" | head -20
    fail=1
  else
    echo "PASS ($(echo "$DENO_OUT" | grep -oE '[0-9]+ passed' | tail -1))"
  fi
else
  echo "SKIP: deno not installed locally (CI's edge-function-tests job is the gate)"
fi

hr; echo "[13] Git hooks are EXECUTABLE. Git silently ignores a hook without the"
echo "     +x bit — it prints a hint and proceeds. The exec bits were lost"
echo "     moving this checkout Windows->macOS, so .husky/pre-commit had not"
echo "     run on any commit since: that hook is the staged-secret scan (service"
echo "     -role keys, live payment keys, private-key blocks) plus the backend"
echo "     manifest/lock consistency check. A planted credential confirmed the"
echo "     hook was inert, and confirmed it blocks again after chmod +x."
HOOK_BAD=""
HOOKS_DIR=$(git config core.hooksPath 2>/dev/null || echo ".git/hooks")
for h in .husky/pre-commit "$HOOKS_DIR"/pre-commit; do
  [ -f "$h" ] || continue
  [ -x "$h" ] || HOOK_BAD="$HOOK_BAD $h"
done
if [ -n "$HOOK_BAD" ]; then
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
IGNORED_SRC=$(git status --porcelain --ignored \
  -- apps/*/src backend/src packages/*/src supabase/functions 2>/dev/null \
  | grep '^!!' | grep -v node_modules | sed 's/^!! //')
if [ -n "$IGNORED_SRC" ]; then
  echo "FAIL: ignored path(s) inside a source tree — absent from a clean clone:"
  echo "$IGNORED_SRC" | sed 's/^/  /'
  echo "  Anchor the offending .gitignore rule (e.g. '/reports/' not 'reports/')."
  fail=1
else echo "PASS"; fi

hr; echo "[15] Backend lint (the exact lint:ci command used by deploy CI)"
# A CI-only lint check is precisely how backend lint rot accumulated unnoticed.
# Gate on the real exit status, never grepped output: failure to start must fail.
LINT_OUT=$( cd backend && NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=4096" npm run lint:ci 2>&1 )
LINT_STATUS=$?
if [ "$LINT_STATUS" -ne 0 ]; then
  echo "FAIL: backend lint:ci (exit $LINT_STATUS):"
  echo "$LINT_OUT"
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
CRED_HITS=$(grep -rniE \
  "crypt\([\"'][^\"']+[\"']|password[[:space:]]*=[[:space:]]*[\"'][^\"']+[\"']|encrypted_password[[:space:]]*,?[[:space:]]*[\"'][^\"']{6,}[\"']" \
  supabase/migrations/ 2>/dev/null | grep -v "^\s*--" | grep -viE "justified:|gen_random_uuid|:'[a-z_]+'" || true)
AUTH_SEED=$(grep -rlniE "INSERT[[:space:]]+INTO[[:space:]]+auth\.users" supabase/migrations/ 2>/dev/null || true)
if [ -n "$CRED_HITS" ]; then
  echo "FAIL: credential literal in a migration — migrations RUN IN PRODUCTION:"
  echo "$CRED_HITS" | head -10 | sed 's/^/  /'
  echo "  Move seeds to scripts/dev-seed/ and pass secrets as psql variables."
  fail=1
elif [ -n "$AUTH_SEED" ]; then
  echo "FAIL: migration writes auth.users directly — this creates real logins in prod:"
  echo "$AUTH_SEED" | sed 's/^/  /'
  fail=1
else echo "PASS"; fi

hr; echo "[17] R93/R96 migration semantic regression suite (seven PGlite tests)."
# These assertions existed but no local gate or CI job invoked them. Use TAP and
# require the expected minimum count as well as exit 0: an emptied test file is
# another false green, not a passing migration gate.
MIGRATION_OUT=$(node --test --test-reporter=tap \
  supabase/migrations/tests/r93_migrations.test.mjs 2>&1)
MIGRATION_STATUS=$?
MIGRATION_TESTS=$(printf '%s\n' "$MIGRATION_OUT" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
MIGRATION_PASSES=$(printf '%s\n' "$MIGRATION_OUT" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
MIGRATION_TESTS=${MIGRATION_TESTS:-0}
MIGRATION_PASSES=${MIGRATION_PASSES:-0}
if [ "$MIGRATION_STATUS" -ne 0 ] \
    || [ "$MIGRATION_TESTS" -lt 7 ] \
    || [ "$MIGRATION_PASSES" -ne "$MIGRATION_TESTS" ]; then
  echo "FAIL: R93/R96 migration regression tests (exit $MIGRATION_STATUS):"
  printf '%s\n' "$MIGRATION_OUT"
  fail=1
else
  echo "PASS ($MIGRATION_PASSES/$MIGRATION_TESTS)"
fi

hr; echo "[18] Dangerous-bash safety-rail regression suite."
# This hook must inspect quoted/heredoc SQL without blocking harmless prose.
# Gate both behavior and test count so the safety rail cannot silently go inert.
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
node --test --test-reporter=tap scripts/check-shared-portal-consumption.test.mjs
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
node --test --test-reporter=tap scripts/lighthouse-ci.test.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[25] OpenAPI freshness guard behavior."
# Prove that the gate compares against a real export, including the historical
# false-green case where a stale spec received an unrelated incidental edit.
node --test --test-reporter=tap scripts/check-openapi-freshness.test.mjs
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

hr; echo "[28] Canonical backend verification receipt is fail-closed."
# Uses a fake Docker binary and temporary Git repositories. It proves live
# environment values cannot reach the canonical container and that HEAD,
# staged/unstaged tracked changes, missing Jest summaries, low coverage, and a
# failed child all invalidate the receipt. It never runs the backend suite.
node --test scripts/canonical-backend-verification.test.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[29] Migrations rebuild the schema from empty and match Prisma (INV-DATA-001)."
# First the Docker-free specs: the drift diff (every mutation kind incl. @ignore) and
# the replay script's fail-closed paths (dead daemon, failed stop, empty/partial log).
node --test --test-reporter=tap scripts/prisma-schema-drift.test.mjs scripts/prisma-schema-drift-attrs.test.mjs scripts/check-migration-replay.test.mjs scripts/migration-replay-known-lists.test.mjs
[ $? -ne 0 ] && fail=1
# Then the real replay. Needs a running Docker daemon + backend deps. A dead daemon
# exits 2 and FAILS the gate: an empty replay log must never read as green. Leaves
# the local stack stopped.
bash scripts/check-migration-replay.sh --selftest
[ $? -ne 0 ] && fail=1

hr
if [ "$fail" -ne 0 ]; then echo "GATES: FAILED"; exit 1; else echo "GATES: ALL PASS"; fi
