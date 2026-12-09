# Final-tip gate execution plan — source 5ffa0132fd

## Scope, source and verdict

Roadmap items 49 and 15: command/dependency/evidence inventory preparation for
G0.3/G6.1 is delivered. Neither row is marked MET/PASS. No preflight, register,
lifecycle state or requirement is changed. Final gate execution is NOT CLOSED.
This is an offline source census, not a CI run.

Source H: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`; comparison base:
`90e4486ce5910a626469a340c0a0df69f73ee9b4`. The later evidence commit advances
HEAD; H is the inspected product/gate source, not a receipt for that later
commit. Rebind inventory/evidence to the actual integrated candidate before
closure.

Inventory: 105 unique banners including graph proof, [14a], [14b], [15b]. No
literal [15] or [61] banner; lint is [15a]/[15b]. Preserve source execution
order rather than sorting labels. Comparison: 188 changed paths, 16590
insertions, 791 deletions; these are Git counts, not test counts.

Every gate and child in this file: last source-bound execution verdict
UNOBSERVED at H; exit NOT_RUN; test files executed 0; test cases executed 0;
test totals/pass/fail/skip/coverage UNMEASURED. Only
inventory/diff/document-consistency commands run. No Docker, network, database,
migration apply, provider, production build, signing or hosted write. Runtime
availability unknown, not diagnosed absent.

## Evidence semantics

Reviewed historical survey: `docs/evidence/gates-receipt-blockers-20261130.md`,
latest path commit `10d52721a0616b17d4c711d8fc935c398bd32b2d`, names
base62479e1f99/carried d9b3e9b269 and extracted-block runs. Its labels below are
HISTORY ONLY, not reusable source-bound verdicts: no raw receipt binding those
runs to H was validated. No older count/result is imported as current; no child
verdict inferred from a parent. Later component engineering notes do not
establish a later complete-gate result. Repository evidence reviewed only;
external worker logs/host receipts not searched.

Each banner retains its exact executable source, including nested commands,
env/floors/branches/exit checks and helpers. Each listed command-site child
inherits the parent prerequisites and unknowns and independently has verdict
UNOBSERVED, exit NOT_RUN, count UNMEASURED. The site list is static navigation,
not a semantic test denominator. Conditional commands are not asserted executed.
Test cases within a suite are not individually gates. Expanded wrapper children
follow.

Global prerequisites: exact checkout/installed locked dependencies; no
reinstall. Preserve all thresholds/baselines. Future runs cap Jest/Vitest3 and
Playwright2. Current [21]/[32]/[84] do not all state worker flags, so the
literal whole mirror is not safe under tonight worker rules; do not weaken it.
[93] caps at2 but selects a bare Jest name; resolve exact path for a permitted
focused run. Prepared backend tslib NODE_PATH may be needed. Transpile-only unit
tests do not establish compilation.

## Execution ordering and handoff

1. Integrator freezes actual candidate/source/index/untracked inputs; records
   real PR base/head for graph proof and merge-base inputs for
   migration/mutation gates. This census does not silently change their base.
2. Supply toolchains/dependencies/resources/approved ephemeral output locations.
   Static scans may be independent; serialize expensive
   builds/ESLint/Flutter/Vitest/browser work on the shared host. Preserve
   selftest-before-live, floors and each child exit.
3. Build/generate before consumers [6]/[26]/[27]/[32]/[40]/[66]; no stale
   dist/.next/ignored generated parts. [21] needs every portal shard and both
   marketing/PWA-disabled legs. [17] needs portable/PGlite and real PostgreSQL
   components.
4. Separately authorize Docker/network/source-output writes. [60] owns the
   shared Supabase stack lock/destructive local replay. [17]/[71] own isolated
   disposable PostgreSQL containers, not permission to reset the shared stack.
   Do not invoke tonight.
5. Canonical backend `node scripts/canonical-backend-verification.mjs run`, then
   `check` after edits/commit supplies suite/coverage. [28] fixtures are not
   that receipt. Local mirror entrypoint: `bash scripts/ci-local-gates.sh`;
   retained local receipt: `node scripts/ci-local-gates-receipt.mjs run` then
   `check`, requiring clean unchanged HEAD/tree/script/log. None run here.
   Retain complete outputs, child exit/count/floor/skip allocation, exact
   source/tools/artifacts. Expected mutation rejection is not ordinary PASS.
6. Independently review full candidate diff, reconcile changed bound inputs,
   then governed row updates. G0.3 command rehearsal, G6.1 battery and
   final-tree receipts remain open; no release/convergence claim follows.

## Corrected prerequisites and non-equivalences

The old survey Needs column is heuristic, not reused.
[4]/[10]/[22]/[38]/[44]/[50]/[58]/[85] read Flutter source without invoking
Flutter. [31] static DDL, not Docker; [19]/[19b] policy/config, not browser;
[39] no Deno; [81] Trivy, not Docker. Conversely [17]/[71] include mandatory
Docker/PostgreSQL, not just PGlite/static checks. [77] real network audit; [79]
package tooling acquisition; [12] fresh Deno cache; [27] npx/pub/generation:
warm workspace alone does not prove offline viability.

[32] prose says [40] separately builds a PWA-enabled worker. Actual [40] only
Flutter generation/analyze/test; [21] PWA-disabled suite. Enabled-worker runtime
coverage is UNKNOWN, not inferred. No out-of-scope implementation correction.
[83] workflow-transition floor lacks immediate exit capture before the next
auth-template floor; require independent child exit rather than infer from
aggregate. [6] catalogue floor9/[66] floor12 invoke the same suite; both
invocations retained.

## Current banners and command children

Exact prelude lines1–35:

```text
#!/usr/bin/env bash
# Local mirror of the CI gates that have been failing — run this and get it
# fully green BEFORE pushing. Mirrors the exact find/awk/scan commands from
# .github/workflows/{code-quality-gates,flutter-ci}.yml so local == CI.
# Usage: bash scripts/ci-local-gates.sh   (run from repo root)
set -uo pipefail
cd "$(dirname "$0")/.."
# Every Python child inherits this before the first source-tree gate runs.
# Otherwise imported gate modules create ignored __pycache__ directories under
# scripts/, and gate [14b] correctly rejects the runner's own generated files.
export PYTHONDONTWRITEBYTECODE=1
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
# The v3 manifest is committed only after GREEN, so RED cannot read it. Select
# one immutable graph proof test from the exact PR base -> checked-out head
# diff. The same entry point is used by hosted CI and the local mirror.
if [ "$#" -gt 0 ] && [ "$1" != '--graph-proof-only' ]; then
  echo "FAIL: unknown Local gates argument"; exit 1
fi
if [ "$#" -gt 1 ]; then echo "FAIL: too many Local gates arguments"; exit 1; fi
```

### [graph proof] One source-bound graph unittest case

Source: `scripts/ci-local-gates.sh:36-224` at H.

Prerequisites: GRAPH: Python 3/Git, exact 40-hex GRAPH_PROOF_BASE_SHA/HEAD_SHA,
checked-out head equality, one changed graph test when scripts/masterpiece
changes.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. No per-label result in reviewed survey; no source-bound H run
located.

Unknowns: Missing local SHAs or no graph change yields SKIP, not executed graph
proof. No PR event-bound test supplied here.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L37, L207, L209.

<!-- source-gate:graph proof:36:224 -->

```text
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


# A `node --test` invocation on an EMPTIED file reports "# pass 1" and exits 0,
# so a green exit status alone cannot prove that the named suite still exists.
# Define this before the first gate that calls it: shell functions do not become
# available until execution reaches their declaration.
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

```

### [1] Backend services <=200 lines

Source: `scripts/ci-local-gates.sh:225-231` at H.

Prerequisites: SHELL: complete source roots, find/wc/awk and independent file
floors.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L16: `PASS`; not reusable for H.

Unknowns: File counts and over-limit results unmeasured. Flutter SDK is not
needed for [4].

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
parent heading; see nested banners.

<!-- source-gate:1:225:231 -->

```text
hr; echo "[1] Backend services <=200 lines"
svc_count=$(find backend/src -name "*.service.ts" -not -name "*.spec.ts" | wc -l | tr -d ' ')
over=$(find backend/src -name "*.service.ts" -not -name "*.spec.ts" -exec wc -l {} \; | awk '$1 > 200 {print}')
if require_files "backend services" "$svc_count" 200; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($svc_count files)"; fi
fi

```

### [2] Nest @Controller route owners <=150 lines (semantic, not filename-based)

Source: `scripts/ci-local-gates.sh:232-240` at H.

Prerequisites: STATIC: Python 3/parser dependencies, backend corpus floors; Node
for [5] fixture.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L17: `PASS`; not reusable for H.

Unknowns: Inline scanner, shared parser selftest/live scan and fixture are
separate unobserved legs.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L236.

<!-- source-gate:2:232:240 -->

```text
hr; echo "[2] Nest @Controller route owners <=150 lines (semantic, not filename-based)"
# A live controller can sit in gateway/helper-shaped files. Delegate to the
# mutation-tested parser shared with the required code-quality workflow; a
# `find '*.controller.ts'` walk would silently omit those route owners.
GOD_FILE_OUT=$(python3 scripts/code-quality-subgates.py god-files 2>&1)
GOD_FILE_STATUS=$?
printf '%s\n' "$GOD_FILE_OUT"
[ "$GOD_FILE_STATUS" -ne 0 ] && fail=1

```

### [3] Portal files <=300 lines

Source: `scripts/ci-local-gates.sh:241-255` at H.

Prerequisites: SHELL: complete source roots, find/wc/awk and independent file
floors.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L18: `PASS`; not reusable for H.

Unknowns: File counts and over-limit results unmeasured. Flutter SDK is not
needed for [4].

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
parent heading; see nested banners.

<!-- source-gate:3:241:255 -->

```text
hr; echo "[3] Portal files <=300 lines"
portal_count=$(find apps/portal/src -type f \
  ! -name "*.test.*" ! -name "*.spec.*" ! -path "*/tests/*" \
  ! -path "apps/portal/src/types/database.types.ts" \
  ! -path "apps/portal/src/integrations/supabase/types.ts" \
  | wc -l | tr -d ' ')
over=$(find apps/portal/src -type f \
  ! -name "*.test.*" ! -name "*.spec.*" ! -path "*/tests/*" \
  ! -path "apps/portal/src/types/database.types.ts" \
  ! -path "apps/portal/src/integrations/supabase/types.ts" \
  -exec wc -l {} \; | awk '$1 > 300 {print}')
if require_files "portal src" "$portal_count" 500; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($portal_count files)"; fi
fi

```

### [4] Flutter lib <=200 lines

Source: `scripts/ci-local-gates.sh:256-266` at H.

Prerequisites: SHELL: complete source roots, find/wc/awk and independent file
floors.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L19: `NOT RUN`; not reusable for H.

Unknowns: File counts and over-limit results unmeasured. Flutter SDK is not
needed for [4].

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
parent heading; see nested banners.

<!-- source-gate:4:256:266 -->

```text
hr; echo "[4] Flutter lib <=200 lines"
flutter_count=$(find apps/flutter/lib -type f \
  ! -name "*.g.dart" ! -path "apps/flutter/lib/l10n/app_localizations*" \
  | wc -l | tr -d ' ')
over=$(find apps/flutter/lib -type f \
  ! -name "*.g.dart" ! -path "apps/flutter/lib/l10n/app_localizations*" \
  -exec wc -l {} \; | awk '$1 > 200 {print}')
if require_files "flutter lib" "$flutter_count" 200; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($flutter_count files)"; fi
fi

```

### [5] No unbounded findMany (honors prisma-scan-allow-unbounded marker)

Source: `scripts/ci-local-gates.sh:267-315` at H.

Prerequisites: STATIC: Python 3/parser dependencies, backend corpus floors; Node
for [5] fixture.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L20: `NOT RUN`; not reusable for H.

Unknowns: Inline scanner, shared parser selftest/live scan and fixture are
separate unobserved legs.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L268, L310, L311, L313.

<!-- source-gate:5:267:315 -->

```text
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
# The shared parser covers every call spelling, including `findMany()` and
# variable/spread arguments that the legacy inline literal scanner cannot see.
# INV-VERIFY-001: its hostile/clean case table runs first, so the detector is
# observed failing before its PASS certifies the real backend tree.
python3 scripts/code-quality-subgates.py unbounded-queries --selftest && \
  python3 scripts/code-quality-subgates.py unbounded-queries
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 unbounded queries fixture' scripts/g62-unbounded.test.mjs 1
[ $? -ne 0 ] && fail=1

```

### [5a] Capped reads may not masquerade as complete results.

Source: `scripts/ci-local-gates.sh:316-323` at H.

Prerequisites: STATIC: Node/workspace deps, committed source/manifests/locks and
fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L21: `NOT RUN`; not reusable for H.

Unknowns: Hostile/clean selftest and live checker unknown. [7c] also imports
real CommonJS consumers.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L320, L321.

<!-- source-gate:5a:316:323 -->

```text
hr; echo "[5a] Capped reads may not masquerade as complete results."
echo "     INV-TRUTH-004: count, sum, and difference claims over a bounded"
echo "     read require authoritative totals, honest truncation metadata,"
echo "     a cap-rejection guard, or an exhausted pager."
node scripts/scan-capped-result-completeness.mjs --selftest && \
  node scripts/scan-capped-result-completeness.mjs
[ $? -ne 0 ] && fail=1

```

### [6] Backend compiles and emits a complete deployable module graph.

Source: `scripts/ci-local-gates.sh:324-401` at H.

Prerequisites: BUILD: backend deps/Prisma, Nest production build (package
heap6656 MB), complete dist graph/catalogue, Node test deps and isolated local
HTTP ports.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L22: `NOT RUN`; not reusable for H.

Unknowns: Fresh build plus every artifact/catalogue/HTTP child and retained
build evidence unobserved. A dist entry alone is insufficient.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L352, L356, L360, L365, L369, L373, L377, L381, L384, L389, L393, L395, L399.

<!-- source-gate:6:324:401 -->

```text
hr; echo "[6] Backend compiles and emits a complete deployable module graph."
echo "    ts-jest is transpile-only, and dist/main.js alone does not prove"
echo "    the modules it imports were emitted."
echo "     INV-TENANCY-013: the school-scope reads are type-checked and built here."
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
BACKEND_BUILD_OUT=$( cd backend && npm run build 2>&1 )
BACKEND_BUILD_STATUS=$?
if [ "$BACKEND_BUILD_STATUS" -ne 0 ]; then
  echo "FAIL: backend production build (exit $BACKEND_BUILD_STATUS):"
  echo "$BACKEND_BUILD_OUT" | tail -25
  fail=1
else echo "PASS"; fi
node_test_floor 'backend build artifact completeness' scripts/backend-build-artifact.test.mjs 6
[ $? -ne 0 ] && fail=1
echo "     G2.2 INV-AUTHZ-028: the build rejects a missing/duplicate/orphan operation against the"
echo "     built artifact and writes the hashed catalogue receipt (dist/operation-catalogue.build.json)."
node_test_floor 'backend build operation catalogue' scripts/backend-build-catalogue.test.mjs 9
[ $? -ne 0 ] && fail=1
echo "     ADR-007 LB-06-F15: the built backend emits the release artifact module the"
echo "     observation measures, and a route/OpenAPI set that differs from the allowlist fails."
node_test_floor 'release artifact build emission' scripts/release-artifact-build.test.mjs 6
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-047 / ADR-007 AC-006 (gate [6]): the pre-principal response proof is produced"
echo "     only from the built artifact, and a leaked userId, a missing subject key or another"
echo "     artifact's digest yields no evidence."
node_test_floor 'pre-principal response proof from the built artifact' scripts/pre-principal-response-proof.test.mjs 8
[ $? -ne 0 ] && fail=1
echo "     PREFLIGHT G0.1/G0.4: the candidate input inventory hashes HEAD, the index, every instruction file"
echo "     and the receipts, and keeps existing worktree changes apart from the change since base."
node_test_floor 'candidate input inventory' scripts/candidate-input-inventory.test.mjs 13
[ $? -ne 0 ] && fail=1
echo "     PREFLIGHT G5.5: the built serverless artifact, booted release-restricted on localhost,"
echo "     answers 404 RELEASE.OPERATION.DISABLED over HTTP for every non-catalogued binding."
node_test_floor 'release artifact HTTP census' scripts/release-artifact-http-census.test.mjs 5
[ $? -ne 0 ] && fail=1
echo "     PREFLIGHT G5.5: the same artifact booted with the attendance journey revoked from the build allowlist"
echo "     refuses exactly that scope with 404 RELEASE.OPERATION.DISABLED, for an old client too."
node_test_floor 'release artifact HTTP revoked scope' scripts/release-artifact-http-revocation.test.mjs 5
[ $? -ne 0 ] && fail=1
echo "     INV-CONTRACT-031: the assessments.deleted_at column and live-row partial"
echo "     index exist as a new, ordered migration (assessment-soft-delete-migration.test.mjs)."
node_test_floor 'assessment soft-delete migration index' scripts/assessment-soft-delete-migration.test.mjs 2
[ $? -ne 0 ] && fail=1
echo "     ADR-007: every backend route, Edge entrypoint and scheduled job is in backend/operation-catalogue.json."
node_test_floor 'operation catalogue completeness' scripts/operation-catalogue.test.mjs 13
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-090 (feature 39 FR-008/FR-012): every typed release-catalogue entry binds"
echo "     exactly one catalogued backend route, once, with one meaning; every boot route kind"
echo "     is classed. The selftest proves each detector fires before the real tree is read."
node scripts/check-release-catalogue.mjs --selftest && node scripts/check-release-catalogue.mjs
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-090 (row 84c): every Edge Function and control-plane operation enumerated from source has a"
echo "     typed release-catalogue row or a shrink-only allowlist entry; an empty walk fails closed."
node_test_floor 'edge and control-plane catalogue rows' scripts/edge-control-plane-rows.test.mjs 17
[ $? -ne 0 ] && fail=1
node scripts/check-edge-control-plane-rows.mjs
[ $? -ne 0 ] && fail=1
echo "     G2.1: an unmapped route outside backend/release-catalogue-unmapped.baseline fails, and a"
echo "     baseline row that is no longer unmapped fails (the baseline only shrinks)."
node_test_floor 'release catalogue unmapped-route ratchet' scripts/check-release-catalogue-unmapped.test.mjs 8
[ $? -ne 0 ] && fail=1

```

### [7] Security overrides agree between package.json (pnpm 9, what CI uses)

Source: `scripts/ci-local-gates.sh:402-434` at H.

Prerequisites: STATIC: Python 3, root package.json and pnpm-workspace.yaml.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L23: `PASS`; not reusable for H.

Unknowns: Exact override equality not executed; a diff is not runtime import
evidence.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L402, L403, L405.

<!-- source-gate:7:402:434 -->

```text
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

```

### [7b] React Router RSC advisory applicability guard

Source: `scripts/ci-local-gates.sh:435-438` at H.

Prerequisites: STATIC: Node/workspace deps, committed source/manifests/locks and
fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L24: `PASS`; not reusable for H.

Unknowns: Hostile/clean selftest and live checker unknown. [7c] also imports
real CommonJS consumers.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L436.

<!-- source-gate:7b:435:438 -->

```text
hr; echo "[7b] React Router RSC advisory applicability guard"
node scripts/check-react-router-rsc-exposure.mjs --selftest && node scripts/check-react-router-rsc-exposure.mjs
[ $? -ne 0 ] && fail=1

```

### [7c] Compatibility-sensitive transitive overrides stay exact and importable.

Source: `scripts/ci-local-gates.sh:439-445` at H.

Prerequisites: STATIC: Node/workspace deps, committed source/manifests/locks and
fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L25: `PASS`; not reusable for H.

Unknowns: Hostile/clean selftest and live checker unknown. [7c] also imports
real CommonJS consumers.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L443.

<!-- source-gate:7c:439:445 -->

```text
hr; echo "[7c] Compatibility-sensitive transitive overrides stay exact and importable."
echo "     INV-STRUCT-007: an open-ended security override may cross a module"
echo "     boundary even when the advisory is fixed; bind both manifests and"
echo "     locks, then smoke the real CommonJS consumers."
node scripts/check-override-runtime-compat.mjs --selftest && node scripts/check-override-runtime-compat.mjs
[ $? -ne 0 ] && fail=1

```

### [8] Custom semgrep invariants (.claude/semgrep/) — ratchet.

Source: `scripts/ci-local-gates.sh:446-462` at H.

Prerequisites: SCAN: Semgrep/rules/fingerprint baseline and complete targets;
Node deps for direct-DB checker.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L26: `NOT RUN`; not reusable for H.

Unknowns: Target counts and selftest/live legs unknown. Advertised skip without
Semgrep is not an executed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L457, L459, L460.

<!-- source-gate:8:446:462 -->

```text
hr; echo "[8] Custom semgrep invariants (.claude/semgrep/) — ratchet."
echo "     Floor: MIN_TARGETS in the ratchet — a walk delegated to a"
echo "     SUBPROCESS is invisible to the meta-gate, and a scan that covers"
echo "     nothing reports 0 findings, which reads as compliance."
echo "    These rules are named in CLAUDE.md and as check S4 in VERIFICATION.md"
echo "    but nothing ran them: the CI semgrep job passes only registry rulesets"
echo "    and ends in '|| true'. Skips cleanly if semgrep is not installed."
echo "    INV-SEC-033: the raw-SQL sink rules are ratcheted here against the main"
echo "    zero baseline; every dynamic Prisma.raw identifier is runtime-guarded."
echo "     INV-TENANCY-012: brightpath-no-empty-identity-coercion flags a missing"
echo "     tenant/actor coerced to '' instead of requireTenantId/requireActorId."
sh scripts/semgrep-invariants-ratchet.sh --selftest && bash scripts/semgrep-invariants-ratchet.sh
[ $? -ne 0 ] && fail=1
node scripts/check-direct-db-calls.mjs --selftest \
  && node scripts/check-direct-db-calls.mjs
[ $? -ne 0 ] && fail=1

```

### [9] Portal compilation and production module-linkage gates.

Source: `scripts/ci-local-gates.sh:463-485` at H.

Prerequisites: TYPECHECK: Node/pnpm/TypeScript, portal deps,
tsconfigs/baselines/compilation-surface inputs and fixture suites.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L27: `NOT RUN`; not reusable for H.

Unknowns: Real app/E2E/Stripe/removed-Supabase-client contracts need
observation; empty solution config or fixture pass is not equivalent.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L468, L471, L474, L477, L480, L483.

<!-- source-gate:9:463:485 -->

```text
hr; echo "[9] Portal compilation and production module-linkage gates."
echo "    INV-STRUCT-004: the package typecheck delegates to the real app-project"
echo "    ratchet; a bare solution tsconfig with files:[] checks zero files."
echo "    INV-STRUCT-009: Vite must not publish an exit-zero bundle after Rollup"
echo "    reports a missing export or unresolved import."
node_test_floor 'portal diagnostic-identity normalization and swap policy' \
  scripts/portal-typecheck-diagnostics.test.mjs 7
[ $? -ne 0 ] && fail=1
node_test_floor 'portal typecheck ratchet fail-closed behavior' \
  scripts/portal-typecheck-baseline.test.mjs 28
[ $? -ne 0 ] && fail=1
node_test_floor 'portal production-build warning policy' \
  scripts/portal-production-build.test.mjs 8
[ $? -ne 0 ] && fail=1
node_test_floor 'portal/Stripe static type-contract mutation proof' \
  scripts/portal-stripe-typecheck.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'portal crawl credential and environment boundary' \
  apps/portal/scripts/crawl-config.test.mjs 8
[ $? -ne 0 ] && fail=1
bash scripts/portal-typecheck-ratchet.sh --selftest && bash scripts/portal-typecheck-ratchet.sh
[ $? -ne 0 ] && fail=1

```

### [10] No mutation-test stubs left in source. The audit protocol requires

Source: `scripts/ci-local-gates.sh:486-538` at H.

Prerequisites: SHELL: backend/portal/Flutter/Edge source roots independently
above floors, grep/wc.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L28: `NOT RUN`; not reusable for H.

Unknowns: All four populations and mutation-stub results unknown; no Flutter or
Deno runtime needed.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
parent heading; see nested banners.

<!-- source-gate:10:486:538 -->

```text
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
  STUBS=$(grep -rnE 'INERT[-_]CHECK|__INERT|process\.env\.__|if[[:space:]]*\([[:space:]]*true[[:space:]]*\)|if[[:space:]]*\([[:space:]]*false([[:space:]]|\)|&&)|if[[:space:]]*\([[:space:]]*0[[:space:]]*&&|&&[[:space:]]*false\b|enforcement temporarily (gutted|disabled)|MUTATION[- ]TEST STUB|TEMPORARILY DISABLED FOR TEST' \
    backend/src apps/portal/src apps/flutter/lib supabase/functions 2>/dev/null \
    | grep -vE '\.spec\.|\.test\.|_test\.' || true)
  if [ -n "$STUBS" ]; then
    echo "FAIL: mutation-test stub left in source:"; echo "$STUBS"; fail=1
  else
    echo "PASS ($MUT_BACKEND backend, $MUT_PORTAL portal, $MUT_FLUTTER flutter, $MUT_EDGE edge files scanned)"
  fi
fi

```

### [11] Assertion-free spec ratchet. 2,461 blocks of the form

Source: `scripts/ci-local-gates.sh:539-546` at H.

Prerequisites: STATIC: shell/Node, backend specs and assertion-free baseline.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L29: `PASS`; not reusable for H.

Unknowns: Selftest/live ratchet not run; historical banner counts are not
measurements.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L543, L544.

<!-- source-gate:11:539:546 -->

```text
hr; echo "[11] Assertion-free spec ratchet. 2,461 blocks of the form"
echo "     try { await x(); } catch (_) {} execute code, swallow every"
echo "     exception and assert NOTHING — they inflate the 99/99/99/81 coverage"
echo "     gate while protecting nothing. Count may only go DOWN."
sh scripts/assertion-free-spec-ratchet.sh --selftest \
  && sh scripts/assertion-free-spec-ratchet.sh
[ $? -ne 0 ] && fail=1

```

### [12] Edge-function (Deno) test suite. NOTHING ran these — not CI, not

Source: `scripts/ci-local-gates.sh:547-669` at H.

Prerequisites: EDGE: exact .deno-version, frozen deno.lock, wrapper deps,
modules for fresh Deno cache, Python M-Pesa mutation runner.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L30: `NOT RUN`; not reusable for H.

Unknowns: Stripe floor/full-suite baseline/zero ignored, allowlist
selftest/ACCEPT/REJECT and killed mutants all unknown. Fresh-cache dependency
acquisition may need forbidden network.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L548, L559, L562, L577, L635, L639, L640, L641, L651, L652, L662.

<!-- source-gate:12:547:669 -->

```text
hr; echo "[12] Edge-function (Deno) test suite. NOTHING ran these — not CI, not"
node_test_floor 'G6.2 offline allowlist fixtures' scripts/g62-mpesa.test.mjs 2
[ $? -ne 0 ] && fail=1
echo "     this script — so 5 of the 554 tests were red and unnoticed, including"
echo "     one asserting a table name that does not exist and one pinned to a"
echo "     renamed migration. An unrun test suite is worse than no suite: it"
echo "     reads as coverage while protecting nothing."
echo "     --no-check is required: 'deno check' fails on a pre-existing"
echo "     npm:@types/node resolution issue unrelated to any change."
# INV-SEC-036 (M-Pesa callback authenticity) is enforced by this gate: the
# mpesa-webhook and _shared/mpesa-* Deno suites run in the full-suite call below.
if command -v deno >/dev/null 2>&1; then
  node --test scripts/test-edge-functions.test.mjs
  [ $? -ne 0 ] && fail=1

  STRIPE_BEHAVIOR_OUT=$(bash scripts/test-edge-functions.sh \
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

  DENO_OUT=$(bash scripts/test-edge-functions.sh supabase/functions/ 2>&1)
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

  # INV-SEC-036 offline allowlist validator wrapper: one ACCEPT (exit 0) and one
  # REJECT (exit 1) through the real locked-Deno wrapper, not just its _test.ts.
  # INV-VERIFY-001: the wrapper's --selftest runs FIRST — its must-reject /
  # must-accept table proves the refusals fire before the live cases certify.
  if ! bash scripts/validate-mpesa-allowlist.sh --selftest; then
    echo "FAIL: validate-mpesa-allowlist.sh --selftest misclassified a case"
    fail=1
  fi
  if bash scripts/validate-mpesa-allowlist.sh '196.201.214.200' >/dev/null 2>&1 \
      && ! bash scripts/validate-mpesa-allowlist.sh '10.0.0.0/8' >/dev/null 2>&1; then
    bash scripts/validate-mpesa-allowlist.sh '10.0.0.0/8' >/dev/null 2>&1
    [ $? -eq 1 ] && echo "PASS: validate-mpesa-allowlist.sh ACCEPT exit 0 / REJECT exit 1" \
      || { echo "FAIL: validate-mpesa-allowlist.sh REJECT did not exit 1"; fail=1; }
  else
    echo "FAIL: validate-mpesa-allowlist.sh wrapper ACCEPT/REJECT cases"
    fail=1
  fi

  # INV-SEC-036 mutation proof: every M-Pesa control mutant must be killed by
  # an assertion failure (a crash or a surviving mutant fails the gate).
  if command -v python3 >/dev/null 2>&1; then
    MPESA_MUT_OUT=$(python3 scripts/mpesa-mutation-proof.py 2>&1)
    MPESA_MUT_STATUS=$?
    if [ "$MPESA_MUT_STATUS" -ne 0 ]; then
      echo "FAIL: M-Pesa mutation proof (exit $MPESA_MUT_STATUS):"
      printf '%s\n' "$MPESA_MUT_OUT" | grep -E "SURVIVED|CRASHED|INVALID|RESULT|baseline" | head -20
      fail=1
    else
      printf '%s\n' "$MPESA_MUT_OUT" | tail -1 | sed 's/^/PASS: M-Pesa mutation proof — /'
    fi
  else
    echo "FAIL: python3 is not installed — the M-Pesa mutation proof cannot run."
    fail=1
  fi
else
  echo "FAIL: deno is not installed — the edge suite cannot run."
  fail=1
fi

```

### [13] Git hooks are EXECUTABLE. Git silently ignores a hook without the

Source: `scripts/ci-local-gates.sh:670-719` at H.

Prerequisites: HOOK: Git configuration/index modes/worktree +x, shell/Node
fixtures and staged-secret matcher.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L31: `PASS`; not reusable for H.

Unknowns: Presence/modes and gate behavior unknown. Commit-time staged scan is
narrower than this complete gate.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L677, L679, L691, L712.

<!-- source-gate:13:670:719 -->

```text
hr; echo "[13] Git hooks are EXECUTABLE. Git silently ignores a hook without the"
echo "     +x bit — it prints a hint and proceeds. The exec bits were lost"
echo "     moving this checkout Windows->macOS, so .husky/pre-commit had not"
echo "     run on any commit since: that hook is the staged-secret scan (service"
echo "     -role keys, live payment keys, private-key blocks) plus the backend"
echo "     manifest/lock consistency check. A planted credential confirmed the"
echo "     hook was inert, and confirmed it blocks again after chmod +x."
sh .husky/pre-commit --selftest
[ $? -ne 0 ] && fail=1
node_test_floor 'staged-secret end-to-end proof' scripts/precommit-secret-scan.test.mjs 5
[ $? -ne 0 ] && fail=1
# 2026-08-20: `[ -f "$h" ] || continue` also made ABSENCE pass. In a fresh
# clone, after `pnpm install --ignore-scripts`, or after `rm -rf .husky/_`,
# neither path exists, HOOK_BAD stays empty, and the gate certified a tree with
# NO pre-commit hook at all — i.e. the staged-secret scan not running reads
# exactly like it running clean. Presence is now mandatory.
HOOK_BAD=""
HOOK_MISSING=""
HOOKS_DIR=$(git config core.hooksPath 2>/dev/null || echo ".git/hooks")
if [ "$HOOKS_DIR" != ".husky" ]; then
  echo "FAIL: core.hooksPath is '$HOOKS_DIR', expected the tracked worktree-portable .husky directory."
  echo "  fix: pnpm install (the prepare script configures it)"
  fail=1
fi
# Validate both the local bit and the INDEX mode. With core.fileMode=false a
# newly added executable hook can be staged as 100644 while appearing +x here;
# every clean checkout then silently skips it.
HOOK_TRACKED_COUNT=$(git ls-files -- '.husky/*' | wc -l | tr -d ' ')
require_files "tracked hook sources" "$HOOK_TRACKED_COUNT" 1 || fail=1
HOOK_INDEX_MODE=$(git ls-files -s -- .husky/pre-commit | awk 'NR == 1 { print $1 }')
[ "$HOOK_INDEX_MODE" != "100755" ] && HOOK_BAD="$HOOK_BAD .husky/pre-commit(index:$HOOK_INDEX_MODE)"
TRACKED_HOOK_MODE_BAD=$(git ls-files -s -- '.husky/*' | awk '
  $4 ~ /^\.husky\/(applypatch-msg|commit-msg|fsmonitor-watchman|post-applypatch|post-checkout|post-commit|post-index-change|post-merge|post-receive|post-rewrite|post-update|pre-applypatch|pre-auto-gc|pre-commit|pre-merge-commit|pre-push|pre-rebase|pre-receive|prepare-commit-msg|push-to-checkout|reference-transaction|sendemail-validate|update)$/ && $1 != "100755" { print $4 "(index:" $1 ")" }
')
[ -n "$TRACKED_HOOK_MODE_BAD" ] && HOOK_BAD="$HOOK_BAD $TRACKED_HOOK_MODE_BAD"
if [ ! -f .husky/pre-commit ]; then
  HOOK_MISSING=" .husky/pre-commit"
elif [ ! -x .husky/pre-commit ]; then
  HOOK_BAD="$HOOK_BAD .husky/pre-commit(worktree)"
fi
if [ -n "$HOOK_MISSING" ]; then
  echo "FAIL: no pre-commit hook installed at:$HOOK_MISSING"
  echo "  The staged-secret scan is NOT running. fix: pnpm install (runs husky)"
  fail=1
elif [ -n "$HOOK_BAD" ]; then
  echo "FAIL: hook(s) present but NOT executable (git will skip them):$HOOK_BAD"
  echo "  fix: chmod +x$HOOK_BAD"
  fail=1
else echo "PASS"; fi

```

### [14] No .gitignore rule can hide files inside SOURCE trees. A bare

Source: `scripts/ci-local-gates.sh:720-722` at H.

Prerequisites: IGNORE: Git/Python, all source roots and tracked-path floors;
local ignored/untracked state for [14b].

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L32: `NOT RUN`; not reusable for H.

Unknowns: [14] parent has distinct rule audit [14a] and working-tree audit
[14b]. Neither executed.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
parent heading; see nested banners.

<!-- source-gate:14:720:722 -->

```text
hr; echo "[14] No .gitignore rule can hide files inside SOURCE trees. A bare"
echo "     'reports/' rule swallowed report components and tests, leaving the"
echo "     portal unable to build from a clean checkout."
```

### [14a] CI rule audit (works in a fresh checkout):

Source: `scripts/ci-local-gates.sh:723-837` at H.

Prerequisites: IGNORE: Git/Python, all source roots and tracked-path floors;
local ignored/untracked state for [14b].

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. No per-label result in reviewed survey; no source-bound H run
located.

Unknowns: [14] parent has distinct rule audit [14a] and working-tree audit
[14b]. Neither executed.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L728.

<!-- source-gate:14a:723:837 -->

```text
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
    rb"^(?:apps/portal/src|apps/marketing/src|apps/flutter/(?:lib|test)|"
    rb"backend/(?:src|test|prisma)|packages/shared/src|packages/dart-sdk/lib|"
    rb"supabase/(?:functions|migrations)|scripts|\.github/workflows|\.claude/hooks)(?:/|$)"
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
        (rb"apps/flutter/lib", 350),
        (rb"apps/flutter/test", 330),
        (rb"backend/src", 3000),
        (rb"backend/test", 5),
        (rb"backend/prisma", 5),
        (rb"packages/shared/src", 5),
        (rb"packages/dart-sdk/lib", 250),
        (rb"supabase/functions", 350),
        (rb"supabase/migrations", 200),
        (rb"scripts", 190),
        (rb".github/workflows", 20),
        (rb".claude/hooks", 5),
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
    if not origin.endswith(".gitignore") or pattern.startswith("!"):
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

```

### [14b] LOCAL ONLY working-tree audit (useful before pushing):

Source: `scripts/ci-local-gates.sh:838-861` at H.

Prerequisites: IGNORE: Git/Python, all source roots and tracked-path floors;
local ignored/untracked state for [14b].

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. No per-label result in reviewed survey; no source-bound H run
located.

Unknowns: [14] parent has distinct rule audit [14a] and working-tree audit
[14b]. Neither executed.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
parent heading; see nested banners.

<!-- source-gate:14b:838:861 -->

```text
echo "     [14b] LOCAL ONLY working-tree audit (useful before pushing):"
# This half catches ignored, untracked files that exist on a developer machine,
# but it is necessarily empty in CI when the ignore rule prevented checkout.
# The same absence-check floor: `git status -- <missing path>` writes to stderr
# and prints nothing, and nothing printed reads as "no ignored source file".
IGNORED_ROOTS_OK=1
for ignored_root in apps/portal/src apps/marketing/src apps/flutter/lib apps/flutter/test backend/src backend/test backend/prisma packages/shared/src packages/dart-sdk/lib supabase/functions supabase/migrations scripts .github/workflows .claude/hooks; do
  [ -d "$ignored_root" ] || { echo "FAIL: $ignored_root is missing — the working-tree ignore audit cannot cover it."; IGNORED_ROOTS_OK=0; fail=1; }
done
IGNORED_SRC=$(git status --porcelain --ignored \
  -- apps/portal/src apps/marketing/src apps/flutter/lib apps/flutter/test backend/src backend/test backend/prisma packages/shared/src packages/dart-sdk/lib supabase/functions supabase/migrations scripts .github/workflows .claude/hooks 2>/dev/null \
  | grep '^!!' \
  | grep -v node_modules \
  | grep -vE '^!! (apps/flutter/lib|packages/dart-sdk/lib)/.*\.(g|freezed)\.dart$' \
  | sed 's/^!! //')
if [ "$IGNORED_ROOTS_OK" -ne 1 ]; then
  echo "FAIL: working-tree ignore audit corpus incomplete (see above)."
elif [ -n "$IGNORED_SRC" ]; then
  echo "FAIL: ignored path(s) inside a source tree — absent from a clean clone:"
  echo "$IGNORED_SRC" | sed 's/^/  /'
  echo "  Anchor the offending .gitignore rule (e.g. '/reports/' not 'reports/')."
  fail=1
else echo "PASS"; fi

```

### [15a] Backend lint (the exact lint:ci command used by deploy CI)

Source: `scripts/ci-local-gates.sh:862-894` at H.

Prerequisites: LINT: backend ESLint deps/root Prettier config, lint:ci-owned
8960 MB heap/zero-warning policy.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L33: `NOT RUN`; not reusable for H.

Unknowns: Prettier fixture and full lint separate; available memory and results
unmeasured.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L864.

<!-- source-gate:15a:862:894 -->

```text
hr; echo "[15a] Backend lint (the exact lint:ci command used by deploy CI)"
# The root Prettier configuration must load for every file kind the repository formats (a:34).
node_test_floor 'root Prettier configuration loads' scripts/fixq-hygiene-prettier.test.mjs 2
[ $? -ne 0 ] && fail=1
# A CI-only lint check is precisely how backend lint rot accumulated unnoticed.
# Gate on the real exit status, never grepped output: failure to start must fail.
# No heap override here: backend-deploy.yml runs `npm run lint:ci` with no
# NODE_OPTIONS, so the heap lint:ci needs is owned by the script itself. A
# local-only override (the former 4096) can only drift from the deploy command.
# lint:ci's 8960 MB is the measured peak used heap (7082 MB, max RSS 8.9 GB)
# plus 25% (docs/evidence/gate-6-15-memory-20261126.md). That exceeds the 8 GB
# GitHub-hosted private ubuntu-latest runner: deploy CI needs a larger
# BP_LINUX_RUNNER for this step to fit.
LINT_OUT=$( cd backend && npm run lint:ci 2>&1 )
LINT_STATUS=$?
if [ "$LINT_STATUS" -ne 0 ]; then
  # ESLint's own summary line carries the error and warning counts. When it is
  # absent ESLint did not finish (crash, OOM, bad config): show the whole output.
  LINT_SUMMARY=$(printf '%s\n' "$LINT_OUT" | grep -E '[0-9]+ problems? \([0-9]+ errors?, [0-9]+ warnings?\)' | tail -1)
  if [ -n "$LINT_SUMMARY" ]; then
    LINT_ERRORS=$(printf '%s\n' "$LINT_SUMMARY" | sed -E 's/.*\(([0-9]+) errors?, ([0-9]+) warnings?\).*/\1/')
    LINT_WARNINGS=$(printf '%s\n' "$LINT_SUMMARY" | sed -E 's/.*\(([0-9]+) errors?, ([0-9]+) warnings?\).*/\2/')
    echo "FAIL: backend lint:ci (exit $LINT_STATUS): $LINT_ERRORS errors, $LINT_WARNINGS warnings (--max-warnings=0)."
    echo "  First 60 lines of the report (run 'cd backend && npm run lint:ci' for all of it):"
    printf '%s\n' "$LINT_OUT" | head -60 | sed 's/^/  /'
    echo "  $LINT_SUMMARY"
  else
    echo "FAIL: backend lint:ci (exit $LINT_STATUS) without an ESLint summary line:"
    echo "$LINT_OUT"
  fi
  fail=1
else echo "PASS"; fi

```

### [15b] Portal lint (the exact zero-warning command used by web CI)

Source: `scripts/ci-local-gates.sh:895-905` at H.

Prerequisites: LINT: portal pnpm filter/ESLint deps/zero-warning config.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. No per-label result in reviewed survey; no source-bound H run
located.

Unknowns: Portal lint not run; backend lint does not replace it.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L898.

<!-- source-gate:15b:895:905 -->

```text
echo "     [15b] Portal lint (the exact zero-warning command used by web CI)"
# Keep the local mirror faithful to the portal workflow. Capture and check the
# real exit status so configuration, startup, warnings, and lint errors all fail.
PORTAL_LINT_OUT=$(pnpm --filter @brightpath/portal --fail-if-no-match exec eslint . --max-warnings=0 2>&1)
PORTAL_LINT_STATUS=$?
if [ "$PORTAL_LINT_STATUS" -ne 0 ]; then
  echo "FAIL: portal zero-warning lint (exit $PORTAL_LINT_STATUS):"
  echo "$PORTAL_LINT_OUT"
  fail=1
else echo "PASS"; fi

```

### [16] No credentials or unguarded auth seeding in supabase/migrations.

Source: `scripts/ci-local-gates.sh:906-929` at H.

Prerequisites: STATIC: Node migration scanner/selftest, SQL corpus floor100.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L34: `PASS`; not reusable for H.

Unknowns: No credential scan executed; naming new migrations does not prove this
boundary.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L924, L926.

<!-- source-gate:16:906:929 -->

```text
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
node scripts/migration-credential-scan.mjs --selftest
[ $? -ne 0 ] && fail=1
if ! node scripts/migration-credential-scan.mjs supabase/migrations; then
  fail=1
else echo "PASS"; fi

```

### [17] All migration semantic regression suites.

Source: `scripts/ci-local-gates.sh:930-958` at H.

Prerequisites: MIGRATION: root Node/PGlite/pg and backend Jest/Prisma, pinned
suites, owned PostgreSQL17 Docker concurrency runner.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L35: `NOT RUN`; not reusable for H.

Unknowns: Portable/two PGlite/runner selftest/every real PostgreSQL child
NOT_RUN; Docker prohibited. See expanded dispatch below.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L934, L943, L945.

<!-- source-gate:17:930:958 -->

```text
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

```

### [18] PreToolUse safety-rail regression suites (dangerous-bash, god-files, invariants).

Source: `scripts/ci-local-gates.sh:959-993` at H.

Prerequisites: HOOK: Node fixture deps and
dangerous-bash/god-file/invariant/checkout-path hook source.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L36: `NOT RUN`; not reusable for H.

Unknowns: Each suite has independent floor; a fixture is not permission for a
dangerous host command.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L969, L987, L989, L991.

<!-- source-gate:18:959:993 -->

```text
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
    || [ "$DANGEROUS_BASH_TESTS" -lt 185 ] \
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
node_test_floor 'post-edit checkout-path regression suite' .claude/hooks/checkout-path.test.mjs 5
[ $? -ne 0 ] && fail=1

```

### [19] Offline service-worker E2E policy regression suite.

Source: `scripts/ci-local-gates.sh:994-1017` at H.

Prerequisites: POLICY: Node/TypeScript-capable test runtime and config fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L37: `NOT RUN`; not reusable for H.

Unknowns: Contract/policy tests, not browser or hosted Supabase execution. None
ran.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L999.

<!-- source-gate:19:994:1017 -->

```text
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

```

### [19b] Supabase target guard: local tooling and E2E refuse a hosted or production project by default (INV-SEC-053).

Source: `scripts/ci-local-gates.sh:1018-1023` at H.

Prerequisites: POLICY: Node/TypeScript-capable test runtime and config fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L38: `NOT RUN`; not reusable for H.

Unknowns: Contract/policy tests, not browser or hosted Supabase execution. None
ran.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1019, L1021.

<!-- source-gate:19b:1018:1023 -->

```text
hr; echo "[19b] Supabase target guard: local tooling and E2E refuse a hosted or production project by default (INV-SEC-053)."
node_test_floor 'supabase target guard (tooling)' scripts/supabase-target-guard.test.mjs 13
[ $? -ne 0 ] && fail=1
node_test_floor 'supabase target guard (E2E resolver and config)' apps/portal/e2e/supabase-target.check.ts 9
[ $? -ne 0 ] && fail=1

```

### [20] Loop-graph orchestrator regression suite.

Source: `scripts/ci-local-gates.sh:1024-1046` at H.

Prerequisites: GRAPH: Node loop-graph fixtures with floor25.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L39: `NOT RUN`; not reusable for H.

Unknowns: Resume/scope/lock behavior unobserved.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1028.

<!-- source-gate:20:1024:1046 -->

```text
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
    || [ "$LOOP_GRAPH_TESTS" -lt 25 ] \
    || [ "$LOOP_GRAPH_PASSES" -ne "$LOOP_GRAPH_TESTS" ]; then
  echo "FAIL: loop-graph regression tests (exit $LOOP_GRAPH_STATUS):"
  printf '%s\n' "$LOOP_GRAPH_OUT"
  fail=1
else
  echo "PASS ($LOOP_GRAPH_PASSES/$LOOP_GRAPH_TESTS)"
fi

```

### [21] Web surfaces build from this tree and their real suites pass.

Source: `scripts/ci-local-gates.sh:1047-1224` at H.

Prerequisites: WEB: Node/pnpm/Vitest/build deps, Chromium/Playwright/loopback
ports and exact synthetic environment below.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L40: `NOT RUN`; not reusable for H.

Unknowns: All portal shards/PWA-disabled contract+browser/marketing
typecheck+lint+build+contracts+browser+public-claims title unknown. Cap
Vitest3/Playwright2; source omits explicit flags.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1051, L1062, L1083, L1120, L1153, L1163, L1176, L1196.

<!-- source-gate:21:1047:1224 -->

```text
hr; echo "[21] Web surfaces build from this tree and their real suites pass."
# The old include was rooted at src/tests/, so colocated tests under hooks/ and
# lib/ existed but no runner could see them. Compare Vitest's actual discovery
# to the filesystem inventory first; this fails if the include narrows again.
node scripts/test-portal-vitest-discovery.mjs --selftest && node scripts/test-portal-vitest-discovery.mjs
[ $? -ne 0 ] && fail=1

# R124 then exposed the larger hole: the local CI mirror never RAN the portal
# suite at all. A delegated portal lane could break a test and still be called
# clean. Run the complete Vitest corpus in isolated, bounded shard processes.
# A single isolated fork process accumulates asynchronous worker termination
# state across thousands of files and can fail late under resource pressure;
# sharding bounds that state without weakening per-file isolation. Aggregate
# every shard's exit status and pass count so a missing or prematurely-
# terminated shard cannot masquerade as green.
node_test_floor 'portal shard execution and evidence retention' scripts/portal-shard-runner.test.mjs 4
[ $? -ne 0 ] && fail=1
PORTAL_MIN_TESTS=22591
PORTAL_SHARDS=3
PORTAL_PASSED=0
PORTAL_TEST_STATUS=0
PORTAL_LOG_DIR=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-portal-vitest.XXXXXX") || exit 1
echo "Portal Vitest raw shard logs: $PORTAL_LOG_DIR"
for PORTAL_SHARD_INDEX in $(seq 1 "$PORTAL_SHARDS"); do
  PORTAL_SHARD_LOG="$PORTAL_LOG_DIR/shard-$PORTAL_SHARD_INDEX.log"
  env \
    CI=true \
    NODE_ENV=test \
    NODE_OPTIONS=--max-old-space-size=12288 \
    NO_COLOR=1 \
    FORCE_COLOR=0 \
    VITE_SUPABASE_URL=http://localhost:54321 \
    VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-key-for-ci-testing \
    VITE_SUPABASE_PROJECT_ID=test-project \
    VITE_ENABLE_PWA=false \
    VITE_SANDBOX=1 \
    pnpm --filter @brightpath/portal exec vitest run --no-coverage --reporter=dot \
      --shard="$PORTAL_SHARD_INDEX/$PORTAL_SHARDS" > "$PORTAL_SHARD_LOG" 2>&1
  PORTAL_SHARD_STATUS=$?
  PORTAL_SHARD_PASSED=$(perl -pe 's/\e\[[0-9;]*[A-Za-z]//g' "$PORTAL_SHARD_LOG" \
    | awk '/^[[:space:]]*Tests[[:space:]]/ { for(i=1;i<=NF;i++) if($i=="passed") print $(i-1) }' \
    | tail -1)
  PORTAL_SHARD_PASSED=${PORTAL_SHARD_PASSED:-0}
  PORTAL_PASSED=$((PORTAL_PASSED + PORTAL_SHARD_PASSED))
  if [ "$PORTAL_SHARD_STATUS" -ne 0 ]; then
    PORTAL_TEST_STATUS=$PORTAL_SHARD_STATUS
    # Retain the complete failed shard in CI stdout too. A final combined tail
    # can erase an earlier shard's actual failure behind later successful runs.
    cat "$PORTAL_SHARD_LOG"
  fi
  echo "Portal shard $PORTAL_SHARD_INDEX/$PORTAL_SHARDS: exit $PORTAL_SHARD_STATUS, $PORTAL_SHARD_PASSED passed; $PORTAL_SHARD_LOG"
done
if [ "$PORTAL_TEST_STATUS" -ne 0 ] || [ "$PORTAL_PASSED" -lt "$PORTAL_MIN_TESTS" ]; then
  echo "FAIL: portal Vitest (exit $PORTAL_TEST_STATUS, $PORTAL_PASSED passed across $PORTAL_SHARDS shards, floor $PORTAL_MIN_TESTS):"
  echo "Complete raw shard logs retained at $PORTAL_LOG_DIR"
  fail=1
else
  echo "PASS: portal Vitest — $PORTAL_PASSED tests across $PORTAL_SHARDS isolated shards"
fi

# The PWA-off check (INV-CONTRACT-019 inverse) is a real blocking PR suite, not a
# workflow-shape assertion. Its command builds the portal before the contract
# check and the Playwright preview start, so neither can attach to a stale build.
PORTAL_PWA_CONTRACT_MIN_TESTS=2
PORTAL_PWA_MIN_TESTS=1
# INV-SEC-053: playwright.config.ts refuses a missing publishable key or a
# hosted/production project. Mirror the CI job (ci-comprehensive.yml): the
# offline proof needs no live backend, so name the local stack and the same
# non-secret placeholder key. Without these the suite refuses before any test.
PORTAL_PWA_OUT=$(env CI=true NO_COLOR=1 FORCE_COLOR=0 \
  VITE_SUPABASE_URL=http://127.0.0.1:54321 \
  VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-key-for-ci-testing \
  VITE_SUPABASE_PROJECT_ID=local \
  pnpm --filter @brightpath/portal test:e2e:offline 2>&1)
PORTAL_PWA_STATUS=$?
PORTAL_PWA_CONTRACT_TESTS=$(printf '%s\n' "$PORTAL_PWA_OUT" \
  | perl -pe 's/\e\[[0-9;]*[A-Za-z]//g' \
  | awk '$2=="tests" && $3 ~ /^[0-9]+$/ { print $3 }' \
  | tail -1)
PORTAL_PWA_CONTRACT_PASSED=$(printf '%s\n' "$PORTAL_PWA_OUT" \
  | perl -pe 's/\e\[[0-9;]*[A-Za-z]//g' \
  | awk '$2=="pass" && $3 ~ /^[0-9]+$/ { print $3 }' \
  | tail -1)
PORTAL_PWA_PASSED=$(printf '%s\n' "$PORTAL_PWA_OUT" \
  | perl -pe 's/\e\[[0-9;]*[A-Za-z]//g' \
  | awk '/^[[:space:]]*[0-9]+ passed \(/ { print $1 }' \
  | tail -1)
PORTAL_PWA_CONTRACT_TESTS=${PORTAL_PWA_CONTRACT_TESTS:-0}
PORTAL_PWA_CONTRACT_PASSED=${PORTAL_PWA_CONTRACT_PASSED:-0}
PORTAL_PWA_PASSED=${PORTAL_PWA_PASSED:-0}
if [ "$PORTAL_PWA_STATUS" -ne 0 ] \
    || [ "$PORTAL_PWA_CONTRACT_TESTS" -lt "$PORTAL_PWA_CONTRACT_MIN_TESTS" ] \
    || [ "$PORTAL_PWA_CONTRACT_PASSED" -ne "$PORTAL_PWA_CONTRACT_TESTS" ] \
    || [ "$PORTAL_PWA_PASSED" -lt "$PORTAL_PWA_MIN_TESTS" ]; then
  echo "FAIL: portal production-PWA suite (exit $PORTAL_PWA_STATUS, contract $PORTAL_PWA_CONTRACT_PASSED/$PORTAL_PWA_CONTRACT_TESTS floor $PORTAL_PWA_CONTRACT_MIN_TESTS, browser $PORTAL_PWA_PASSED floor $PORTAL_PWA_MIN_TESTS):"
  printf '%s\n' "$PORTAL_PWA_OUT" | tail -120
  fail=1
else
  echo "PASS: portal production-PWA — $PORTAL_PWA_CONTRACT_PASSED contract + $PORTAL_PWA_PASSED browser tests"
fi

# Marketing Playwright runs `next start`; without a fresh build it exercises
# whichever .next directory happens to be on disk. The blocking workflow also
# has independent TypeScript and zero-warning ESLint legs. Next 16's build does
# not run ESLint, so a successful bundle cannot stand in for either static
# check. Run all three before the contract + browser suite.
MARKETING_TYPECHECK_OUT=$(pnpm --filter marketing typecheck 2>&1)
MARKETING_TYPECHECK_STATUS=$?
if [ "$MARKETING_TYPECHECK_STATUS" -ne 0 ]; then
  echo "FAIL: marketing typecheck (exit $MARKETING_TYPECHECK_STATUS):"
  printf '%s\n' "$MARKETING_TYPECHECK_OUT" | tail -120
  fail=1
else
  echo "PASS: marketing typecheck"
fi

MARKETING_LINT_OUT=$(pnpm --filter marketing lint:ci 2>&1)
MARKETING_LINT_STATUS=$?
if [ "$MARKETING_LINT_STATUS" -ne 0 ]; then
  echo "FAIL: marketing zero-warning lint (exit $MARKETING_LINT_STATUS):"
  printf '%s\n' "$MARKETING_LINT_OUT" | tail -120
  fail=1
else
  echo "PASS: marketing zero-warning lint"
fi

MARKETING_BUILD_OUT=$(env \
  NEXT_TELEMETRY_DISABLED=1 \
  NODE_OPTIONS=--max-old-space-size=4096 \
  pnpm --filter marketing build 2>&1)
MARKETING_BUILD_STATUS=$?
if [ "$MARKETING_BUILD_STATUS" -ne 0 ]; then
  echo "FAIL: marketing production build (exit $MARKETING_BUILD_STATUS):"
  printf '%s\n' "$MARKETING_BUILD_OUT" | tail -120
  echo "      Marketing E2E skipped: a stale .next build must not be tested."
  fail=1
else
  echo "PASS: marketing production build"
  # INV-TRUTH-028: the floors count the public-claims vocabulary controls and
  # the Playwright public-claims case, and the title check fails the gate when
  # that case is skipped, renamed or deleted.
  MARKETING_CONTRACT_MIN_TESTS=26
  MARKETING_E2E_MIN_TESTS=20
  MARKETING_PUBLIC_CLAIMS_TITLE='public pages make no claim the draft release profile does not support'
  MARKETING_TEST_OUT=$(env \
    CI=true \
    NEXT_TELEMETRY_DISABLED=1 \
    NO_COLOR=1 \
    FORCE_COLOR=0 \
    pnpm --filter marketing test:e2e 2>&1)
  MARKETING_TEST_STATUS=$?
  MARKETING_CONTRACT_PASSED=$(printf '%s\n' "$MARKETING_TEST_OUT" \
    | perl -pe 's/\e\[[0-9;]*[A-Za-z]//g' \
    | awk '$2=="pass" && $3 ~ /^[0-9]+$/ { print $3 }' \
    | tail -1)
  MARKETING_E2E_PASSED=$(printf '%s\n' "$MARKETING_TEST_OUT" \
    | perl -pe 's/\e\[[0-9;]*[A-Za-z]//g' \
    | awk '/^[[:space:]]*[0-9]+ passed \(/ { print $1 }' \
    | tail -1)
  MARKETING_PUBLIC_CLAIMS_PASSED=$(printf '%s\n' "$MARKETING_TEST_OUT" \
    | perl -pe 's/\e\[[0-9;]*[A-Za-z]//g' \
    | grep -E '^[[:space:]]*(✓|ok)[[:space:]]+[0-9]+ ' \
    | grep -cF -- "$MARKETING_PUBLIC_CLAIMS_TITLE")
  MARKETING_CONTRACT_PASSED=${MARKETING_CONTRACT_PASSED:-0}
  MARKETING_E2E_PASSED=${MARKETING_E2E_PASSED:-0}
  MARKETING_PUBLIC_CLAIMS_PASSED=${MARKETING_PUBLIC_CLAIMS_PASSED:-0}
  if [ "$MARKETING_TEST_STATUS" -ne 0 ] \
      || [ "$MARKETING_CONTRACT_PASSED" -lt "$MARKETING_CONTRACT_MIN_TESTS" ] \
      || [ "$MARKETING_E2E_PASSED" -lt "$MARKETING_E2E_MIN_TESTS" ] \
      || [ "$MARKETING_PUBLIC_CLAIMS_PASSED" -lt 1 ]; then
    echo "FAIL: marketing suites (exit $MARKETING_TEST_STATUS, contracts $MARKETING_CONTRACT_PASSED/$MARKETING_CONTRACT_MIN_TESTS, E2E $MARKETING_E2E_PASSED/$MARKETING_E2E_MIN_TESTS, public-claims case passed $MARKETING_PUBLIC_CLAIMS_PASSED):"
    printf '%s\n' "$MARKETING_TEST_OUT" | tail -120
    fail=1
  else
    echo "PASS: marketing — $MARKETING_CONTRACT_PASSED contract + $MARKETING_E2E_PASSED E2E tests"
  fi
fi

```

### [22] Flutter workflow trigger and failure-propagation guards.

Source: `scripts/ci-local-gates.sh:1225-1234` at H.

Prerequisites: WORKFLOW: Bash/Python/Node static workflow guards and fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L41: `NOT RUN`; not reusable for H.

Unknowns: No Flutter SDK needed to inspect CI wiring; selftest/live/fixture
unobserved.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1230, L1232.

<!-- source-gate:22:1225:1234 -->

```text
hr; echo "[22] Flutter workflow trigger and failure-propagation guards."
# This also runs in workflow-guard-tests.yml. Keep an independent invocation in
# the all-PR code-quality gate so deleting that workflow step cannot disconnect
# the guard from every required check at once. The selftest first proves each
# guard rejects its hostile fixture (INV-VERIFY-001) before the live tree runs.
bash scripts/test-flutter-workflow-guards.sh --selftest && bash scripts/test-flutter-workflow-guards.sh
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 Flutter workflow fixture' scripts/g62-flutter-workflow.test.mjs 1
[ $? -ne 0 ] && fail=1

```

### [23] Shared TypeScript package typechecks and is consumed by the portal.

Source: `scripts/ci-local-gates.sh:1235-1261` at H.

Prerequisites: SHARED: Node/pnpm/TypeScript, installed shared/portal deps and
consumption fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L42: `PASS`; not reusable for H.

Unknowns: Consumption fixture/live scan/shared tsc are distinct unknown legs.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1239, L1242, L1254.

<!-- source-gate:23:1235:1261 -->

```text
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

```

### [24] Lighthouse performance workflow is fail-closed.

Source: `scripts/ci-local-gates.sh:1262-1268` at H.

Prerequisites: CONTRACT: Node fixture deps and workflow/export guard source.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L43: `NOT RUN`; not reusable for H.

Unknowns: [24] is not Lighthouse measurement; [25] is not a fresh export.
Guard-behavior suites unobserved.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1266.

<!-- source-gate:24:1262:1268 -->

```text
hr; echo "[24] Lighthouse performance workflow is fail-closed."
# The upstream action currently discards `lhci assert`'s exit status. These
# regression tests require valid budget shape, an assertion-only follow-up
# step, a pinned CLI, and failure propagation for both assertion passes.
node_test_floor 'lighthouse workflow proof' scripts/lighthouse-ci.test.mjs 13
[ $? -ne 0 ] && fail=1

```

### [25] OpenAPI freshness guard behavior.

Source: `scripts/ci-local-gates.sh:1269-1274` at H.

Prerequisites: CONTRACT: Node fixture deps and workflow/export guard source.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L44: `PASS`; not reusable for H.

Unknowns: [24] is not Lighthouse measurement; [25] is not a fresh export.
Guard-behavior suites unobserved.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1272.

<!-- source-gate:25:1269:1274 -->

```text
hr; echo "[25] OpenAPI freshness guard behavior."
# Prove that the gate compares against a real export, including the historical
# false-green case where a stale spec received an unrelated incidental edit.
node_test_floor 'openapi freshness proof' scripts/check-openapi-freshness.test.mjs 4
[ $? -ne 0 ] && fail=1

```

### [26] OpenAPI document exactly matches a deterministic fresh export.

Source: `scripts/ci-local-gates.sh:1275-1285` at H.

Prerequisites: OPENAPI: backend Nest/TypeScript/runtime deps/current Prisma,
isolated build/export using checker-owned placeholders and 12288 MB heap.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L45: `NOT RUN`; not reusable for H.

Unknowns: Deterministic freshness unobserved. Builds outside backend; do not
substitute tracked swagger:export writes.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1276.

<!-- source-gate:26:1275:1285 -->

```text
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

```

### [27] Generated Dart SDKs and the TypeScript operation projection match their declared canonical OpenAPI surfaces.

Source: `scripts/ci-local-gates.sh:1286-1372` at H.

Prerequisites: GENERATE: Node/npx/Java, wrapper2.30.2/generator7.20.0, Dart/pub
cache, mobile lock/OpenAPI and both projections.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L46: `NOT RUN`; not reusable for H.

Unknowns: Isolated mobile/legacy generation may acquire dependencies.
Generation/TS projection/build_runner/routing results unknown; setup/cleanup
writes outside tonight scope.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1290, L1299, L1304, L1313, L1316, L1334, L1335, L1345, L1347, L1352, L1359.

<!-- source-gate:27:1286:1372 -->

```text
hr; echo "[27] Generated Dart SDKs and the TypeScript operation projection match their declared canonical OpenAPI surfaces."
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
node_test_floor 'legacy Dart SDK full-surface proof' packages/dart-sdk/tool/contract_surface.test.mjs 10
[ $? -ne 0 ] && fail=1

# The TypeScript client projection of the same operation vocabulary
# (packages/shared/src/api/generated/operations.ts) must match backend/openapi.json.
SHARED_TS_OUT=$(node scripts/shared-ts-projection.mjs --check 2>&1)
SHARED_TS_STATUS=$?
if [ "$SHARED_TS_STATUS" -ne 0 ]; then
  echo "FAIL: shared TypeScript operation projection freshness (exit $SHARED_TS_STATUS):"
  printf '%s\n' "$SHARED_TS_OUT"
  fail=1
else
  printf '%s\n' "$SHARED_TS_OUT"
fi
node_test_floor 'shared TypeScript operation projection proof' scripts/shared-ts-projection.test.mjs 7
[ $? -ne 0 ] && fail=1

LEGACY_SDK_OUT=$(bash packages/dart-sdk/tool/regenerate_contract_apis.sh --check 2>&1)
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
  SDK_BUILD_OUT=$(cd packages/dart-sdk && dart run build_runner build 2>&1)
  SDK_BUILD_STATUS=$?
  if [ "$SDK_BUILD_STATUS" -ne 0 ]; then
    echo "FAIL: generated Dart SDK build_runner (exit $SDK_BUILD_STATUS):"
    printf '%s\n' "$SDK_BUILD_OUT" | tail -30
    fail=1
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

```

### [28] Canonical backend verification receipt is fail-closed and current.

Source: `scripts/ci-local-gates.sh:1373-1429` at H.

Prerequisites: CANONICAL: Node fixtures plus exact-source canonical receipt;
production requires clean Docker/locked npm/Prisma/full coverage runner.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L47:
`FAIL: 28.5 R122 wiring (cause 2 below); receipt stale (cause 1 below)`; not
reusable for H.

Unknowns: Fixtures cannot certify this backend tree. Neither run/check invoked;
recheck after final commit due HEAD binding.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1376, L1398, L1404, L1406, L1408, L1410, L1419, L1424.

<!-- source-gate:28:1373:1429 -->

```text
hr; echo "[28] Canonical backend verification receipt is fail-closed and current."
echo "     INV-TENANCY-013: the specs run in the canonical backend jest run this receipt binds;"
echo "     here every spec the clause names must at least exist on disk."
tenancy013_missing=$(node -e '
const fs = require("fs");
const spec = fs.readFileSync("docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md", "utf8");
const start = spec.indexOf("### INV-TENANCY-013");
const end = spec.indexOf("\n### ", start + 5);
const clause = spec.slice(start, end);
const names = new Set(clause.match(/backend\/src\/[A-Za-z0-9_./-]+\.spec\.ts/g) || []);
const missing = [...names].filter((f) => !fs.existsSync(f));
if (names.size === 0) missing.push("(no spec named by INV-TENANCY-013)");
process.stdout.write(missing.join("\n"));
')
if [ -n "$tenancy013_missing" ]; then
  echo "FAIL: INV-TENANCY-013 names specs that do not exist:"
  printf '%s\n' "$tenancy013_missing"
  fail=1
fi
echo "     INV-CONTRACT-033: the exact-GET health-probe throttling exemption is proven by"
echo "     app-throttler.guard.spec.ts, which runs only in the canonical backend run (not here)."
# Uses a fake Docker binary and temporary Git repositories. It proves live
# environment values cannot reach the canonical container and that HEAD,
# staged/unstaged tracked changes, missing Jest summaries, low coverage, and a
# failed child all invalidate the receipt. It never runs the backend suite.
node_test_floor 'canonical backend verification proof' scripts/canonical-backend-verification.test.mjs 21
[ $? -ne 0 ] && fail=1
# Canonical verification owns a fresh anonymous node_modules volume and runs a
# fail-closed npm ci from the tracked lockfile before Prisma generation/testing.
# It never races focused tests through the shared writable bp_nm volume, and
# the receipt still records the exact dependency-input fingerprint.
node_test_floor 'canonical backend dependency binding' scripts/canonical-backend-verification-deps.test.mjs 10
[ $? -ne 0 ] && fail=1
node_test_floor 'quick verification fail-closed compatibility' scripts/quick-verify.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'R122 verification wiring' scripts/r122-verification-wiring.test.mjs 43
[ $? -ne 0 ] && fail=1
node_test_floor 'operational Supabase error handling' scripts/operational-supabase-errors.test.mjs 3
[ $? -ne 0 ] && fail=1

# The behavioral tests above prove the verifier can reject bad receipts; they
# do not prove the backend suite ran for THIS tree. The documented central
# battery runs `run` immediately before this local mirror. Re-check its receipt
# here so gate:local cannot certify delegated backend work without that exact
# HEAD/staged/unstaged/untracked backend source having passed the canonical
# Docker suite and coverage thresholds.
BACKEND_RECEIPT_OUT=$(node scripts/canonical-backend-verification.mjs check 2>&1)
BACKEND_RECEIPT_STATUS=$?
if [ "$BACKEND_RECEIPT_STATUS" -ne 0 ]; then
  echo "FAIL: no valid canonical backend receipt for the current source (exit $BACKEND_RECEIPT_STATUS):"
  printf '%s\n' "$BACKEND_RECEIPT_OUT" | tail -80
  echo "      Run: node scripts/canonical-backend-verification.mjs run"
  fail=1
else
  printf '%s\n' "$BACKEND_RECEIPT_OUT"
fi

```

### [28b] ci-local-gates PASS receipt is fail-closed and bound to HEAD, tree and gate script.

Source: `scripts/ci-local-gates.sh:1430-1435` at H.

Prerequisites: RECEIPT: Node stub-gate fixtures; real receipt requires clean
unchanged HEAD/tree/script/log hashes.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L48: `PASS`; not reusable for H.

Unknowns: Only selftest is wired here, not real local-gates run/check. Final-tip
receipt still required.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1433.

<!-- source-gate:28b:1430:1435 -->

```text
hr; echo "[28b] ci-local-gates PASS receipt is fail-closed and bound to HEAD, tree and gate script."
echo "     INV-VERIFY-088: the receipt self-test runs here against a stub gates script, since the"
echo "     real gates cannot run inside themselves. Tier A consumes the real receipt via 'check'."
node_test_floor 'ci-local gates receipt fail-closed' scripts/ci-local-gates-receipt.test.mjs 8
[ $? -ne 0 ] && fail=1

```

### [29] Portal CSP is singular, profile-driven, and not broadly widened (INV-SEC-002).

Source: `scripts/ci-local-gates.sh:1436-1442` at H.

Prerequisites: CSP: Node, portal profile/header source and fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L49: `PASS`; not reusable for H.

Unknowns: Static single-layer/profile verdict unknown; not deployed-header
measurement.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1437, L1439.

<!-- source-gate:29:1436:1442 -->

```text
hr; echo "[29] Portal CSP is singular, profile-driven, and not broadly widened (INV-SEC-002)."
node scripts/check-portal-csp.mjs --selftest && node scripts/check-portal-csp.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'portal CSP single layer and profile-driven target (INV-SEC-002)' \
  scripts/fr-010-portal-csp-single-layer.test.mjs 12
[ $? -ne 0 ] && fail=1

```

### [30] Verification workflows are wired and fail closed.

Source: `scripts/ci-local-gates.sh:1443-1470` at H.

Prerequisites: WORKFLOW: Python/Node, Semgrep for rule canary,
source/config/fixtures and Git recurrence fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L50: `TIMEOUT (>90 s)`; not reusable for H.

Unknowns: Verification/deploy-smoke/security/schema/branch/Semgrep subgates
independent and unobserved; no deployment by static guards.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1444, L1446, L1448, L1450, L1452, L1454, L1456, L1458, L1461, L1463, L1466,
L1468.

<!-- source-gate:30:1443:1470 -->

```text
hr; echo "[30] Verification workflows are wired and fail closed."
python3 scripts/test-verification-workflow-guards.py --selftest
[ $? -ne 0 ] && fail=1
python3 scripts/test-verification-workflow-guards.py
[ $? -ne 0 ] && fail=1
python3 scripts/test-deploy-smoke-workflows.py
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 deploy smoke fixture' scripts/g62-deploy-smoke.test.mjs 1
[ $? -ne 0 ] && fail=1
python3 scripts/test-security-workflow-guards.py
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 security workflow fixture' scripts/g62-security-workflow.test.mjs 1
[ $? -ne 0 ] && fail=1
python3 scripts/test-schema-validation-guards.py --selftest && python3 scripts/test-schema-validation-guards.py
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 schema validation fixture' scripts/g62-schema-validation.test.mjs 1
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-050: two-cycle branch graph recurrence behaviour."
python3 scripts/test-branch-graph-recurrence.py
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 branch recurrence fixture' scripts/g62-branch-recurrence.test.mjs 1
[ $? -ne 0 ] && fail=1
echo "     INV-CONC-037: no-queryraw-void-function Semgrep rule canary."
python3 scripts/test_brightpath_semgrep_rules.py
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 Semgrep behavior fixture' scripts/g62-semgrep.test.mjs 1
[ $? -ne 0 ] && fail=1

```

### [31] Vendored applied DDL matches supabase/migrations.

Source: `scripts/ci-local-gates.sh:1471-1496` at H.

Prerequisites: DDL: Node/source migration chain/vendored DDL/baseline and
scratch diff.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L51: `NOT RUN`; not reusable for H.

Unknowns: No Docker required. Applied-DDL and baseline freshness unknown; new
SQL inputs invalidate assumed freshness.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1477, L1480, L1494.

<!-- source-gate:31:1471:1496 -->

```text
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

```

### [32] Portal full Chromium E2E executes against a fresh production build.

Source: `scripts/ci-local-gates.sh:1497-1600` at H.

Prerequisites: BROWSER: portal builder/Chromium/Playwright/preview port, exact
no-live-backend env and JSON verifier fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L52: `NOT RUN`; not reusable for H.

Unknowns: Fresh build/full suite/identity-bound skip allocation unknown; use
workers2 when authorized. PWA disabled here; not enabled-worker proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1508, L1511, L1532, L1582, L1585.

<!-- source-gate:32:1497:1600 -->

```text
hr; echo "[32] Portal full Chromium E2E executes against a fresh production build."
# R106: the auth-bypass loop in apps/portal/e2e/security.spec.ts did
# `if (!response) continue` when the API was unreachable, so all four probes
# skipped their expect() and Playwright reported PASS — on the production
# deploy path. Retain that mutation-sensitive contract check, then run the
# complete 31-file Chromium suite. API- and credential-backed probes are
# deliberately given no live service or secrets and may skip only with the
# verifier's exact NOT VERIFIED allocation. The PWA case likewise runs here
# but is NOT VERIFIED because gate [40] separately rebuilds with PWA enabled
# and requires its offline proof (INV-VERIFY-008). Security's 14 local passes
# and seven live-API skips remain identity-bound inside the full report.
node_test_floor 'portal security E2E assertion contract' \
  apps/portal/e2e/security-spec-assertions.check.ts 9
[ $? -ne 0 ] && fail=1
node_test_floor 'portal full E2E JSON report contract' \
  scripts/verify-portal-security-report.test.mjs 19
[ $? -ne 0 ] && fail=1

PORTAL_SECURITY_BUILD_OUT=$(env \
  CI=true \
  NODE_ENV=production \
  NO_COLOR=1 \
  FORCE_COLOR=0 \
  VITE_API_URL=http://127.0.0.1:1/api/v1 \
  VITE_API_BASE_URL=http://127.0.0.1:1/api/v1 \
  VITE_SUPABASE_URL=http://127.0.0.1:54321 \
  VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-key-for-ci-testing \
  VITE_SUPABASE_PROJECT_ID=test-project \
  VITE_SENTRY_DSN= \
  VITE_POSTHOG_KEY= \
  VITE_RECAPTCHA_SITE_PUBLIC_KEY= \
  VITE_ENABLE_ANALYTICS=false \
  VITE_ENABLE_PWA=false \
  VITE_ENV=production \
  VITE_SANDBOX=1 \
  pnpm --filter @brightpath/portal build 2>&1)
PORTAL_SECURITY_BUILD_STATUS=$?
if [ "$PORTAL_SECURITY_BUILD_STATUS" -ne 0 ]; then
  echo "FAIL: portal full-E2E production build (exit $PORTAL_SECURITY_BUILD_STATUS):"
  printf '%s\n' "$PORTAL_SECURITY_BUILD_OUT" | tail -120
  echo "      Full portal E2E skipped: a stale dist tree must not be tested."
  fail=1
else
  PORTAL_SECURITY_REPORT=$(mktemp "/tmp/brightpath-portal-security.XXXXXX")
  PORTAL_SECURITY_REPORT_STATUS=$?
  if [ "$PORTAL_SECURITY_REPORT_STATUS" -ne 0 ] || [ -z "$PORTAL_SECURITY_REPORT" ]; then
    echo "FAIL: could not allocate the portal security JSON report (exit $PORTAL_SECURITY_REPORT_STATUS)."
    fail=1
  else
    PORTAL_SECURITY_OUT=$(env \
      CI=true \
      NODE_ENV=production \
      NO_COLOR=1 \
      FORCE_COLOR=0 \
      APP_URL=http://127.0.0.1:8080 \
      API_URL=http://127.0.0.1:1/api/v1 \
      E2E_REQUIRE_API=false \
      E2E_SERVE_BUILD=true \
      E2E_REQUIRE_SERVICE_WORKER=false \
      E2E_BACKEND_URL= \
      E2E_USER_EMAIL= \
      E2E_USER_PASSWORD= \
      E2E_ADMIN_EMAIL= \
      E2E_ADMIN_PASSWORD= \
      E2E_TEACHER_EMAIL= \
      E2E_TEACHER_PASSWORD= \
      E2E_PARENT_EMAIL= \
      E2E_PARENT_PASSWORD= \
      E2E_STUDENT_EMAIL= \
      E2E_STUDENT_PASSWORD= \
      E2E_FINANCE_EMAIL= \
      E2E_FINANCE_PASSWORD= \
      VITE_API_URL=http://127.0.0.1:1/api/v1 \
      VITE_API_BASE_URL=http://127.0.0.1:1/api/v1 \
      VITE_SUPABASE_URL=http://127.0.0.1:54321 \
      VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-key-for-ci-testing \
      VITE_SUPABASE_PROJECT_ID=test-project \
      VITE_SENTRY_DSN= \
      VITE_POSTHOG_KEY= \
      VITE_RECAPTCHA_SITE_PUBLIC_KEY= \
      VITE_ENABLE_ANALYTICS=false \
      VITE_ENABLE_PWA=false \
      VITE_ENV=production \
      VITE_SANDBOX=1 \
      PLAYWRIGHT_JSON_OUTPUT_FILE="$PORTAL_SECURITY_REPORT" \
      pnpm --filter @brightpath/portal exec playwright test \
        --reporter=json --fail-on-flaky-tests 2>&1)
    PORTAL_SECURITY_STATUS=$?
    PORTAL_SECURITY_VERIFY_OUT=$(node scripts/verify-portal-security-report.mjs \
      "$PORTAL_SECURITY_REPORT" 2>&1)
    PORTAL_SECURITY_VERIFY_STATUS=$?
    rm -f -- "$PORTAL_SECURITY_REPORT"
    if [ "$PORTAL_SECURITY_STATUS" -ne 0 ] \
        || [ "$PORTAL_SECURITY_VERIFY_STATUS" -ne 0 ]; then
      echo "FAIL: portal full E2E (Playwright exit $PORTAL_SECURITY_STATUS, report verifier exit $PORTAL_SECURITY_VERIFY_STATUS):"
      printf '%s\n' "$PORTAL_SECURITY_OUT" | tail -120
      printf '%s\n' "$PORTAL_SECURITY_VERIFY_OUT"
      fail=1
    else
      printf '%s\n' "$PORTAL_SECURITY_VERIFY_OUT"
    fi
  fi
fi

```

### [33] Portal tests may not vi.mock the module under test.

Source: `scripts/ci-local-gates.sh:1601-1638` at H.

Prerequisites: STATIC: Node/TypeScript parser/portal test corpus and detector
fixtures; file floor1500.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L53: `PASS`; not reusable for H.

Unknowns: Fixture/live results/corpus count unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1609, L1625.

<!-- source-gate:33:1601:1638 -->

```text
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

```

### [34] Portal vacuous-test ratchet. Gate [11] covers backend spec files

Source: `scripts/ci-local-gates.sh:1639-1668` at H.

Prerequisites: RATCHET: shell/Node/portal corpus/baseline, selftest floor67.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L54: `FAIL: `FAIL: portal vacuous tests
INCREASED (1443 -> 1444).``; not reusable for H.

Unknowns: Prior growth report not reproduced or refuted; current cases/debt/exit
unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1645, L1649, L1659.

<!-- source-gate:34:1639:1668 -->

```text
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
if [ "$VACUOUS_SELFTEST_STATUS" -ne 0 ] || [ "$VACUOUS_CASES" -lt 67 ]; then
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

```

### [34b] Backend vacuous-test ratchet (the residue gate [11] cannot see).

Source: `scripts/ci-local-gates.sh:1669-1685` at H.

Prerequisites: RATCHET: shared detector, backend SCAN_ROOT/TEST_SUFFIXES,
EXCLUDE_CATCH_SWALLOW=1, backend baseline, MIN_FILES1300/MIN_BLOCKS19000.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L55: `TIMEOUT (>90 s)`; not reusable for H.

Unknowns: Result/corpus/blocks unknown. This leg does not itself rerun [34]
selftest.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1681.

<!-- source-gate:34b:1669:1685 -->

```text
hr; echo "[34b] Backend vacuous-test ratchet (the residue gate [11] cannot see)."
echo "     Gate [11] ratchets try/catch-swallow blocks; gate [34] walks only"
echo "     apps/portal/src. A backend it() with NO assertion and NO swallow was"
echo "     invisible to both while still feeding the 99/99/99/81 coverage gate."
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

```

### [36] Portal tests must reference the product they claim to test.

Source: `scripts/ci-local-gates.sh:1686-1697` at H.

Prerequisites: STATIC: Node/Python parser deps, complete surface source/tests
and checker baselines/rules.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L57: `NOT RUN`; not reusable for H.

Unknowns: Every selftest/live result unknown. [38] includes Python
Flutter-money-scale scan, not Flutter execution; [39] needs no Deno.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1693, L1695.

<!-- source-gate:36:1686:1697 -->

```text
hr; echo "[36] Portal tests must reference the product they claim to test."
# 31 suites imported nothing but vitest and asserted on literals they had just
# written — including one that re-implemented sanitizeHTML inside the test while
# the real @/lib/input-sanitization (SecureForm, useFileUpload, bulk import) went
# untouched. Gate [33] needs a vi.mock to see a file and gate [34] needs a
# missing or tautological assertion; these had neither, so 411 green tests
# covered nothing. The checker selftests its classifier before it certifies.
node scripts/check-portal-orphan-tests.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-portal-orphan-tests.mjs apps/portal/src
[ $? -ne 0 ] && fail=1

```

### [37] A role RANK is never the authorization for a record.

Source: `scripts/ci-local-gates.sh:1698-1710` at H.

Prerequisites: STATIC: Node/Python parser deps, complete surface source/tests
and checker baselines/rules.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L58: `PASS`; not reusable for H.

Unknowns: Every selftest/live result unknown. [38] includes Python
Flutter-money-scale scan, not Flutter execution; [39] needs no Deno.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1706, L1708.

<!-- source-gate:37:1698:1710 -->

```text
hr; echo "[37] A role RANK is never the authorization for a record."
echo "     getRoleLevel(role) <= MAX_INVITER_LEVEL answers \"may this person"
echo "     invite someone\". Three edge functions used it to answer \"may this"
echo "     person read a child's grades\", which admits bursar/finance/professor"
echo "     /exam_officer (35), attachment_coordinator (34), industrial_liaison"
echo "     (33), games_master (32), platform_admin (5) and vendor (1). It was"
echo "     fixed in three separate rounds because each pass covered only the"
echo "     instances that had been reported — so it is enforced mechanically."
node scripts/check-role-rank-gates.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-role-rank-gates.mjs
[ $? -ne 0 ] && fail=1

```

### [38] A money Semgrep rule must match money as this repo spells it.

Source: `scripts/ci-local-gates.sh:1711-1721` at H.

Prerequisites: STATIC: Node/Python parser deps, complete surface source/tests
and checker baselines/rules.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L59: `NOT RUN`; not reusable for H.

Unknowns: Every selftest/live result unknown. [38] includes Python
Flutter-money-scale scan, not Flutter execution; [39] needs no Deno.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1716, L1717, L1718, L1719.

<!-- source-gate:38:1711:1721 -->

```text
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

```

### [39] Portal money is never formatted without saying WHICH money.

Source: `scripts/ci-local-gates.sh:1722-1732` at H.

Prerequisites: STATIC: Node/Python parser deps, complete surface source/tests
and checker baselines/rules.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L60: `NOT RUN`; not reusable for H.

Unknowns: Every selftest/live result unknown. [38] includes Python
Flutter-money-scale scan, not Flutter execution; [39] needs no Deno.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1730.

<!-- source-gate:39:1722:1732 -->

```text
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

```

### [40] The Flutter app analyzes clean and its whole suite passes.

Source: `scripts/ci-local-gates.sh:1733-1783` at H.

Prerequisites: FLUTTER: pinned SDK, Dart/pub deps/generated parts/analyzer/test
resources.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L61: `NOT RUN`; not reusable for H.

Unknowns: build_runner/analyze/full tests floor2916 unknown. No PWA-enabled
build in this block despite old [32] comment.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1735, L1743, L1744, L1750, L1757, L1759, L1763, L1765, L1771, L1775, L1780.

<!-- source-gate:40:1733:1783 -->

```text
hr; echo "[40] The Flutter app analyzes clean and its whole suite passes."
echo "     This script calls itself a local mirror of the CI gates, but it"
echo "     never ran flutter at all: gate [22] only checks the WORKFLOW's"
echo "     trigger/failure wiring statically and gate [4] only counts lines."
echo "     That is how 196 broken Flutter tests and an exit-1 analyze sat in"
echo "     the tree with all 39 other gates green. flutter-ci.yml would have"
echo "     caught it, but only after a push — which is exactly the gap a local"
echo "     mirror exists to close. The floor is the no-silent-shrink guard:"
echo "     a runner that dies early reports few tests, not zero."
FLUTTER_MIN_TESTS=2916
if ! command -v flutter >/dev/null 2>&1; then
  echo "FAIL: flutter is not on PATH, so this gate cannot run."
  echo "      A skipped check is the failure mode this file exists to prevent."
  echo "      Install Flutter (apps/flutter/.fvmrc pins the version) or run the"
  echo "      gates in the CI image, which installs it via subosito/flutter-action."
  fail=1
else
  FLUTTER_BUILD_OUT=$(cd apps/flutter && dart run build_runner build 2>&1)
  FLUTTER_BUILD_STATUS=$?
  if [ "$FLUTTER_BUILD_STATUS" -ne 0 ]; then
    echo "FAIL: Flutter generated parts (exit $FLUTTER_BUILD_STATUS):"
    printf '%s\n' "$FLUTTER_BUILD_OUT" | tail -30
    fail=1
  fi
  FLUTTER_ANALYZE_OUT=$(cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter analyze 2>&1)
  if [ $? -ne 0 ]; then
    echo "FAIL: flutter analyze (errors, warnings, and infos are fatal):"
    printf '%s\n' "$FLUTTER_ANALYZE_OUT" | tail -40
    fail=1
  else
    echo "PASS: flutter analyze — 0 errors, 0 warnings, 0 infos"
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

```

### [58] Flutter transport trust fails closed in every build.

Source: `scripts/ci-local-gates.sh:1784-1794` at H.

Prerequisites: STATIC: Node/Flutter trust-boundary source and mutation fixtures
floor25.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L80: `NOT RUN`; not reusable for H.

Unknowns: Static scanner not SDK/analyzer evidence; all legs unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1788, L1791, L1792.

<!-- source-gate:58:1784:1794 -->

```text
hr; echo "[58] Flutter transport trust fails closed in every build."
echo "     INV-SEC-021: API and health endpoints require HTTPS; application"
echo "     callbacks, custom trust/socket factories, cleartext/debug trust"
echo "     exceptions, and pre-ADR pin activation remain mechanically absent."
node_test_floor 'Flutter transport-trust mutation proof' \
  scripts/check-flutter-transport-trust.test.mjs 25
[ $? -ne 0 ] && fail=1
node scripts/check-flutter-transport-trust.mjs --selftest \
  && node scripts/check-flutter-transport-trust.mjs
[ $? -ne 0 ] && fail=1

```

### [41] Spec-driven development: every rule is a clause, every gate

Source: `scripts/ci-local-gates.sh:1795-1831` at H.

Prerequisites: GOVERNANCE: Node/compatible Python,
clauses/lifecycle/release-authority/Blueprint inputs and unittest deps.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L62:
`FAIL: 41.10 graph contract (cause 1 below); 41.1-41.9, 41.11, 41.12 PASS`; not
reusable for H.

Unknowns: Long AND chain short-circuits later children; each needs its own
outcome. Runtime compatibility/fixtures/structure/catalogue unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1809, L1812, L1815, L1816, L1817, L1818, L1819, L1820, L1821, L1823, L1825,
L1826, L1829.

<!-- source-gate:41:1795:1831 -->

```text
hr; echo "[41] Spec-driven development: every rule is a clause, every gate"
echo "     is traceable to one. docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md"
echo "     is the loop's source of truth. Forty-two gates had accumulated with"
echo "     no written statement of WHICH guarantee each one protects, so a"
echo "     weakened gate was indistinguishable from a deliberately narrowed"
echo "     one, and the invariants in CLAUDE.md were violated dozens of times"
echo "     because prose in a rules file is not a check. Cited paths must be"
echo "     runner-wired checks or suite-collected tests; human agent controls"
echo "     are separately ratcheted as PROCESS rather than mechanical proof."
echo "     INV-VERIFY-056: blueprint bytes, classifications, candidates,"
echo "     dispositions, and semantic-review provenance are exact; mutable work may"
echo "     remain explicitly incomplete, but incomplete work cannot freeze an anchor."
echo "     INV-VERIFY-061: every gate banner label is unique, so a clause citing"
echo "     gate [N] names exactly one gate; the traceability check refuses a repeat."
node_test_floor 'duplicate gate label mutation proof' \
  scripts/check-spec-traceability-duplicate-gates.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'release-authority readiness checker follows the refusal to its helper' \
  scripts/check-release-authority-readiness.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'BFF owner-decision env contract' scripts/check-bff-config-contract.test.mjs 1 && \
  node_test_floor 'masterpiece lifecycle hostile fixtures' scripts/check-masterpiece-lifecycle.test.mjs 34 && \
  node scripts/check-spec-traceability.mjs --selftest && node scripts/check-spec-traceability.mjs && \
  node scripts/check-masterpiece-lifecycle.mjs --selftest && node scripts/check-masterpiece-lifecycle.mjs && \
  node scripts/check-release-authority-readiness.mjs --selftest && \
  node scripts/check-release-authority-readiness.mjs && \
  python_test_floor 'blueprint reconciliation mutation proofs' 23 \
    scripts/masterpiece/test_blueprint_reconciliation.py && \
  python_test_floor 'detector execution contract proofs' 136 \
    scripts/masterpiece/test_detector_contract.py && \
  python3 scripts/masterpiece/build_blueprint_task_catalog.py --root . --check && \
  python3 scripts/masterpiece/blueprint_reconciliation.py --root . --structure
[ $? -ne 0 ] && fail=1

node_test_floor 'G6.2 Blueprint fixtures' scripts/g62-blueprint.test.mjs 2
[ $? -ne 0 ] && fail=1

```

### [42] DTO validation bounds fit the columns they ultimately write.

Source: `scripts/ci-local-gates.sh:1832-1839` at H.

Prerequisites: STATIC: Node/TypeScript parser, complete backend/Edge/web/Flutter
source, applied DDL/OpenAPI/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L63: `PASS`; not reusable for H.

Unknowns: All selftest/fixture/live legs unobserved. [44] two scanners; [45a]
detector plus independent zero witness. Reading SDK source needs no SDK runtime.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1837.

<!-- source-gate:42:1832:1839 -->

```text
hr; echo "[42] DTO validation bounds fit the columns they ultimately write."
echo "     INV-CONTRACT-007: @Max, @MaxLength and bounded numeric regexes"
echo "     are useful only when the accepted value fits the destination; a"
echo "     database overflow turns an actionable field-level 400 into a 500."
echo "     The explicit binding ratchet fails closed when either end moves."
node scripts/check-dto-column-bounds.mjs --selftest && node scripts/check-dto-column-bounds.mjs
[ $? -ne 0 ] && fail=1

```

### [43] Shipped code may depend only on the applied database schema.

Source: `scripts/ci-local-gates.sh:1840-1847` at H.

Prerequisites: STATIC: Node/TypeScript parser, complete backend/Edge/web/Flutter
source, applied DDL/OpenAPI/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L64: `PASS`; not reusable for H.

Unknowns: All selftest/fixture/live legs unobserved. [44] two scanners; [45a]
detector plus independent zero witness. Reading SDK source needs no SDK runtime.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1845.

<!-- source-gate:43:1840:1847 -->

```text
hr; echo "[43] Shipped code may depend only on the applied database schema."
echo "     INV-CONTRACT-008 / INV-CONTRACT-031 / INV-VERIFY-011 / INV-VERIFY-023: literal/indirect RPC,"
echo "     raw-SQL custom-function/table, Prisma delegate/column references resolve against"
echo "     APPLIED DDL with qualifier-independent parsers. Pending test doubles"
echo "     are labelled as undeployed; every known blocker is ratcheted."
node scripts/check-applied-schema-deps.mjs --selftest && node scripts/check-applied-schema-deps.mjs
[ $? -ne 0 ] && fail=1

```

### [44] An invokable subject needs a behavioural regression proof.

Source: `scripts/ci-local-gates.sh:1848-1858` at H.

Prerequisites: STATIC: Node/TypeScript parser, complete backend/Edge/web/Flutter
source, applied DDL/OpenAPI/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L65: `NOT RUN`; not reusable for H.

Unknowns: All selftest/fixture/live legs unobserved. [44] two scanners; [45a]
detector plus independent zero witness. Reading SDK source needs no SDK runtime.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1854, L1856.

<!-- source-gate:44:1848:1858 -->

```text
hr; echo "[44] An invokable subject needs a behavioural regression proof."
echo "     INV-VERIFY-024: reading source proves only that a guard exists and"
echo "     stays green when the guard is neutered. Exported/injectable, hard-wired"
echo "     and unexported text-only handler buckets are independently ratcheted"
echo "     across Edge, backend, portal, marketing, and Flutter; legitimate"
echo "     source-driven class/topology sweeps require explicit structural proof."
node scripts/check-behavioural-proofs.mjs --selftest && node scripts/check-behavioural-proofs.mjs
[ $? -ne 0 ] && fail=1
node scripts/check-cross-surface-source-proofs.mjs --selftest && node scripts/check-cross-surface-source-proofs.mjs
[ $? -ne 0 ] && fail=1

```

### [45] Supabase edge writes must inspect the resolved error result.

Source: `scripts/ci-local-gates.sh:1859-1867` at H.

Prerequisites: STATIC: Node/TypeScript parser, complete backend/Edge/web/Flutter
source, applied DDL/OpenAPI/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L66: `PASS`; not reusable for H.

Unknowns: All selftest/fixture/live legs unobserved. [44] two scanners; [45a]
detector plus independent zero witness. Reading SDK source needs no SDK runtime.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1863, L1865.

<!-- source-gate:45:1859:1867 -->

```text
hr; echo "[45] Supabase edge writes must inspect the resolved error result."
echo "     INV-CONC-003: supabase-js resolves failed writes as { error }; it"
echo "     does not throw. The detector walks every deployable edge source,"
echo "     fails closed on a shrunken corpus, and is ratcheted at zero."
node_test_floor 'edge unchecked-write detector proof' scripts/scan-edge-unchecked-writes.test.mjs 24
[ $? -ne 0 ] && fail=1
node scripts/scan-edge-unchecked-writes.mjs --selftest && node scripts/scan-edge-unchecked-writes.mjs
[ $? -ne 0 ] && fail=1

```

### [45a] Browser Supabase Auth and Functions failures must be observed.

Source: `scripts/ci-local-gates.sh:1868-1880` at H.

Prerequisites: STATIC: Node/TypeScript parser, complete backend/Edge/web/Flutter
source, applied DDL/OpenAPI/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L67: `NOT RUN`; not reusable for H.

Unknowns: All selftest/fixture/live legs unobserved. [44] two scanners; [45a]
detector plus independent zero witness. Reading SDK source needs no SDK runtime.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1875, L1876, L1877, L1878.

<!-- source-gate:45a:1868:1880 -->

```text
hr; echo "[45a] Browser Supabase Auth and Functions failures must be observed."
echo "     INV-CONC-005: auth-js and functions-js resolve ordinary failures as"
echo "     { error }; rejection-only catch blocks cannot see them. The detector"
echo "     parses every Portal and marketing production source, rejects unknown"
echo "     SDK spellings and corpus shrinkage, and ratchets unchecked sites at zero."
echo "     The recorded population is zero since ADR-005, so an independent text"
echo "     witness fails if it finds an Auth/Functions call or client import there."
node scripts/check-browser-supabase-resolved-errors.mjs --selftest \
  && node scripts/check-browser-supabase-resolved-errors.mjs \
  && node scripts/check-browser-supabase-zero-witness.mjs --selftest \
  && node scripts/check-browser-supabase-zero-witness.mjs
[ $? -ne 0 ] && fail=1

```

### [46] Whole Nest request objects use runtime-validatable DTO classes.

Source: `scripts/ci-local-gates.sh:1881-1886` at H.

Prerequisites: STATIC: Node/TypeScript parser, complete backend/Edge/web/Flutter
source, applied DDL/OpenAPI/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L68: `PASS`; not reusable for H.

Unknowns: All selftest/fixture/live legs unobserved. [44] two scanners; [45a]
detector plus independent zero witness. Reading SDK source needs no SDK runtime.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1884.

<!-- source-gate:46:1881:1886 -->

```text
hr; echo "[46] Whole Nest request objects use runtime-validatable DTO classes."
echo "     INV-CONTRACT-011: Record/any/interfaces disappear at runtime, so"
echo "     the global ValidationPipe cannot whitelist or validate their fields."
node scripts/check-controller-dto-bindings.mjs --selftest && node scripts/check-controller-dto-bindings.mjs
[ $? -ne 0 ] && fail=1

```

### [47] Prisma native date/money types match the applied DDL.

Source: `scripts/ci-local-gates.sh:1887-1892` at H.

Prerequisites: STATIC: Node/TypeScript parser, complete backend/Edge/web/Flutter
source, applied DDL/OpenAPI/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L69: `PASS`; not reusable for H.

Unknowns: All selftest/fixture/live legs unobserved. [44] two scanners; [45a]
detector plus independent zero witness. Reading SDK source needs no SDK runtime.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1890.

<!-- source-gate:47:1887:1892 -->

```text
hr; echo "[47] Prisma native date/money types match the applied DDL."
echo "     INV-TIME-002: schema.prisma alone cannot prove the production column"
echo "     precision/type; compare it to baseline plus vendored applied DDL."
node scripts/check-prisma-applied-native-types.mjs --selftest && node scripts/check-prisma-applied-native-types.mjs
[ $? -ne 0 ] && fail=1

```

### [48] Clean-sweep state is derived from frozen, exclusive evidence.

Source: `scripts/ci-local-gates.sh:1893-1958` at H.

Prerequisites: GOVERNANCE: Python/Node, reachability/state/corpus contracts and
isolated Git/lock/test fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L70: `NOT RUN`; not reusable for H.

Unknowns: All live/module/runner/recovery/loop and background control-plane
floor114 results unknown. Full runner cleanup outside tonight authorization.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1911, L1914, L1919, L1922, L1925, L1928, L1931, L1933, L1935, L1937, L1939.

<!-- source-gate:48:1893:1958 -->

```text
hr; echo "[48] Clean-sweep state is derived from frozen, exclusive evidence."
echo "     INV-VERIFY-026/INV-VERIFY-027/INV-VERIFY-028/INV-VERIFY-030/"
echo "     INV-VERIFY-031/INV-VERIFY-032/INV-VERIFY-033/INV-VERIFY-034/"
echo "     INV-VERIFY-045/INV-VERIFY-046/INV-VERIFY-047/INV-VERIFY-048/"
echo "     INV-VERIFY-049/INV-VERIFY-050/INV-VERIFY-051: exact lane"
echo "     + recovered-fleet receipts, every"
echo "     historical-origin roll-forward, manifest-derived <=40-file angle/surface,"
echo "     frozen repeat identity,"
echo "     bounded detector fan-out, canonical ordered verification, explicit origin"
echo "     correction, an exact live-tree reachability denominator, source-exact"
echo "     candidates, durable repeat replay, and mode-safe atomic publication"
echo "     reject mutations; detector execution is binary/model/config pinned,"
echo "     sensitivity-calibrated at the production envelope, and event-durable."
# test_control_plane.py is the slow module (114 tests). It runs in the
# background while the fast modules run, and the gate still waits for it:
# its exit status AND its test-count floor decide PASS.
_bg_dir="$(mktemp -d)"
_bg_cp_pid="$_bg_dir/pid"
python3 scripts/masterpiece/reachability.py --check
[ $? -ne 0 ] && fail=1
# Start slow test in background
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest \
  scripts/masterpiece/test_control_plane.py \
  >"$_bg_dir/out" 2>&1 &
echo $! > "$_bg_cp_pid"
# Run fast tests synchronously (one call per module so floor check is accurate)
python_test_floor 'masterpiece coverage-contract proofs' 10 \
  scripts/masterpiece/test_coverage_contract.py
[ $? -ne 0 ] && fail=1
python_test_floor 'masterpiece loop-learning proofs' 24 \
  scripts/masterpiece/test_loop_learning.py
[ $? -ne 0 ] && fail=1
python_test_floor 'masterpiece reachability proofs' 8 \
  scripts/masterpiece/test_reachability.py
[ $? -ne 0 ] && fail=1
python_test_floor 'masterpiece fix-waves proofs' 4 \
  scripts/masterpiece/test_fix_waves.py
[ $? -ne 0 ] && fail=1
node_test_floor 'masterpiece frozen-runner mutation proof' scripts/masterpiece/run-round.test.mjs 48
[ $? -ne 0 ] && fail=1
node_test_floor 'masterpiece archived-workflow recovery proof' scripts/masterpiece/recover-clause-workflow.test.mjs 5
[ $? -ne 0 ] && fail=1
python3 scripts/masterpiece/loop.py --self-test
[ $? -ne 0 ] && fail=1
python3 scripts/masterpiece/loop.py status >/dev/null
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 audit control fixtures' scripts/g62-audit-controls.test.mjs 3
[ $? -ne 0 ] && fail=1
# Wait for the background slow test
if [ -f "$_bg_cp_pid" ]; then
  _cp_pid=$(cat "$_bg_cp_pid")
  echo "Waiting for control-plane test (PID $_cp_pid) …"
  wait "$_cp_pid"
  _cp_rc=$?
  _cp_tests=$(awk '/^Ran [0-9]+ tests? in / {print $2}' "$_bg_dir/out" | tail -1)
  _cp_tests=${_cp_tests:-0}
  if [ "$_cp_rc" -ne 0 ] || [ "$_cp_tests" -lt 114 ]; then
    echo "FAIL: control-plane proofs (exit $_cp_rc, $_cp_tests tests, floor 114)"
    tail -30 "$_bg_dir/out"
    fail=1
  else
    echo "PASS: control-plane proofs ($_cp_tests tests, floor 114)"
  fi
  rm -rf "$_bg_dir"
fi

```

### [49] New web styling uses MUI sx/styled; Tailwind debt only shrinks.

Source: `scripts/ci-local-gates.sh:1959-1965` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L71: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1963.

<!-- source-gate:49:1959:1965 -->

```text
hr; echo "[49] New web styling uses MUI sx/styled; Tailwind debt only shrinks."
echo "     INV-STRUCT-008: an existing utility initializer is grandfathered"
echo "     only at its exact path and normalized shape. Moving it into a new"
echo "     component is new Tailwind code even when the total count is flat."
node scripts/check-web-mui-only.mjs --selftest && node scripts/check-web-mui-only.mjs
[ $? -ne 0 ] && fail=1

```

### [50] Async Flutter tests wait for causes, not scheduler-turn counts.

Source: `scripts/ci-local-gates.sh:1966-1971` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L72: `NOT RUN`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1969.

<!-- source-gate:50:1966:1971 -->

```text
hr; echo "[50] Async Flutter tests wait for causes, not scheduler-turn counts."
echo "     INV-VERIFY-029: a fixed number of event-loop turns is load-dependent;"
echo "     causal waits remain bounded by a real elapsed-time deadline."
node scripts/check-flutter-async-test-waits.mjs --selftest && node scripts/check-flutter-async-test-waits.mjs
[ $? -ne 0 ] && fail=1

```

### [51] Exhaustive pagers have a throwing materialisation ceiling.

Source: `scripts/ci-local-gates.sh:1972-1978` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L73: `NOT RUN`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1976.

<!-- source-gate:51:1972:1978 -->

```text
hr; echo "[51] Exhaustive pagers have a throwing materialisation ceiling."
echo "     INV-TRUTH-006: completing a capped read may not trade a wrong answer"
echo "     for an outage or a silent truncation. Every accumulating pager is"
echo "     classified, corpus-floored, mutation-proven, and ratcheted."
node scripts/scan-unbounded-materialization.mjs --selftest && node scripts/scan-unbounded-materialization.mjs
[ $? -ne 0 ] && fail=1

```

### [52] Supabase-js and nested Prisma reads use only applied schema.

Source: `scripts/ci-local-gates.sh:1979-1984` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L74: `NOT RUN`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1982.

<!-- source-gate:52:1979:1984 -->

```text
hr; echo "[52] Supabase-js and nested Prisma reads use only applied schema."
echo "     INV-CONTRACT-008: gate [43] covers RPCs/top-level Prisma/raw SQL; this"
echo "     complementary resolver covers PostgREST chains and relation includes."
node scripts/scan-unapplied-schema-deps.mjs --selftest && node scripts/scan-unapplied-schema-deps.mjs
[ $? -ne 0 ] && fail=1

```

### [53] Published query filters survive the global validation pipe.

Source: `scripts/ci-local-gates.sh:1985-1990` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L75: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1988.

<!-- source-gate:53:1985:1990 -->

```text
hr; echo "[53] Published query filters survive the global validation pipe."
echo "     INV-CONTRACT-009: OpenAPI and @ApiQuery keys must be whitelisted by"
echo "     the complete query DTO, while genuinely unknown keys stay rejected."
node scripts/scan-query-contract-drift.mjs --selftest && node scripts/scan-query-contract-drift.mjs
[ $? -ne 0 ] && fail=1

```

### [54] Every client-input binding is runtime validated.

Source: `scripts/ci-local-gates.sh:1991-2000` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L76: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L1998.

<!-- source-gate:54:1991:2000 -->

```text
hr; echo "[54] Every client-input binding is runtime validated."
echo "     INV-SEC-008: emitted Nest metatypes, validating pipes, the global"
echo "     ValidationPipe, and OpenAPI request bodies must agree end to end."
echo "     INV-CONTRACT-038: a client scalar is validated by a DTO at the boundary;"
echo "     the gate sees the binding only, not the DTO rules: the controller and"
echo "     helpers specs run under npm test; the integration spec runs only in"
echo "     .github/workflows/backend-deploy.yml, not in this script."
node scripts/check-endpoint-dto-binding.mjs --selftest && node scripts/check-endpoint-dto-binding.mjs
[ $? -ne 0 ] && fail=1

```

### [55] Database schema and privilege changes execute only as migrations.

Source: `scripts/ci-local-gates.sh:2001-2008` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L77: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2004, L2006.

<!-- source-gate:55:2001:2008 -->

```text
hr; echo "[55] Database schema and privilege changes execute only as migrations."
echo "     INV-CONTRACT-013: repository utilities cannot transmit arbitrary SQL"
echo "     or apply direct DDL outside the reviewed, ordered migration ledger."
node_test_floor 'migration-only DDL guard regression suite' scripts/check-migration-only-ddl.test.mjs 12
[ $? -ne 0 ] && fail=1
node scripts/check-migration-only-ddl.mjs --selftest && node scripts/check-migration-only-ddl.mjs
[ $? -ne 0 ] && fail=1

```

### [56] Structured success responses publish concrete OpenAPI schemas.

Source: `scripts/ci-local-gates.sh:2009-2018` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L78: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2012, L2015, L2016.

<!-- source-gate:56:2009:2018 -->

```text
hr; echo "[56] Structured success responses publish concrete OpenAPI schemas."
echo "     INV-CONTRACT-023: a generated client cannot consume description-only"
echo "     2xx metadata as the object, array, or page the server actually emits."
node_test_floor 'OpenAPI response-schema shrink-only maintenance path' \
  scripts/check-openapi-response-schemas.test.mjs 5
[ $? -ne 0 ] && fail=1
node scripts/check-openapi-response-schemas.mjs --selftest \
  && node scripts/check-openapi-response-schemas.mjs
[ $? -ne 0 ] && fail=1

```

### [57] Ratchet maintenance can only tighten reviewed debt.

Source: `scripts/ci-local-gates.sh:2019-2032` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L79: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2023, L2026, L2029, L2030.

<!-- source-gate:57:2019:2032 -->

```text
hr; echo "[57] Ratchet maintenance can only tighten reviewed debt."
echo "     INV-VERIFY-038: missing/malformed baselines, growth, identity swaps,"
echo "     cross-counter subsidies, stale concurrent writers, and equality writes"
echo "     all fail closed; every maintenance-capable script is registered."
node_test_floor 'shared shrink-only ratchet mutation proof' \
  scripts/shrink-only-ratchet.test.mjs 15
[ $? -ne 0 ] && fail=1
node_test_floor 'ratchet bootstrap proposal read-only proof' \
  scripts/ratchet-bootstrap-proposals.test.mjs 5
[ $? -ne 0 ] && fail=1
node scripts/check-ratchet-maintenance-policy.mjs --selftest \
  && node scripts/check-ratchet-maintenance-policy.mjs
[ $? -ne 0 ] && fail=1

```

### [59] Portal promises are awaited, handled, or voided.

Source: `scripts/ci-local-gates.sh:2033-2039` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L81: `TIMEOUT (>150 s)`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2037, L2038.

<!-- source-gate:59:2033:2039 -->

```text
hr; echo "[59] Portal promises are awaited, handled, or voided."
echo "     INV-TRUTH-027: an unhandled rejection in apps/portal is a silent UI"
echo "     failure. no-floating-promises/no-misused-promises debt is a"
echo "     shrink-only fingerprint multiset; a fixed site cannot pay for a new one."
node scripts/portal-floating-promises-ratchet.mjs --selftest \
  && node scripts/portal-floating-promises-ratchet.mjs
[ $? -ne 0 ] && fail=1
```

### [62] Every public table created by a migration enables RLS and a policy.

Source: `scripts/ci-local-gates.sh:2040-2048` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L84: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2044, L2046.

<!-- source-gate:62:2040:2048 -->

```text
hr; echo "[62] Every public table created by a migration enables RLS and a policy."
echo "     INV-TENANCY-010: replaying supabase/migrations in order, each public"
echo "     table needs ENABLE ROW LEVEL SECURITY, a CREATE POLICY, and a tenant_id"
echo "     column or a reasoned entry in the closed control-plane catalogue."
node scripts/check-migration-rls.mjs --selftest && node scripts/check-migration-rls.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'migration RLS lint mutation proof' scripts/check-migration-rls.test.mjs 70
[ $? -ne 0 ] && fail=1

```

### [63] The published API stays backward compatible with the released snapshot.

Source: `scripts/ci-local-gates.sh:2049-2057` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L85: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2052, L2053, L2055.

<!-- source-gate:63:2049:2057 -->

```text
hr; echo "[63] The published API stays backward compatible with the released snapshot."
echo "     INV-CONTRACT-032: removed operations/2xx fields, new required inputs,"
echo "     narrowed enums and changed types are refused unless reviewed."
node scripts/check-openapi-breaking.mjs --selftest \
  && node scripts/check-openapi-breaking.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'OpenAPI breaking-change mutation proof' scripts/check-openapi-breaking.test.mjs 18
[ $? -ne 0 ] && fail=1

```

### [64] No merge-conflict markers in tracked or working-tree text files.

Source: `scripts/ci-local-gates.sh:2058-2065` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L86: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2060, L2061, L2063.

<!-- source-gate:64:2058:2065 -->

```text
hr; echo "[64] No merge-conflict markers in tracked or working-tree text files."
echo "     INV-VERIFY-059: a start/separator/end marker triple fails the build."
node scripts/check-conflict-markers.mjs --selftest \
  && node scripts/check-conflict-markers.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'conflict-marker gate mutation proof' scripts/check-conflict-markers.test.mjs 11
[ $? -ne 0 ] && fail=1

```

### [35] Every tree-walking gate asserts it scanned something.

Source: `scripts/ci-local-gates.sh:2066-2075` at H.

Prerequisites: STATIC: Node/Python/ESLint parser deps as invoked, named roots
and exact baselines/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L56: `PASS`; not reusable for H.

Unknowns: All fixture/selftest/live outcomes unknown. [54] integration not run
here; [56] not full wire behavior; [57] no debt update; [59] ESLint-backed scan.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2071, L2073.

<!-- source-gate:35:2066:2075 -->

```text
hr; echo "[35] Every tree-walking gate asserts it scanned something."
# Enforced mechanically because fixing it by sweep failed three times: gates
# 1/2/4, then 3 + the backend ratchet, then 5/10/16 — each pass covered the
# reported instances rather than all of them. A find/grep over a missing tree
# returns nothing, and nothing found reads as nothing wrong.
node scripts/check-gate-floors.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-gate-floors.mjs
[ $? -ne 0 ] && fail=1

```

### [60] Migrations rebuild the schema from empty and match Prisma (INV-DATA-001).

Source: `scripts/ci-local-gates.sh:2076-2097` at H.

Prerequisites: REPLAY: Node drift/replay fixtures; Docker/Prisma/local Supabase
CLI+images/config/seed/full migrations for real selftest.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L82: `NOT RUN`; not reusable for H.

Unknowns: Forbidden real replay stops/removes shared stack and plants SQL.
Future authorization must own/release /private/tmp/bp-supabase-stack.lock. Unit
fixtures not replay.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2082, L2084, L2086, L2088, L2090, L2095.

<!-- source-gate:60:2076:2097 -->

```text
hr; echo "[60] Migrations rebuild the schema from empty and match Prisma (INV-DATA-001)."
# First the Docker-free specs: the drift diff (every mutation kind incl. @ignore) and
# the replay script's fail-closed paths (dead daemon, failed stop, empty/partial log).
# scripts/pglite-whole-chain-replay.test.mjs proves the PGlite-tier replay's corpus floor (gate [35]).
# Each spec runs under its own test-count floor: `node --test` silently skips a path
# that no longer exists, so a deleted spec must fail here rather than shrink the total.
node_test_floor 'Prisma schema drift diff' scripts/prisma-schema-drift.test.mjs 41
[ $? -ne 0 ] && fail=1
node_test_floor 'Prisma schema drift attributes' scripts/prisma-schema-drift-attrs.test.mjs 62
[ $? -ne 0 ] && fail=1
node_test_floor 'migration replay fail-closed paths' scripts/check-migration-replay.test.mjs 15
[ $? -ne 0 ] && fail=1
node_test_floor 'migration replay known lists' scripts/migration-replay-known-lists.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'PGlite whole-chain replay corpus floor' scripts/pglite-whole-chain-replay.test.mjs 5
[ $? -ne 0 ] && fail=1
# Then the real replay. Needs a running Docker daemon + backend deps. A dead daemon
# exits 2 and FAILS the gate: an empty replay log must never read as green. Leaves
# the local stack stopped.
bash scripts/check-migration-replay.sh --selftest
[ $? -ne 0 ] && fail=1

```

### [65] Runner placement and local-runner routing hold for every workflow.

Source: `scripts/ci-local-gates.sh:2098-2113` at H.

Prerequisites: GOVERNANCE: Node runner/workflow/bootstrap fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L87: `PASS`; not reusable for H.

Unknowns: Static routing/bootstrap tests unobserved; not evidence of actual
hosted run.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2103, L2106, L2109, L2111.

<!-- source-gate:65:2098:2113 -->

```text
hr; echo "[65] Runner placement and local-runner routing hold for every workflow."
echo "     INV-VERIFY-050: the runner-placement rule fails a workflow that"
echo "     walks zero jobs (floor 1), so an emptied workflow proves nothing."
echo "     INV-VERIFY-050: every non-privileged pull_request job routes through"
echo "     vars.BP_LINUX_RUNNER; hosted exemptions are a closed, reasoned list."
node_test_floor 'privileged runner-placement rule zero-job floor and local-runner routing' \
  scripts/privileged-runner-rule.test.mjs 42
[ $? -ne 0 ] && fail=1
node_test_floor 'governance bootstrap source and required-context hostile cases' \
  scripts/check-governance-bootstrap-source.test.mjs 30
[ $? -ne 0 ] && fail=1
node scripts/check-governance-bootstrap-source.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-governance-bootstrap-source.mjs
[ $? -ne 0 ] && fail=1

```

### [66] Ledger-integrity derivation for the masterpiece convergence rule.

Source: `scripts/ci-local-gates.sh:2114-2134` at H.

Prerequisites: GOVERNANCE/BUILD: Python/Node/ledger/state/regression hashes, 3
unittest modules floor71, live ledger and built catalogue/receipt inputs.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L88: `PASS`; not reusable for H.

Unknowns: Derivation, catalogue floor12 and retained receipt fixtures
unobserved. Prior component note not whole-gate receipt.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2123, L2128, L2130, L2132.

<!-- source-gate:66:2114:2134 -->

```text
hr; echo "[66] Ledger-integrity derivation for the masterpiece convergence rule."
echo "     INV-VERIFY-067/069/073/074/075: critical-category hypotheses, cycle budget"
echo "     (K >= 4, M <= 3), redesign and residual caps, and CLOSED regression-test"
echo "     hash pins are derived from state.json by ledger_integrity.py. Clauses"
echo "     INV-VERIFY-066/068/070/071/072/076/077/078 are PROCESS, not checked here."
echo "     INV-VERIFY-053(2): the module-convergence decision is proven by test_convergence_decision.py."
echo "     INV-VERIFY-053/077 (G8.3): test_anchor_invalidation.py changes one bound source,"
echo "     control, evidence or clause input in a real git fixture and proves the audit input"
echo "     fingerprint of the frozen anchor no longer matches (the anchor is historical)."
python_test_floor 'ledger-integrity derivation, convergence decision and anchor invalidation proofs' 71 \
  scripts/masterpiece/test_ledger_integrity.py \
  scripts/masterpiece/test_convergence_decision.py \
  scripts/masterpiece/test_anchor_invalidation.py
[ $? -ne 0 ] && fail=1
python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .
[ $? -ne 0 ] && fail=1
node_test_floor 'G2.2 removed duplicate orphan build bindings' scripts/backend-build-catalogue.test.mjs 12
[ $? -ne 0 ] && fail=1
node_test_floor 'G2.2 retained build receipt' scripts/backend-build-receipt.test.mjs 2
[ $? -ne 0 ] && fail=1

```

### [69] Migration versions are unique, names are YYYYMMDDHHMMSS_snake.sql, and new migrations sort after the merge base (INV-DATA-005).

Source: `scripts/ci-local-gates.sh:2135-2142` at H.

Prerequisites: ORDER: Node, complete Git history/base, migration
filenames/fixtures; CI helper can fetch only under GITHUB_ACTIONS and shallow
checkout.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L91: `PASS`; not reusable for H.

Unknowns: No fetch here. Future offline execution needs local base; origin/dev
at H may yield empty diff, not requested 90e4486ce5 comparison.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2136, L2139, L2140.

<!-- source-gate:69:2135:2142 -->

```text
hr; echo "[69] Migration versions are unique, names are YYYYMMDDHHMMSS_snake.sql, and new migrations sort after the merge base (INV-DATA-005)."
node_test_floor 'migration-order gate rules and fail-closed fixtures' \
  scripts/check-migration-order.test.mjs 20
[ $? -ne 0 ] && fail=1
mo_base=$(bash scripts/check-migration-order-ci.sh) || fail=1
node scripts/check-migration-order.mjs --selftest && node scripts/check-migration-order.mjs ${mo_base:+--base "$mo_base"}
[ $? -ne 0 ] && fail=1

```

### [67] Every path a product declaration names resolves at HEAD (INV-VERIFY-083).

Source: `scripts/ci-local-gates.sh:2143-2152` at H.

Prerequisites: DECLARATION: Python/Node/tracked HEAD
paths/documents/floors/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L89: `PASS`; not reusable for H.

Unknowns: [67] HEAD not unstaged state; [68] tracked Markdown. Final-commit
battery still needed; no gate run.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2148, L2150.

<!-- source-gate:67:2143:2152 -->

```text
hr; echo "[67] Every path a product declaration names resolves at HEAD (INV-VERIFY-083)."
echo "     A PR that deletes or renames a file must not leave a product task or"
echo "     boundary naming it: a stale declaration would be found later, far from"
echo "     the cause. Read paths must be tracked at HEAD; write paths need a HEAD"
echo "     parent directory. The working tree is never consulted."
python3 scripts/check-declared-paths-exist.py --selftest && python3 scripts/check-declared-paths-exist.py
[ $? -ne 0 ] && fail=1
python_test_floor 'declared-path gate mutation proofs' 17 scripts/masterpiece/test_declared_paths_exist.py
[ $? -ne 0 ] && fail=1

```

### [68] Third-party source text never enters the repository's documents.

Source: `scripts/ci-local-gates.sh:2153-2165` at H.

Prerequisites: DECLARATION: Python/Node/tracked HEAD
paths/documents/floors/fixtures.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L90: `PASS`; not reusable for H.

Unknowns: [67] HEAD not unstaged state; [68] tracked Markdown. Final-commit
battery still needed; no gate run.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2159, L2162, L2163.

<!-- source-gate:68:2153:2165 -->

```text
hr; echo "[68] Third-party source text never enters the repository's documents."
echo "     INV-STRUCT-011: a study of AGPL/GPL software (Canvas LMS, Canvas"
echo "     Android) records behaviour and path:line evidence, never the source"
echo "     statement, grep output, fenced source block or UI string at that line."
echo "     PR #343 carried ten such lines inside its evidence JSON while stating"
echo "     none existed. Floor: MIN_FILES tracked Markdown files, or the scan fails."
node_test_floor 'third-party source-text detector mutation proof' \
  scripts/check-third-party-source-text.test.mjs 15
[ $? -ne 0 ] && fail=1
node scripts/check-third-party-source-text.mjs --selftest \
  && node scripts/check-third-party-source-text.mjs
[ $? -ne 0 ] && fail=1

```

### [70] Roles E2E static verification (check, typecheck, lint) runs and fails the build (INV-VERIFY-085).

Source: `scripts/ci-local-gates.sh:2166-2188` at H.

Prerequisites: ROLES STATIC: pnpm/tsx/tsc/ESLint, role check files and loopback
synthetic config, floor225.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L92: `NOT RUN`; not reusable for H.

Unknowns: Check/typecheck/lint, not browser journeys/live DB. All exits/totals
unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2174.

<!-- source-gate:70:2166:2188 -->

```text
hr; echo "[70] Roles E2E static verification (check, typecheck, lint) runs and fails the build (INV-VERIFY-085)."
echo "     The check suite needs the loopback Supabase env; the floor fails a suite"
echo "     that shrinks to nothing while the verify command still exits zero."
ROLES_VERIFY_FLOOR=225
ROLES_VERIFY_OUT=$(env CI=true NO_COLOR=1 FORCE_COLOR=0 \
  VITE_SUPABASE_URL=http://127.0.0.1:54321 \
  VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-key-for-ci-testing \
  VITE_SUPABASE_PROJECT_ID=local \
  pnpm --filter @brightpath/portal e2e:roles:verify 2>&1)
ROLES_VERIFY_STATUS=$?
ROLES_VERIFY_TESTS=$(printf '%s\n' "$ROLES_VERIFY_OUT" | awk '$1=="ℹ" && $2=="tests" && $3 ~ /^[0-9]+$/ { print $3 }' | tail -1)
ROLES_VERIFY_PASS=$(printf '%s\n' "$ROLES_VERIFY_OUT" | awk '$1=="ℹ" && $2=="pass" && $3 ~ /^[0-9]+$/ { print $3 }' | tail -1)
ROLES_VERIFY_TESTS=${ROLES_VERIFY_TESTS:-0}; ROLES_VERIFY_PASS=${ROLES_VERIFY_PASS:-0}
if [ "$ROLES_VERIFY_STATUS" -ne 0 ] \
    || [ "$ROLES_VERIFY_TESTS" -lt "$ROLES_VERIFY_FLOOR" ] \
    || [ "$ROLES_VERIFY_PASS" -ne "$ROLES_VERIFY_TESTS" ]; then
  echo "FAIL: roles E2E static verification (exit $ROLES_VERIFY_STATUS, $ROLES_VERIFY_PASS/$ROLES_VERIFY_TESTS, floor $ROLES_VERIFY_FLOOR):"
  printf '%s\n' "$ROLES_VERIFY_OUT"
  fail=1
else
  echo "PASS ($ROLES_VERIFY_PASS/$ROLES_VERIFY_TESTS, floor $ROLES_VERIFY_FLOOR)"
fi

```

### [71] Self-host deploy tests run, and the set they run is non-empty (INV-VERIFY-086).

Source: `scripts/ci-local-gates.sh:2189-2249` at H.

Prerequisites: SELFHOST: Bash/Git/Node/Python/OpenSSL/archive utilities,
Docker/Compose and pinned Caddy image. Regression source runs real Caddy
config/HTTP probes on isolated containers/networks as well as mocked backup
cases. The separate mandatory backup/restore owns a pinned PostgreSQL Docker
container. Synthetic env-example configuration and host-visible bind-mount
scratch paths are also inputs.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L93: `NOT RUN`; not reusable for H.

Unknowns: Every config suite/shell regression/real backup restore unknown. Tests
create synthetic env and cleanup outputs outside tonight read-only scope; no
real deployment.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2213, L2215, L2217, L2219, L2221, L2226, L2239.

<!-- source-gate:71:2189:2249 -->

```text
hr; echo "[71] Self-host deploy tests run, and the set they run is non-empty (INV-VERIFY-086)."
echo "     deploy/selfhost/tests is run by no other gate. Each test file runs here by its"
echo "     literal path, and a file in the directory that no line below names FAILS, so a"
echo "     new test cannot sit unrun. A missing or emptied tree FAILS: a find over a missing"
echo "     directory returns nothing, which must not read as nothing wrong (gate [35])."
selfhost_files=$(find deploy/selfhost/tests -maxdepth 1 -type f \( -name '*.test.mjs' -o -name '*.sh' \) | sort)
selfhost_count=$(printf '%s\n' "$selfhost_files" | grep -c '[^[:space:]]')
if [ "$selfhost_count" -lt 2 ]; then
  echo "FAIL: deploy/selfhost/tests holds $selfhost_count test file(s) (floor 2)."
  fail=1
fi
for selfhost_f in $selfhost_files; do
  case "$selfhost_f" in
    deploy/selfhost/tests/crontab-example.test.mjs|deploy/selfhost/tests/regression.sh) ;;
    deploy/selfhost/tests/backend-env-passthrough.test.mjs) ;; # INV-VERIFY-095, floor below
    deploy/selfhost/tests/staging-release-root.test.mjs) ;; # INV-AUTHZ-045, floor below
    deploy/selfhost/tests/envoy-query-apikey.test.mjs) ;; # run by regression.sh (test_envoy_query_apikey_linear)
    deploy/selfhost/tests/synthetic-seed.test.mjs) ;; # run by regression.sh (test_synthetic_seed_contract)
    deploy/selfhost/tests/release-authority-preflight.test.mjs) ;; # ADR-007 RELEASE-AUTH-AC-012, floor below
    deploy/selfhost/tests/backup-restore.test.mjs) ;; # P6 restore proof, disposable db container below
    deploy/selfhost/tests/edge-functions-profile.test.mjs) ;; # optional edge runtime profile, floor below
    *) echo "FAIL: $selfhost_f is not run by gate [71]; add it with its literal path."; fail=1 ;;
  esac
done
node_test_floor 'self-host crontab example contract' deploy/selfhost/tests/crontab-example.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'self-host backend env pass-through (INV-VERIFY-095)' deploy/selfhost/tests/backend-env-passthrough.test.mjs 7
[ $? -ne 0 ] && fail=1
node_test_floor 'staging release root generator (INV-AUTHZ-045)' deploy/selfhost/tests/staging-release-root.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'release-authority read-only preflight refuses without boot material (ADR-007 AC-012)' deploy/selfhost/tests/release-authority-preflight.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'optional edge runtime profile: off by default, internal network only, pinned, read-only' deploy/selfhost/tests/edge-functions-profile.test.mjs 6
[ $? -ne 0 ] && fail=1
# The backup -> fresh-restore proof needs a database container and SKIPS without one; a skip is
# not an executed test (INV-VERIFY-086). The runner owns a disposable container of the pinned
# self-host db image and removes exactly that container. Floor 1, every test passing, none skipped.
selfhost_backup_out=$(bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs 2>&1)
selfhost_backup_status=$?
selfhost_backup_tests=$(printf '%s\n' "$selfhost_backup_out" | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
selfhost_backup_pass=$(printf '%s\n' "$selfhost_backup_out" | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
selfhost_backup_tests=${selfhost_backup_tests:-0}; selfhost_backup_pass=${selfhost_backup_pass:-0}
if [ "$selfhost_backup_status" -ne 0 ] || [ "$selfhost_backup_tests" -lt 1 ] \
    || [ "$selfhost_backup_pass" -ne "$selfhost_backup_tests" ]; then
  echo "FAIL: self-host backup/restore proof (exit $selfhost_backup_status, $selfhost_backup_pass/$selfhost_backup_tests, floor 1):"
  printf '%s\n' "$selfhost_backup_out"
  fail=1
else
  echo "PASS deploy/selfhost/tests/backup-restore.test.mjs ($selfhost_backup_pass/$selfhost_backup_tests, floor 1)"
fi
selfhost_out=$(bash deploy/selfhost/tests/regression.sh 2>&1)
selfhost_status=$?
selfhost_pass=$(printf '%s\n' "$selfhost_out" | grep -c '^PASS ')
if [ "$selfhost_status" -ne 0 ] || [ "$selfhost_pass" -lt 1 ] || printf '%s\n' "$selfhost_out" | grep -q '^FAIL '; then
  echo "FAIL: deploy/selfhost/tests/regression.sh (exit $selfhost_status, $selfhost_pass passed):"
  printf '%s\n' "$selfhost_out" | tail -n 40
  fail=1
else
  echo "PASS deploy/selfhost/tests/regression.sh ($selfhost_pass passed)"
fi

```

### [72] Feature 14 persistence contract: exact schema, scope classes, namespaces, JSON boundary.

Source: `scripts/ci-local-gates.sh:2250-2261` at H.

Prerequisites: PERSISTENCE: Node/PGlite, migration/persistence fixtures, source
DDL/DTO contracts/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L94: `PASS`; not reusable for H.

Unknowns: [72] not intended-field approval; [73] includes
review/FR007/system-email budgets/FR015. All unknown. PGlite requires no
shared-stack lock.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2255, L2258, L2259.

<!-- source-gate:72:2250:2261 -->

```text
hr; echo "[72] Feature 14 persistence contract: exact schema, scope classes, namespaces, JSON boundary."
echo "     INV-TENANCY-029: FR-001 intended fields are PROPOSAL unless Prisma, the ordered"
echo "     migration and DTO/OpenAPI all carry them; FR-014 tenant_id / NOT NULL leaf"
echo "     organization_id or a reviewed closed catalogue class; FR-006 authority"
echo "     namespaces; FR-008 registered JSON extensions. Shrink-only fingerprint baseline."
node_test_floor 'domain persistence contract shrink-only maintenance path' \
  scripts/check-domain-persistence-contract.test.mjs 3
[ $? -ne 0 ] && fail=1
node scripts/check-domain-persistence-contract.mjs --selftest \
  && node scripts/check-domain-persistence-contract.mjs
[ $? -ne 0 ] && fail=1

```

### [73] New migrations pass feature-14 review; history tables are append-only.

Source: `scripts/ci-local-gates.sh:2262-2277` at H.

Prerequisites: PERSISTENCE: Node/PGlite, migration/persistence fixtures, source
DDL/DTO contracts/baselines.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L95: `PASS`; not reusable for H.

Unknowns: [72] not intended-field approval; [73] includes
review/FR007/system-email budgets/FR015. All unknown. PGlite requires no
shared-stack lock.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2266, L2268, L2273, L2275.

<!-- source-gate:73:2262:2277 -->

```text
hr; echo "[73] New migrations pass feature-14 review; history tables are append-only."
echo "     INV-TENANCY-030: each table created at/after the review cutoff has static RLS,"
echo "     USING + WITH CHECK policies, a tenant/school access-path index, a restore note"
echo "     and, for history tables, raising BEFORE UPDATE, BEFORE DELETE and BEFORE TRUNCATE triggers."
node scripts/check-migration-review.mjs --selftest && node scripts/check-migration-review.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'migration review mutation proof' scripts/fixtures/migration-review/FR-007.migration-review.test.mjs 39
[ $? -ne 0 ] && fail=1
# The system-email budget migration on a real engine (in-process PGlite): the DENIED audit shape and
# the one-statement budget charge read from the shipped store source. It needs the root PGlite
# dependency, which the workflow-guard-tests job does not install, so it is registered here.
node_test_floor 'system-email budgets on PGlite' scripts/system-email-budgets.pglite.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'history append-only mutation proof' scripts/fixtures/migration-review/FR-015.history-append-only.test.mjs 21
[ $? -ne 0 ] && fail=1

```

### [74] A local green artifact is never labelled release-ready.

Source: `scripts/ci-local-gates.sh:2278-2283` at H.

Prerequisites: LABEL: Node release-label fixtures/trusted receipt adapters.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L96: `PASS`; not reusable for H.

Unknowns: Fixture not production profile approval; no test run.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2281.

<!-- source-gate:74:2278:2283 -->

```text
hr; echo "[74] A local green artifact is never labelled release-ready."
echo "     INV-VERIFY-092: guarded release labels need five verified receipts from a"
echo "     configured source; per-channel labels need a verified profile approval."
node_test_floor 'release label guard' scripts/check-release-label.US-14.6.test.mjs 12
[ $? -ne 0 ] && fail=1

```

### [82] Country evidence stays falsifiable until the evidence runner accepts it (INV-VERIFY-093).

Source: `scripts/ci-local-gates.sh:2284-2295` at H.

Prerequisites: COUNTRY: backend ts-node/TypeScript, country-evidence
records/CLI.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L104: `PASS`; not reusable for H.

Unknowns: Validation not activation; CLI unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2288.

<!-- source-gate:82:2284:2295 -->

```text
hr; echo "[82] Country evidence stays falsifiable until the evidence runner accepts it (INV-VERIFY-093)."
echo "     Feature 11: every docs/product/country-evidence JSON record is validated."
echo "     An ENABLED label, a personal-data-shaped value, a broken evidential record"
echo "     or a missing directory fails. A green run admits nothing."
if ( cd backend && npx --no-install ts-node --transpile-only \
  ../backend/src/common/country-profiles/evidence-records.cli.ts ); then
  echo "PASS evidence-records.cli"
else
  echo "FAIL: evidence-records.cli (INV-VERIFY-093)"
  fail=1
fi

```

### [83] Cross-repo backend contract proofs run where their evidence lives (INV-VERIFY-010).

Source: `scripts/ci-local-gates.sh:2296-2422` at H.

Prerequisites: CROSS-REPO: Node/PGlite and host-visible
backend/supabase/docs/apps source.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L105: `NOT RUN`; not reusable for H.

Unknowns: Each child individually floored; backend-only canonical mount cannot
substitute. None ran.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2300, L2303, L2306, L2309, L2312, L2315, L2318, L2321, L2324, L2327, L2330,
L2333, L2336, L2339, L2342, L2345, L2348, L2351, L2354, L2357, L2360, L2363,
L2366, L2369, L2372, L2375, L2378, L2381, L2384, L2387, L2390, L2393, L2396,
L2399, L2402, L2405, L2408, L2411, L2414, L2417, L2419.

<!-- source-gate:83:2296:2422 -->

```text
hr; echo "[83] Cross-repo backend contract proofs run where their evidence lives (INV-VERIFY-010)."
echo "     The canonical backend receipt mounts only backend/. Assertions that read"
echo "     supabase/, docs/, apps/ or other repository files run here instead, where"
echo "     a missing file throws. Floors equal the exact number of moved tests."
node_test_floor 'cross-repo migration DDL contracts' \
  scripts/cross-repo-contracts/migration-text-contracts.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo inbound callback edge functions' \
  scripts/cross-repo-contracts/inbound-provider-callback-edge.test.mjs 6
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo academic-versions--FR-021.cohort-capacity-guard' \
  scripts/cross-repo-contracts/academic-versions--FR-021.cohort-capacity-guard.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo assets--asset-register-cells' \
  scripts/cross-repo-contracts/assets--asset-register-cells.test.mjs 8
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo auth--bff-mfa.pglite' \
  scripts/cross-repo-contracts/auth--bff-mfa.pglite.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo auth-ceremonies--auth-abuse-budget.ddl' \
  scripts/cross-repo-contracts/auth-ceremonies--auth-abuse-budget.ddl.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'LB-34 shared-NAT login rush script: host gate, seed key names, refusal classes (INV-SEC-093)' \
  scripts/lb34-shared-nat-login-rush.test.mjs 27
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo domain-persistence--FR-016.decimal-string-contract' \
  scripts/cross-repo-contracts/domain-persistence--FR-016.decimal-string-contract.test.mjs 8
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo identity--identity-FR-023-FR-016-FR-013-records' \
  scripts/cross-repo-contracts/identity--identity-FR-023-FR-016-FR-013-records.test.mjs 12
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo institution-rules--institution-rules-sc-004' \
  scripts/cross-repo-contracts/institution-rules--institution-rules-sc-004.test.mjs 57
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo library--library-offline-boundary' \
  scripts/cross-repo-contracts/library--library-offline-boundary.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo assets--FR-009.stock-projection-backfill' \
  scripts/cross-repo-contracts/assets--FR-009.stock-projection-backfill.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo audit--platform-audit-fr-004-fr-007' \
  scripts/cross-repo-contracts/audit--platform-audit-fr-004-fr-007.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo auth-ceremonies--fr-002-password-ceremony' \
  scripts/cross-repo-contracts/auth-ceremonies--fr-002-password-ceremony.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo auth--web-credentials--fr-008-unsafe-cookie-request-policy' \
  scripts/cross-repo-contracts/auth--web-credentials--fr-008-unsafe-cookie-request-policy.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo auth--web-credentials--fr-012-refresh-cas-terminal-fence' \
  scripts/cross-repo-contracts/auth--web-credentials--fr-012-refresh-cas-terminal-fence.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo clinical-billing--clinical-billing.FR-008' \
  scripts/cross-repo-contracts/clinical-billing--clinical-billing.FR-008.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo clinical-medication--clinical-medication.FR-001' \
  scripts/cross-repo-contracts/clinical-medication--clinical-medication.FR-001.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo common--graph-provider-data-exchange-fr-003' \
  scripts/cross-repo-contracts/common--graph-provider-data-exchange-fr-003.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo export--cohort-export-us-52-3-fr-011-fr-018' \
  scripts/cross-repo-contracts/export--cohort-export-us-52-3-fr-011-fr-018.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo files--lifecycle--fr-007-capability-custody' \
  scripts/cross-repo-contracts/files--lifecycle--fr-007-capability-custody.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo finance-adjustments--legacy--FR-009.legacy-currency' \
  scripts/cross-repo-contracts/finance-adjustments--legacy--FR-009.legacy-currency.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo finance-adjustments--rows--FR-013' \
  scripts/cross-repo-contracts/finance-adjustments--rows--FR-013.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo grades--FR-006.grade-max-exact' \
  scripts/cross-repo-contracts/grades--FR-006.grade-max-exact.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo tvet--tvet-placement-result-fr-013' \
  scripts/cross-repo-contracts/tvet--tvet-placement-result-fr-013.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo common--fr-016-fr-017-pin-policy' \
  scripts/cross-repo-contracts/common--fr-016-fr-017-pin-policy.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo common--graph-department-acceptance-rows-fr003-006' \
  scripts/cross-repo-contracts/common--graph-department-acceptance-rows-fr003-006.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo common--graph-domain-persistence-acceptance' \
  scripts/cross-repo-contracts/common--graph-domain-persistence-acceptance.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo common--graph-provider-custody-acceptance' \
  scripts/cross-repo-contracts/common--graph-provider-custody-acceptance.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo auth--roles.guard' \
  scripts/cross-repo-contracts/auth--roles.guard.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo session-replay--us-42-8-replay-off-by-default' \
  scripts/cross-repo-contracts/session-replay--us-42-8-replay-off-by-default.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo staff--us-17-1-payroll-separation' \
  scripts/cross-repo-contracts/staff--us-17-1-payroll-separation.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo staff--fr-012-hr-payroll-separation' \
  scripts/cross-repo-contracts/staff--fr-012-hr-payroll-separation.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo staff--payroll--payroll-register-cells' \
  scripts/cross-repo-contracts/staff--payroll--payroll-register-cells.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo staff--work-leave--FR-012.leave-ledger' \
  scripts/cross-repo-contracts/staff--work-leave--FR-012.leave-ledger.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo tenancy-lifecycle--tenancy-acceptance.FR-001' \
  scripts/cross-repo-contracts/tenancy-lifecycle--tenancy-acceptance.FR-001.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo grades--scale-trigram-search.pglite' \
  scripts/cross-repo-contracts/grades--scale-trigram-search.pglite.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo queues--scale-job-dead-letter.pglite' \
  scripts/cross-repo-contracts/queues--scale-job-dead-letter.pglite.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo identity--identity-FR-012-US-21.8-propagation' \
  scripts/cross-repo-contracts/identity--identity-FR-012-US-21.8-propagation.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo common--workflow-contract--FR-004.transition-record' \
  scripts/cross-repo-contracts/common--workflow-contract--FR-004.transition-record.test.mjs 3
node_test_floor 'cross-repo auth--inv-sec-080-template' \
  scripts/cross-repo-contracts/auth--inv-sec-080-template.test.mjs 2
[ $? -ne 0 ] && fail=1

```

### [84] Backend jest suites that read repository files run on the host (INV-VERIFY-010, INV-VERIFY-097).

Source: `scripts/ci-local-gates.sh:2423-2465` at H.

Prerequisites: REPO JEST: Jest/ts-jest/tslib, host repository
files/config/parser.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L106: `NOT RUN`; not reusable for H.

Unknowns: Suite floor346 and mount-scope selftest/live unknown. Future execution
requires maxWorkers3/exact runTestsByPath; current runner lacks worker flag.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2432, L2433, L2446, L2451, L2453.

<!-- source-gate:84:2423:2465 -->

```text
hr; echo "[84] Backend jest suites that read repository files run on the host (INV-VERIFY-010, INV-VERIFY-097)."
echo "     The canonical backend receipt mounts only backend/, so tests that read"
echo "     supabase/, docs/, apps/ or other files outside it live in"
echo "     *.repo-contract.test.ts (not collected there) and run here via"
echo "     jest.repo-contract.config.js, where a missing file throws."
echo "     INV-VERIFY-097: a spec that the canonical jest config collects must read"
echo "     nothing outside backend/; check-backend-jest-mount-scope.mjs resolves every"
echo "     __dirname/process.cwd() path a spec can compute and fails on an escape."
echo "     The floor equals the exact number of moved tests."
jest_repo_contract_floor() { # jest_repo_contract_floor <floor>
  _jr_out=$(cd backend && npx jest -c jest.repo-contract.config.js --silent 2>&1)
  _jr_status=$?
  _jr_total=$(printf '%s\n' "$_jr_out" | sed -n 's/^Tests:.* \([0-9][0-9]*\) total.*/\1/p' | tail -1)
  _jr_pass=$(printf '%s\n' "$_jr_out" | sed -n 's/^Tests:.* \([0-9][0-9]*\) passed.*/\1/p' | tail -1)
  _jr_total=${_jr_total:-0}; _jr_pass=${_jr_pass:-0}
  if [ "$_jr_status" -ne 0 ] || [ "$_jr_total" -lt "$1" ] || [ "$_jr_pass" -ne "$_jr_total" ]; then
    echo "FAIL: backend repo-contract jest (exit $_jr_status, $_jr_pass/$_jr_total, floor $1):"
    printf '%s\n' "$_jr_out" | tail -n 60
    return 1
  fi
  echo "PASS ($_jr_pass/$_jr_total, floor $1)"
  return 0
}
jest_repo_contract_floor 346
[ $? -ne 0 ] && fail=1

# INV-VERIFY-097: no jest-collected backend spec may resolve a path above
# backend/, where the canonical mount has nothing to read.
node scripts/check-backend-jest-mount-scope.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-backend-jest-mount-scope.mjs
[ $? -ne 0 ] && fail=1

# Feature 80 supply-chain gates [75]-[81]. Every scanner below proves a
# non-empty population per target and none ends in a concealed success: a
# removed target, a zero population, a scanner error or an expired exception
# FAILS (FR-012, US-80.3). Scratch directories come from mktemp; they are removed
# on success and kept (path echoed) on failure so the evidence can be read.
sc_scratch() { # sc_scratch <label>: prints a fresh scratch directory or nothing
  _sc_dir=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-$1.XXXXXX" 2>/dev/null)
  if [ -n "$_sc_dir" ] && [ -d "$_sc_dir" ]; then printf '%s\n' "$_sc_dir"; fi
}

```

### [75] No secret-shaped variable carries a public build prefix (INV-SEC-065).

Source: `scripts/ci-local-gates.sh:2466-2476` at H.

Prerequisites: SECRET-BOUNDARY: Node/build deps/env-example inputs/public-prefix
fixtures; [76] fresh portal+marketing canary builds.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L97: `PASS`; not reusable for H.

Unknowns: No env file/example contents read here.
Scans/builds/log/encoding/artifact results unknown; canaries do not authorize
secret inspection.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2471, L2474.

<!-- source-gate:75:2466:2476 -->

```text
hr; echo "[75] No secret-shaped variable carries a public build prefix (INV-SEC-065)."
echo "     FR-007: VITE_, NEXT_PUBLIC_ and EXPO_PUBLIC_ values are compiled into"
echo "     browser bundles. Workflows, portal and marketing sources and the env"
echo "     examples are scanned with a floor per root; a missing root or example"
echo "     file is a removed target and fails."
node_test_floor 'FR-007 public-prefix scanner rules and per-root floors' \
  scripts/feature-80-fr-007-public-secret-prefix.test.mjs 7
[ $? -ne 0 ] && fail=1
node scripts/check-public-secret-prefix.mjs --selftest && node scripts/check-public-secret-prefix.mjs
[ $? -ne 0 ] && fail=1

```

### [76] Client builds with server-secret canaries leak no canary (INV-SEC-066).

Source: `scripts/ci-local-gates.sh:2477-2502` at H.

Prerequisites: SECRET-BOUNDARY: Node/build deps/env-example inputs/public-prefix
fixtures; [76] fresh portal+marketing canary builds.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L98: `PASS (with helper; see note)`; not
reusable for H.

Unknowns: No env file/example contents read here.
Scans/builds/log/encoding/artifact results unknown; canaries do not authorize
secret inspection.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2478, L2485, L2488, L2495.

<!-- source-gate:76:2477:2502 -->

```text
hr; echo "[76] Client builds with server-secret canaries leak no canary (INV-SEC-066)."
node_test_floor 'G6.2 secret canary fixture' scripts/g62-secret-canary.test.mjs 1
[ $? -ne 0 ] && fail=1
echo "     FR-010: one random canary per server-secret name from the committed env"
echo "     examples; portal and marketing are built with them and every artifact"
echo "     plus its build log is scanned raw, base64, hex and URL-encoded (large files"
echo "     in overlapping chunks, never skipped). A failed build, an empty log or an"
echo "     empty artifact proves nothing and fails."
node_test_floor 'FR-010 canary generation, encodings and target floors' \
  scripts/feature-80-fr-010-secret-canary.test.mjs 10
[ $? -ne 0 ] && fail=1
node scripts/secret-canary-scan.mjs --selftest
[ $? -ne 0 ] && fail=1
SC_CANARY_DIR=$(sc_scratch canary-build)
if [ -z "$SC_CANARY_DIR" ]; then
  echo "FAIL: could not allocate the canary build directory."
  fail=1
else
  if node scripts/secret-canary-scan.mjs build --out "$SC_CANARY_DIR"; then
    rm -rf "$SC_CANARY_DIR"
  else
    echo "     Canary build logs and artifacts kept for inspection: $SC_CANARY_DIR"
    fail=1
  fi
fi

```

### [77] Supply-chain exceptions expire to failure; the workspace audit gates at HIGH (INV-SEC-067).

Source: `scripts/ci-local-gates.sh:2503-2533` at H.

Prerequisites: AUDIT: pnpm/production locks/network advisories/retained
JSON+stderr+status/live exceptions.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L99: `PASS (with helper; see note)`; not
reusable for H.

Unknowns: Network forbidden; no real audit. Adapter/selftest/live HIGH threshold
and expiry decisions unknown; threshold unchanged.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2507, L2509, L2512, L2517, L2520, L2522, L2525.

<!-- source-gate:77:2503:2533 -->

```text
hr; echo "[77] Supply-chain exceptions expire to failure; the workspace audit gates at HIGH (INV-SEC-067)."
echo "     FR-011/FR-012/US-80.3: security/supply-chain-exceptions.json is the only"
echo "     exception channel. An expired or incomplete entry fails, an advisory muted"
echo "     in package.json pnpm.auditConfig without a live entry fails, and the"
echo "     production pnpm audit fails on a missing lockfile, a scanner error, a zero"
echo "     population, an unknown severity or an uncovered HIGH/CRITICAL finding."
node_test_floor 'FR-012 scanner-evidence adapter and muted-advisory rules' \
  scripts/feature-80-fr-012-scanner-evidence.test.mjs 9
[ $? -ne 0 ] && fail=1
node_test_floor 'US-80.3 removed target and expired exception fail the CLI' \
  scripts/feature-80-us-80-3-scans-cannot-pass-silently.test.mjs 9
[ $? -ne 0 ] && fail=1
SC_AUDIT_DIR=$(sc_scratch pnpm-audit)
if [ -z "$SC_AUDIT_DIR" ]; then
  echo "FAIL: could not allocate the pnpm audit report directory."
  fail=1
else
  pnpm audit --prod --json > "$SC_AUDIT_DIR/pnpm-audit.json" 2> "$SC_AUDIT_DIR/pnpm-audit.err"
  SC_AUDIT_STATUS=$?
  node scripts/check-supply-chain-exceptions.mjs --selftest && node scripts/check-supply-chain-exceptions.mjs \
    --pnpm-audit "$SC_AUDIT_DIR/pnpm-audit.json" --audit-status "$SC_AUDIT_STATUS" --threshold HIGH
  if [ $? -ne 0 ]; then
    echo "     pnpm audit exit $SC_AUDIT_STATUS; last stderr lines:"
    tail -n 20 "$SC_AUDIT_DIR/pnpm-audit.err"
    echo "     Audit report kept for inspection: $SC_AUDIT_DIR"
    fail=1
  else
    rm -rf "$SC_AUDIT_DIR"
  fi
fi

```

### [78] Security overrides agree between the root and backend manifests (INV-STRUCT-005).

Source: `scripts/ci-local-gates.sh:2534-2543` at H.

Prerequisites: OVERRIDE: Node/root+backend manifests/fixtures floor6.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L100: `PASS`; not reusable for H.

Unknowns: Selftest/live manifest comparison unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2538, L2541.

<!-- source-gate:78:2534:2543 -->

```text
hr; echo "[78] Security overrides agree between the root and backend manifests (INV-STRUCT-005)."
echo "     FR-021: package.json pnpm.overrides and backend/package.json overrides"
echo "     must pin the same specifier for every shared package. Each manifest must"
echo "     contribute overrides; an emptied block is a removed target, not agreement."
node_test_floor 'FR-021 cross-manifest override rules and manifest floors' \
  scripts/feature-80-fr-021-override-consistency.test.mjs 6
[ $? -ne 0 ] && fail=1
node scripts/check-override-consistency.mjs --selftest && node scripts/check-override-consistency.mjs
[ $? -ne 0 ] && fail=1

```

### [79] Every deployable surface yields a CycloneDX 1.5 SBOM bound to its lockfile (INV-SEC-068).

Source: `scripts/ci-local-gates.sh:2544-2568` at H.

Prerequisites: SBOM: Node/npm/npx/tar/committed locks/integrity-pinned pnpm
sbom/pinned CycloneDX npm.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L101: `NOT RUN`; not reusable for H.

Unknowns: Package acquisition paths need approved network or proven cache; none
attempted. Every selftest/surface SBOM/verify closure unknown.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2545, L2549, L2553, L2561.

<!-- source-gate:79:2544:2568 -->

```text
hr; echo "[79] Every deployable surface yields a CycloneDX 1.5 SBOM bound to its lockfile (INV-SEC-068)."
node_test_floor 'G6.2 SBOM acceptance fixtures' scripts/g62-sbom.test.mjs 1
[ $? -ne 0 ] && fail=1
echo "     FR-022/O-80-6: one SBOM per surface from its committed lockfile only: backend"
echo "     by the exact pinned @cyclonedx/cyclonedx-npm (--package-lock-only), portal and"
echo "     marketing by the exact, integrity-pinned pnpm sbom (--lockfile-only --prod)."
echo "     verify fails on a missing SBOM, wrong format, zero components, a lockfile"
echo "     digest different from the committed lockfile, or components that do not"
echo "     cover the surface's production closure in that lockfile."
node_test_floor 'FR-022 SBOM evaluation, lockfile binding, closure coverage and surface floor' \
  scripts/feature-80-fr-022-sbom.test.mjs 13
[ $? -ne 0 ] && fail=1
SC_SBOM_DIR=$(sc_scratch sbom)
if [ -z "$SC_SBOM_DIR" ]; then
  echo "FAIL: could not allocate the SBOM directory."
  fail=1
else
  if node scripts/sbom.mjs --selftest && node scripts/sbom.mjs all "$SC_SBOM_DIR"; then
    rm -rf "$SC_SBOM_DIR"
  else
    echo "     SBOM output kept for inspection: $SC_SBOM_DIR"
    fail=1
  fi
fi

```

### [80] Build provenance binds exact artifact digests to protected-branch source (INV-SEC-069).

Source: `scripts/ci-local-gates.sh:2569-2577` at H.

Prerequisites: PROVENANCE: Node rule fixtures floor7; real record operation
protected-branch-only.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L102: `PASS`; not reusable for H.

Unknowns: No feature-branch record/artifact provenance/protected-branch write
established.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2574.

<!-- source-gate:80:2569:2577 -->

```text
hr; echo "[80] Build provenance binds exact artifact digests to protected-branch source (INV-SEC-069)."
echo "     FR-013/FR-014: a rebuilt artifact with identical file names, a wrong-branch"
echo "     record and an unrecorded surface are rejected. record refuses a branch other"
echo "     than main/dev by design, so it runs in security.yml on main; locally the"
echo "     rule proofs below run, with a floor, for every supply-chain script."
node_test_floor 'Feature 80 supply-chain rule proofs (FR-007/010/011/012/013/021/022)' \
  scripts/feature-80-supply-chain.test.mjs 7
[ $? -ne 0 ] && fail=1

```

### [81] Container and IaC scans prove a non-empty tracked population and fail closed (INV-SEC-071).

Source: `scripts/ci-local-gates.sh:2578-2626` at H.

Prerequisites: IAC: exact Trivy version/embedded checks/Node fixtures/tracked
Dockerfile+Compose+workflow population/retained JSON.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L103: `NOT RUN`; not reusable for H.

Unknowns: Trivy config scan, not Docker execution. Version/checks/report/expiry
unknown; skip-check-update does not prove all offline deps available.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2585, L2590, L2593, L2594, L2598, L2599, L2602, L2610, L2614, L2615, L2619.

<!-- source-gate:81:2578:2626 -->

```text
hr; echo "[81] Container and IaC scans prove a non-empty tracked population and fail closed (INV-SEC-071)."
echo "     FR-012/US-80.3: the pinned Trivy release (exact version, embedded checks)"
echo "     scans the tracked Dockerfiles; compose files"
echo "     and workflow YAML are scanned by the BP-IAC rules. A removed target, a zero"
echo "     population, a missing/empty report, a scanner error, an uncovered HIGH or"
echo "     an expired exception fails. A missing or wrong-version scanner FAILS; it is"
echo "     never read as a pass."
node_test_floor 'FR-012/US-80.3 container and IaC scan rules' \
  scripts/feature-80-fr-012-container-iac-scan.test.mjs 16
[ $? -ne 0 ] && fail=1
echo "     SEC-F7/F17/F23/F10/F11: monitoring and data ports bind 127.0.0.1, no secret has a compose default,"
echo "     monitoring .env is mode 600, and the DB backup workflow uploads only age ciphertext."
node_test_floor 'ops hardening: loopback ports, no default secrets, private .env, encrypted backup artifact' \
  scripts/sec-ops-hardening.test.mjs 9
[ $? -ne 0 ] && fail=1
SC_TRIVY_WANT=$(node -e "import('./scripts/check-container-iac-scan.mjs').then(m=>console.log(m.TRIVY_VERSION))" 2>/dev/null)
SC_TRIVY_HAVE=$(trivy --version 2>/dev/null | awk '/^Version:/ {print $2; exit}')
if [ -z "$SC_TRIVY_WANT" ]; then
  echo "FAIL: could not read the pinned Trivy version from scripts/check-container-iac-scan.mjs."
  fail=1
elif ! command -v trivy >/dev/null 2>&1; then
  echo "FAIL: trivy is not installed; the container/IaC scan did not run (install Trivy $SC_TRIVY_WANT)."
  fail=1
elif [ "$SC_TRIVY_HAVE" != "$SC_TRIVY_WANT" ]; then
  echo "FAIL: trivy ${SC_TRIVY_HAVE:-unknown} found; the gate is pinned to $SC_TRIVY_WANT."
  fail=1
else
  SC_TRIVY_DIR=$(sc_scratch trivy-config)
  if [ -z "$SC_TRIVY_DIR" ]; then
    echo "FAIL: could not allocate the Trivy report directory."
    fail=1
  else
    trivy config --skip-check-update --quiet --format json \
      --output "$SC_TRIVY_DIR/trivy-config.json" \
      --skip-dirs '**/node_modules' . 2> "$SC_TRIVY_DIR/trivy.err"
    SC_TRIVY_STATUS=$?
    if node scripts/check-container-iac-scan.mjs --selftest \
        && node scripts/check-container-iac-scan.mjs \
        --trivy-report "$SC_TRIVY_DIR/trivy-config.json" --trivy-status "$SC_TRIVY_STATUS" --threshold HIGH; then
      rm -rf "$SC_TRIVY_DIR"
    else
      echo "     trivy exit $SC_TRIVY_STATUS; last stderr lines:"
      tail -n 20 "$SC_TRIVY_DIR/trivy.err"
      echo "     Trivy report kept for inspection: $SC_TRIVY_DIR"
      fail=1
    fi
  fi
fi

```

### [85] Invariant scans: one tenant day per read-modify-write; absent evidence fails closed.

Source: `scripts/ci-local-gates.sh:2627-2640` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L107: `NOT RUN`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2632, L2633, L2637, L2638.

<!-- source-gate:85:2627:2640 -->

```text
hr; echo "[85] Invariant scans: one tenant day per read-modify-write; absent evidence fails closed."
echo "     INV-TIME-003: the Flutter attendance editor resolves the tenant day exactly once"
echo "     (in the loader), captures the load result's day, and the write path consumes"
echo "     that capture. A second resolution, an uncarried capture, or a device-clock"
echo "     read in the editor fails the gate; the file floor makes a moved library fail."
node scripts/check-attendance-day-resolution.mjs --selftest \
  && node scripts/check-attendance-day-resolution.mjs
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-010: a gate that answers a missing evidence tree with an empty"
echo "     result certifies a tree it never read. The walker must make the absence fatal."
node scripts/scan-mount-fallback-evidence.mjs --selftest \
  && node scripts/scan-mount-fallback-evidence.mjs
[ $? -ne 0 ] && fail=1

```

### [87] Every assignable role is reachable, and a direct Edge gate admits its aliases.

Source: `scripts/ci-local-gates.sh:2641-2658` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L109: `PASS`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2651, L2653, L2655.

<!-- source-gate:87:2641:2658 -->

```text
hr; echo "[87] Every assignable role is reachable, and a direct Edge gate admits its aliases."
echo "     INV-AUTHZ-002: a role the product can assign but no boundary admits"
echo "     gives its holder a 403 on the workflow it exists for. university_bursar"
echo "     was inert across 29 controllers and instructor could not reach the TVET"
echo "     dashboard; both were found by reading a report, not by a gate. Every"
echo "     controller @Roles(...) is resolved statically (literals, UserRole/APP_ROLES"
echo "     members, role constants, getStaffRoles(), capability-grant maps) — an"
echo "     argument the resolver cannot read FAILS instead of counting as empty —"
echo "     and every literal Edge role set compared against a RAW value must carry"
echo "     the canonical aliases of the roles it admits."
node scripts/check-role-reachability.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-role-reachability.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'role reachability and Edge alias mutation proof' \
  scripts/check-role-reachability.test.mjs 8
[ $? -ne 0 ] && fail=1

```

### [88] A write GRANT to authenticated is never gated only by a tenant predicate.

Source: `scripts/ci-local-gates.sh:2659-2675` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L110: `PASS`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2668, L2670, L2672.

<!-- source-gate:88:2659:2675 -->

```text
hr; echo "[88] A write GRANT to authenticated is never gated only by a tenant predicate."
echo "     INV-AUTHZ-003: an RLS policy is only as strong as the GRANT beneath it."
echo "     tenant_id = get_user_tenant_id() is not a role gate: with INSERT/UPDATE"
echo "     /DELETE granted to authenticated any signed-in user writes any row of"
echo "     their own tenant through PostgREST and bypasses every controller and"
echo "     RBAC check. A revocation once covered three tables for anon and left the"
echo "     identical grant open for authenticated across ~178 tables, so the whole"
echo "     migration chain is replayed from empty and the FINAL privilege/policy"
echo "     state is judged, including ALL TABLES IN SCHEMA and default privileges."
node scripts/check-grant-before-rls.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-grant-before-rls.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'grant-before-RLS replay mutation proof' \
  scripts/check-grant-before-rls.test.mjs 17
[ $? -ne 0 ] && fail=1

```

### [86] A gate is proven able to fail before it is trusted.

Source: `scripts/ci-local-gates.sh:2676-2686` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L108: `PASS`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2683, L2684.

<!-- source-gate:86:2676:2686 -->

```text
hr; echo "[86] A gate is proven able to fail before it is trusted."
echo "     INV-VERIFY-001: a checker's --selftest is the table of hostile cases that"
echo "     proves its detector fires. A gate that runs the checker without it, runs it"
echo "     only after the plain run, or masks its exit status has an enforcement"
echo "     branch nobody has ever seen. Six gates were in exactly that state (16, 30,"
echo "     35, 36, 37, 65) while gate [16]'s own comment claimed the scanner"
echo "     \"selftests itself before it certifies\"."
node scripts/check-gate-mutation-proofs.mjs --selftest \
  && node scripts/check-gate-mutation-proofs.mjs
[ $? -ne 0 ] && fail=1

```

### [89] Every guard has a test that proves it still ADMITS the legitimate path (INV-SEC-003).

Source: `scripts/ci-local-gates.sh:2687-2699` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L111: `PASS`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2695, L2697.

<!-- source-gate:89:2687:2699 -->

```text
hr; echo "[89] Every guard has a test that proves it still ADMITS the legitimate path (INV-SEC-003)."
echo "     A guard whose only tests assert rejection is green while the product"
echo "     blocks real users. Every backend/src/**/*.guard.ts must be imported by a"
echo "     backend spec holding a test that DECLARES the allow in its title and"
echo "     ASSERTS an allowing outcome; a guard that does not yet is recorded by"
echo "     module path in scripts/.guard-preservation-baseline.json, which is"
echo "     shrink-only — a new guard can never enter it. Guard, spec and"
echo "     admit-evidence floors make a renamed tree fail instead of pass."
node scripts/check-guard-preservation.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-guard-preservation.mjs
[ $? -ne 0 ] && fail=1

```

### [90] No test double computes what its own suite asserts (INV-VERIFY-023).

Source: `scripts/ci-local-gates.sh:2700-2712` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L112: `TIMEOUT (>90 s)`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2708, L2710.

<!-- source-gate:90:2700:2712 -->

```text
hr; echo "[90] No test double computes what its own suite asserts (INV-VERIFY-023)."
echo "     R120: the bulk-import suite re-implemented bulk-import-validate inside"
echo "     its invoke mock and asserted a duplicates field the deployed function"
echo "     never returned. Gate [33] saw that shape on one surface only. Rule A:"
echo "     no suite may mock the module it imports as its subject — backend,"
echo "     supabase/functions and portal. Rule B: an invoke double may route on the"
echo "     invoked function name, never branch on the request payload. Each"
echo "     surface asserts its own test-file floor."
node scripts/check-test-double-reimplementation.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-test-double-reimplementation.mjs
[ $? -ne 0 ] && fail=1

```

### [91] A tenant-scoped Prisma call carries tenant evidence; a role row carries its organization; a client scope argument is transmitted or removed (INV-TENANCY-001/002/003).

Source: `scripts/ci-local-gates.sh:2713-2738` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L113: `PASS`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2735, L2736.

<!-- source-gate:91:2713:2738 -->

```text
hr; echo "[91] A tenant-scoped Prisma call carries tenant evidence; a role row carries its organization; a client scope argument is transmitted or removed (INV-TENANCY-001/002/003)."
echo "     Backend Prisma runs as service_role and bypasses RLS, so the predicate in"
echo "     the query IS the isolation. The probe reads backend query code and fails on"
echo "     a tenant-scoped call whose literal filter names no tenant (an ID-only"
echo "     update/delete/find), on a user_roles read that selects role without"
echo "     organization_id, and on a function that accepts a school/organization"
echo "     scope argument and never uses it (the R121 dropped-schoolId shape)."
echo "     Reviewed debt is exact identities in scripts/tenancy-invariants-baseline.json"
echo "     and may only shrink; every root has its own file/call floor and the Dart"
echo "     detector has a declaration floor, so a moved tree fails instead of"
echo "     certifying a tree it never read."
echo "     Tenant scope is decided on the AST, never on words in the call text: a"
echo "     comment that mentions tenant cannot exempt an unscoped where (R141). The"
echo "     shapes that decision surfaced are triaged one at a time in"
echo "     scripts/tenancy-blindspot-triage.md (BASELINE/FIX/IDENTITY_LIFECYCLE with"
echo "     a file:line reason), pinned by TRIAGE_SIZE/TRIAGE_SHA256; a triaged shape"
echo "     that stops occurring, and a FIX shape that comes back, both fail."
echo "     The closed IDENTITY_LIFECYCLE class (deprovision, staff offboarding and"
echo "     GDPR erasure) is not debt: it is a pinned catalogue in"
echo "     scripts/tenancy-identity-lifecycle-allowlist.json, every entry citing the"
echo "     test that keeps the tenant response uniform, and an entry that no longer"
echo "     occurs or a catalogue edit without a re-pin fails."
node scripts/check-tenancy-invariants.mjs --selftest \
  && node scripts/check-tenancy-invariants.mjs
[ $? -ne 0 ] && fail=1

```

### [92] Skipped tests may not rise and every skip carries a ledger identifier (INV-VERIFY-075, row A13).

Source: `scripts/ci-local-gates.sh:2739-2756` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L114: `NOT RUN`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2750, L2752, L2754.

<!-- source-gate:92:2739:2756 -->

```text
hr; echo "[92] Skipped tests may not rise and every skip carries a ledger identifier (INV-VERIFY-075, row A13)."
echo "     Skips (.skip, .skipIf, xit/xdescribe/xtest, it.todo, {skip}/{ignore} options,"
echo "     unittest/pytest skips, Dart skip:) are counted on tokens, never raw text, in"
echo "     every backend, portal, shared, supabase/functions, scripts and Flutter test."
echo "     .only is always a failure. Per-surface totals and a per-file inventory are"
echo "     pinned in scripts/.skip-ratchet-baseline.json, which may only shrink; a new"
echo "     skip in any file fails even if one was removed elsewhere. A skip is marked"
echo "     with a comment 'skip-ledger: <id>' naming an entry of the binding-finding"
echo "     ledger (scripts/masterpiece/state.json); unmarked skips are baseline debt."
echo "     Every surface has a test-file floor, so a moved tree fails instead of"
echo "     certifying a tree it never read."
node_test_floor 'skip ratchet hostile fixtures' scripts/check-skip-ratchet.test.mjs 33
[ $? -ne 0 ] && fail=1
node scripts/check-skip-ratchet.mjs --selftest && node scripts/check-skip-ratchet.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 skip ratchet fixture' scripts/g62-skip-ratchet.test.mjs 1
[ $? -ne 0 ] && fail=1

```

### [93] The wire contract round-trips the declared serialized type (INV-VERIFY-078).

Source: `scripts/ci-local-gates.sh:2757-2785` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L115: `NOT RUN`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2768, L2770, L2772.

<!-- source-gate:93:2757:2785 -->

```text
hr; echo "[93] The wire contract round-trips the declared serialized type (INV-VERIFY-078)."
echo "     Every @db.Decimal / @db.Date field is inventoried from Prisma's DMMF and mapped"
echo "     (controller response DTO -> service -> Prisma model, never by name alone) to its"
echo "     openapi.json property, or listed as unmapped with the file:line of the first Prisma"
echo "     call on its model. scripts/check-wire-contract-roundtrip.mjs fails on a stale"
echo "     inventory, a fields/mapped total below the floor in scripts/wire-contract-baseline.json,"
echo "     an empty walk, or an unmapped field the baseline does not list (the list only shrinks)."
echo "     The repo-contract jest then passes a real Prisma.Decimal / Date through the global"
echo "     ResponseInterceptor and JSON.stringify under TZ America/Chicago and Africa/Nairobi and"
echo "     compares the wire type and format with the declared one; known mismatches are the"
echo "     shrink-only knownMismatches list, so a new mismatch and an unrecorded fix both fail."
node_test_floor 'wire-contract checker hostile fixtures' scripts/check-wire-contract-roundtrip.test.mjs 23
[ $? -ne 0 ] && fail=1
node scripts/check-wire-contract-roundtrip.mjs --selftest && node scripts/check-wire-contract-roundtrip.mjs
[ $? -ne 0 ] && fail=1
_wc_out=$(cd backend && npx jest -c jest.repo-contract.config.js --maxWorkers=2 --silent wire-contract-roundtrip 2>&1)
_wc_status=$?
_wc_total=$(printf '%s\n' "$_wc_out" | sed -n 's/^Tests:.* \([0-9][0-9]*\) total.*/\1/p' | tail -1)
_wc_pass=$(printf '%s\n' "$_wc_out" | sed -n 's/^Tests:.* \([0-9][0-9]*\) passed.*/\1/p' | tail -1)
_wc_total=${_wc_total:-0}; _wc_pass=${_wc_pass:-0}
if [ "$_wc_status" -ne 0 ] || [ "$_wc_total" -lt 5 ] || [ "$_wc_pass" -ne "$_wc_total" ]; then
  echo "FAIL: wire-contract round-trip jest (exit $_wc_status, $_wc_pass/$_wc_total, floor 5):"
  printf '%s\n' "$_wc_out" | tail -n 60
  fail=1
else
  echo "PASS: wire-contract round-trip jest ($_wc_pass/$_wc_total, floor 5)"
fi


```

### [94] Backend mutation score, diff-scoped over an allowlisted module set (scorecard A5, INV-VERIFY-070).

Source: `scripts/ci-local-gates.sh:2786-2799` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. HISTORY ONLY survey L116: `NOT RUN`; not reusable for H.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2795, L2797.

<!-- source-gate:94:2786:2799 -->

```text
hr; echo "[94] Backend mutation score, diff-scoped over an allowlisted module set (scorecard A5, INV-VERIFY-070)."
echo "     Stryker 10.1.1 mutates backend/mutation-allowlist.json intersected with the"
echo "     files changed against the merge base with origin/dev. A file's score may only"
echo "     rise against backend/.mutation-score-baseline.json (high 80 / low 60 are"
echo "     reported; the gate, not Stryker, decides). The allowlist is content-hashed in"
echo "     the baseline and may only grow. It fails closed on an empty allowlist, a"
echo "     missing file, a missing baseline, a missing or empty report, or a mutated"
echo "     file with no report entry. With no allowlisted file changed it prints so,"
echo "     after verifying the allowlist hash and the baseline are intact."
node_test_floor 'mutation-score hostile fixtures' scripts/check-mutation-score.test.mjs 31
[ $? -ne 0 ] && fail=1
node scripts/check-mutation-score.mjs --selftest && node scripts/check-mutation-score.mjs
[ $? -ne 0 ] && fail=1

```

### [95] security.txt stays valid: a Contact, exactly one Expires field, at least 60 days ahead (INV-SEC-091).

Source: `scripts/ci-local-gates.sh:2800-2810` at H.

Prerequisites: INVARIANT: Node/parser deps, complete checker-specific
source/tests/baselines/ledger and every hostile fixture/selftest/live leg.

Last observed source-bound verdict: UNOBSERVED at H; exit NOT_RUN; tests
UNMEASURED. No per-label result in reviewed survey; no source-bound H run
located.

Unknowns: All unknown. Wire Jest, diff-scoped Stryker and wall-clock expiry
require additional runtime evidence; static zero/debt result not runtime proof.

Command-site children (all NOT_RUN, inheriting prerequisites/verdict/unknowns):
L2803, L2805.

<!-- source-gate:95:2800:2810 -->

```text
hr; echo "[95] security.txt stays valid: a Contact, exactly one Expires field, at least 60 days ahead (INV-SEC-091)."
echo "     The file is hand-written (no generator), so nothing else stops the published"
echo "     vulnerability-disclosure contact from lapsing silently (RFC 9116 section 2.5.5)."
node scripts/check-security-txt-expiry.mjs --selftest && node scripts/check-security-txt-expiry.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'security.txt expiry floor of 60 days (INV-SEC-091)' \
  scripts/check-security-txt-expiry.test.mjs 8
[ $? -ne 0 ] && fail=1

hr
if [ "$fail" -ne 0 ]; then echo "GATES: FAILED"; exit 1; else echo "GATES: ALL PASS"; fi
```

## Wrapper-level nested subgates

Every row below: last source-bound verdict UNOBSERVED at H, exit NOT_RUN, test
count UNMEASURED. Floors/inventories are configuration, not executed totals.
Prerequisites inherit named parent plus explicit runtime. Exact wrapper source
follows.

### [17] migration dispatch

Current minima:189 files,1048 portable tests,46 finance PGlite,5 school
PGlite,1083 aggregate portable/PGlite. Real PostgreSQL is separately floored.
Current BFF floor32 means31 database cases plus admission, not an inherited
older28-case note. No old result imported.

| Child             | Actual command/dispatch                                                                            | Extra prerequisite                    | Unknown evidence            |
| ----------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------- | --------------------------- |
| 17.portable       | node --test --test-reporter=tap "${portable_migration_files[@]}"                                   | PGlite/Node                           | 1048 floor, all passes/exit |
| 17.finance-pglite | node --test --test-reporter=tap supabase/migrations/tests/r124_finance_relation_coherence.test.mjs | PGlite                                | 46 floor/zero skipped+todo  |
| 17.school-pglite  | node --test --test-reporter=tap supabase/migrations/tests/r124_school_authorization_scope.test.mjs | PGlite                                | 5 floor/zero skipped+todo   |
| 17.pg-selftest    | bash scripts/run-r124-finance-postgres-regression.sh --selftest                                    | Bash fixtures                         | exit/mutation accounting    |
| 17.pg-live        | bash scripts/run-r124-finance-postgres-regression.sh                                               | owned PostgreSQL17 Docker/Prisma/Jest | every live child below      |

| PostgreSQL child file                                                             | Configured floor                           | Runtime/prerequisite                         | Verdict/unknown                                    |
| --------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------- | -------------------------------------------------- |
| `src/common/natural-key-lock.postgres.integration.spec.ts`                        | 5                                          | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/onboarding/onboarding-invitation-reissue.postgres.integration.spec.ts`       | 1                                          | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/auth/bff-session-store.integration.spec.ts`                                  | 32                                         | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs`         | 1                                          | Node TAP/owned DB URL                        | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs`     | 9                                          | Node TAP/owned DB URL                        | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs`               | 8                                          | Node TAP/owned DB URL                        | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `supabase/migrations/tests/bpa_transport.postgres.test.mjs`                       | 17                                         | Node TAP/owned DB URL                        | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs` | 3                                          | Node TAP/owned DB URL                        | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/import/bulk-import-recovery.postgres.integration.spec.ts`                    | 26                                         | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/auth/passkey-credential-inventory.postgres.integration.spec.ts`              | 2                                          | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/finance/captured-cash-quarantine.postgres.integration.spec.ts`               | 11                                         | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/finance/finance-writer-callgraph.postgres.integration.spec.ts`               | 21                                         | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts`      | 8                                          | backend Jest/integration config/owned DB URL | UNOBSERVED; NOT_RUN; counts/exit/zero-skip unknown |
| `src/academic-publication/grade-history-guard.postgres.integration.spec.ts`       | combined guarded-history 241, not per-file | backend Jest/owned DB                        | UNOBSERVED; NOT_RUN; counts/exit unknown           |
| `src/academic/research-history-guard.postgres.integration.spec.ts`                | combined guarded-history 241, not per-file | backend Jest/owned DB                        | UNOBSERVED; NOT_RUN; counts/exit unknown           |
| `src/finance/payout-history-guard.postgres.integration.spec.ts`                   | combined guarded-history 241, not per-file | backend Jest/owned DB                        | UNOBSERVED; NOT_RUN; counts/exit unknown           |
| `src/integrations/provider-callback-history-guard.postgres.integration.spec.ts`   | combined guarded-history 241, not per-file | backend Jest/owned DB                        | UNOBSERVED; NOT_RUN; counts/exit unknown           |
| `src/queues/webhook-outbox-history-guard.postgres.integration.spec.ts`            | combined guarded-history 241, not per-file | backend Jest/owned DB                        | UNOBSERVED; NOT_RUN; counts/exit unknown           |
| `src/common/history-no-truncate-guard.postgres.integration.spec.ts`               | combined guarded-history 241, not per-file | backend Jest/owned DB                        | UNOBSERVED; NOT_RUN; counts/exit unknown           |
| `src/sync/native-offline-receipt-history-guard.postgres.integration.spec.ts`      | combined guarded-history 241, not per-file | backend Jest/owned DB                        | UNOBSERVED; NOT_RUN; counts/exit unknown           |

Tracked migration suite dispatch from H (not execution):

- `supabase/migrations/tests/BP-ACADEMIC-ASSIGNMENT-001.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ACADEMIC-CALENDAR-001.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ACADEMIC-COHORT-001.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.status-enablement.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ATTENDANCE-POLICY-001.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ATTENDANCE-SESSION-001.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-BLUEPRINT-0464-001.workflow-outcome-admissions.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/BP-ENROLMENT-CREATE-001.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/FR-002.accounting-policy-versions.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/FR-006.return-to-service.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/FR-017.append-only-history.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/academic_effect_intents.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/activity_versioned_records.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_aggregates.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_capacity_reservations.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_corrections.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_decisions.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_evidence_items.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_evidence_requests.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_leads.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_offer_expiry.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_offers.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_outbox.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/admission_reviews.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/aid_award_sponsorship_revocations.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/aid_award_sponsorships.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/alumni_contribution_families.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/alumni_inkind_finance_migrations.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/analytics_collection_policy_withdrawal.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/assessment_policy_definition_versions.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/assessments_max_marks_exact.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/asset_acquisitions.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/asset_custody_handover.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/asset_ownership_transaction.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/asset_policy_versions.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/audit_logs_school_id.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/boarding_effect_occupancy.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/boarding_occupancy_observations.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/boarding_placement_leave_policy.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/boarding_recipient_status.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/boarding_roll_call.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/boarding_welfare_assignments.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/bpa_transport.postgres.test.mjs` — real PostgreSQL
  runner; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/bpa_transport.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/clinic_visit_clinical_items.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/clinic_visit_erasure_restriction.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/clinic_visit_erasure_restriction_verification.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/clinic_visit_restriction_full_freeze.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/conduct_allegation_intake.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/conduct_case_facts.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/conduct_hearing_receipts.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/conduct_protective_measures.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/conduct_purpose_grants.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/counseling_case_notes.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/counseling_case_open_reassign.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/counseling_disclosure.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/counseling_disclosure_recipient.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/counseling_policy_publish.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/counseling_referral_learner_fk.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/counseling_support_plan.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_appeal_history.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_appeals_restorations.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_case_roles.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_complaint_case_states.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_complaint_intake.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_decisions.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_exit_custody_items.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_findings.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_investigation_completion.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_investigations.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_protected_transitions.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_redundancy_proposals.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_restoration_remedies.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_safeguarding_reports.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/employment_transfers.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/f10_native_revocation_capability.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/f62_sc_003_single_leaf.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fee_policy_versions.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/finance_plan_referrals.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr003_grading_scale_versions.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr005_result_mappings.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr009_gpa_projections.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr014_transcript_label_records.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr016_attendance_leaf_scope.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr016_grades_organization_scope.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr016_transcript_disclosure_grants.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr021_transcript_award_rules.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr022_award_correction_link.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr023_academic_standing_decisions.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr024_support_grants.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr028_academic_standing_appeals.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/fr_007_risk_alerts_to_support_cues.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/grade_assessment_target_expand.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/grade_revisions_truncate_guard.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/grade_revisions_withdrawal_assertions.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/grade_revisions_withdrawal_ledger_guard.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/grade_revisions_withdrawal_lock.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/grant_store_truncate_guard.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/history_append_only_guards.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/import_audit_outcome_unique.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/inventory_maintenance_school_scope.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/invitation_legacy_token_erasure.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/invitation_legacy_token_expiry.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/learner_batch_committed_effect_by_kind.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/learner_batch_placement_optional.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/learner_onboard_intents.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/ledger_refund_destination.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/library_custody_append_only.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/library_fine_obligations.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/library_titles_backfill.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/lms_analytics_recognition_projections.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/lms_assignment_model.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/lms_content_publication_capability.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/lms_version_provenance.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/lms_version_provenance_assignment.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/maintenance_completion_acceptance.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/native_session_custody_actor_classes.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/native_session_custody_tenant_move.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/native_session_custody_tenant_scope.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/op_migchk_browser_grant_close.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/op_rls_close_classification.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/payment_reversal_ledger.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs`
  — real PostgreSQL runner; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured
  count.
- `supabase/migrations/tests/payment_reversal_source_money_binding.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/preflight_g3_4_academic.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/preflight_g3_4_finance.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r100_atomic_stripe_financial_lifecycle.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r101_assessment_grade_max_marks.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r101_atomic_stripe_subscription_lifecycle.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r101_subscription_collection_reservation.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r122_exam_and_reminder_claim_uniqueness.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r122_hostel_attendance_natural_key.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r122_org_scope_and_grade_release_claims.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r122_parental_consent_natural_key.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r123_boarding_organization_ownership.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_announcement_org_scope.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs` — real
  PostgreSQL runner; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_currency_canonicalization.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_drop_unsafe_imported_staff_rpc.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_durable_realtime_producers.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_finance_relation_coherence.test.mjs` — finance
  PGlite separately floored; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured
  count.
- `supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs` —
  real PostgreSQL runner; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured
  count.
- `supabase/migrations/tests/r124_live_fee_identity.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_lms_assignment_contract.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_primary_bank_account.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_receipt_verification_statuses.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_retired_test_role_grant.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs`
  — real PostgreSQL runner; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured
  count.
- `supabase/migrations/tests/r124_school_authorization_scope.test.mjs` — school
  PGlite separately floored; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured
  count.
- `supabase/migrations/tests/r124_usage_counter_current_value.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r124_usage_counter_periods.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r51_conv_participants_insert_bind_conversation.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r55_conversation_and_deny_policies.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r93_migrations.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/r99_late_fee_overcredit.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/recruitment_schema.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/release_authority_boot_installations.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/release_authority_control_plane.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/report_projection_attendance_daily_version.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/research_data_grant_lifetime.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/research_grant_issue_capability.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/restore_note_dependencies.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/retire_legacy_mfa_backup_codes.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/risk_alerts_updated_at_replay_parity.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/schools_level_on_signup.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/scoped_access_path_indexes.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/separate_enrolment_batch.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/stock_ledger.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/stock_opening_balance.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/students_minimum_learner_data.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/timetable_versions.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/transcript_request_school_scope.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w003_contract_override_actor.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w003_department_postgrest_boundary.test.mjs` —
  portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w003_file_path_claims.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w003_session_reauth_proofs.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w003_user_session_uniqueness.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w006_delete_integrity.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w006_mess_bill_invariants.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w006_student_import_invariants.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w011_bed_allocation_invariants.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w011_medical_envelopes.test.mjs` — portable batch;
  prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w012_signup_slug_allocation.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/w013_batch_operations_organization_scope.test.mjs`
  — portable batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.
- `supabase/migrations/tests/whole_chain_prisma_parity.test.mjs` — portable
  batch; prerequisites[17]; UNOBSERVED; NOT_RUN; no measured count.

### Package expansion children

Each below separately inherits owning [6]/[15a]/[21]/[23]/[27]/[32]/[70]
prerequisites and unknowns; verdict UNOBSERVED, exit NOT_RUN, count UNMEASURED.
Root aliases are not equivalent to these commands.

#### backend/package.json — build

```text
NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=6656" nest build && node scripts/verify-build-artifact.js && node scripts/verify-build-catalogue.js
```

#### backend/package.json — lint:ci

```text
NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=8960" eslint "{src,apps,libs,test}/**/*.ts" --max-warnings=0
```

#### backend/package.json — swagger:export

```text
npm run build && SWAGGER_EXPORT=true node dist/main
```

#### backend/package.json — test:cov

```text
node scripts/test-with-coverage.js
```

#### apps/portal/package.json — build

```text
node ../../scripts/portal-production-build.mjs
```

#### apps/portal/package.json — typecheck

```text
bash ../../scripts/portal-typecheck-ratchet.sh
```

#### apps/portal/package.json — test:e2e:offline

```text
node ../../scripts/portal-production-build.mjs --mode test && tsx --test e2e/pwa-disabled-contract.check.ts && E2E_SERVE_BUILD=true playwright test e2e/pwa-disabled.spec.ts
```

#### apps/portal/package.json — e2e:roles:verify

```text
pnpm run e2e:roles:check && pnpm run e2e:roles:typecheck && pnpm run e2e:roles:lint
```

#### apps/portal/package.json — e2e:roles:check

```text
tsx --test e2e/roles/policy.check.ts e2e/roles/writes.check.ts e2e/roles/overdue.check.ts e2e/roles/restore.check.ts e2e/roles/pages.check.ts e2e/roles/route-observe.check.ts e2e/seed/accounts.check.ts e2e/seed/backend-guard.check.ts e2e/seed/seed-io.check.ts e2e/seed/local-env.check.ts e2e/seed/tenant-scope.check.ts e2e/seed/names.check.ts e2e/seed/seed-data.check.ts e2e/seed/school-scope.check.ts e2e/global-setup.check.ts e2e/harness.check.ts
```

#### apps/portal/package.json — e2e:roles:typecheck

```text
tsc --noEmit -p e2e/tsconfig.roles.json
```

#### apps/portal/package.json — e2e:roles:lint

```text
eslint -c e2e/eslint.roles.config.mjs e2e/roles e2e/seed e2e/seed-roles.ts e2e/run-roles.ts e2e/global-setup.ts e2e/global-setup.check.ts e2e/harness.check.ts playwright.roles.config.ts
```

#### apps/marketing/package.json — typecheck

```text
tsc --noEmit
```

#### apps/marketing/package.json — lint:ci

```text
eslint "src/**/*.{ts,tsx}" --max-warnings=0
```

#### apps/marketing/package.json — build

```text
next build
```

#### apps/marketing/package.json — test:contracts

```text
tsx --test src/lib/constants.test.ts src/lib/public-claims.test.ts src/lib/US-08.1.profile-claims-artifact.test.ts src/lib/offline-asset-manifest.test.ts src/lib/fr027-marketing-offline-boundary-rows.test.ts src/lib/fr026-unsupported-transport-claims.test.ts
```

#### apps/marketing/package.json — test:e2e

```text
pnpm run test:contracts && playwright test
```

#### packages/shared/package.json — typecheck

```text
tsc --noEmit
```

### [84]/[93] host Jest file inventory

[84] regex `.*\.repo-contract\.test\.ts$`, backend/src root/no coverage; [93]
additionally selects wire-contract-roundtrip. Floors346/5, not measured totals.
Future permitted focused runs need these exact backend-relative paths after
--runTestsByPath, maxWorkers3 (or preserve [93] stricter2). None invoked.

- `backend/src/academic/live-cascade-children.helper.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/assets/fr-016-requirement-row.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/assets/fr-017-append-only-db.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/attendance/FR-016.legacy-attendance-leaf.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/attendance/G5.4.attendance-db.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/auth/adr012-f18-custody-audit.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/auth/principal-exit-fence.count.pglite.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/auth/web-ceremonies/ceremony-db-bounds.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/auth/web-ceremonies/fr-016-recovery-followups.pglite.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/auth/web-ceremonies/fr-016-recovery-revocation.pglite.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/auth/web-credentials/fr-005-web-credentials-inventory.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/FR-011.card-credential-canary.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/canonical-controls-fr-011-fr-014.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/capabilities/fr-008-employment-applicability.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/controller-contract-invariants.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/country-profiles/US-11.1.evidence-records.cli.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/domain-persistence-contract/FR-014.scope-class.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/fr-005-rls-policy-review.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/full-platform-coverage-register.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/graph-canonical-controls-acceptance.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/graph-department-acceptance-fr005.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/graph-department-acceptance-fr006.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/graph-lms-content-acceptance.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/graph-offline-recovery-acceptance.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/graph-transport-acceptance.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/graph-workflow-account-release-recovery-acceptance.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/interceptors/idempotency-interceptor.pglite.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/invariants/money-statutory-rate-config.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/invariants/sec-log-response-redaction.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/invariants/time-tenant-calendar-day.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/lms-migration-admission.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/security-content/feature-79-fr-017.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/security-content/fr-017-global-ac-controls.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/surface-repo-conformance.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/validation/wire-contract-roundtrip.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/common/workflow-contract/workflow-contract-freshness.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/communication/cross-cutting/fr-026.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/finance-adjustments/applicability/feature-18-fr-008-applicability.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/finance-adjustments/applicability/finance-adjustments-applicability.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/finance-collection/applicability/feature-19-fr-008-applicability.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/gdpr/gdpr-clinical-erasure-isolation.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/gdpr/gdpr-clinical-erasure-restriction.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/gdpr/gdpr-erasure-case-replay.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/identity/identity-FR-006-FR-010.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/identity/identity-feature-21-fr-008-applicability.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/identity/identity-invitation-revoke.g43-unique.pglite.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/learner-membership/proof/feature-22-fr-008-applicability.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/lms/lms-library-authorization-boundary.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/locale-policy/feature-24-fr-008-applicability.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/queues/fr-011-webhook-secret-contract.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/queues/scale-job-dead-letter.pglite.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/queues/webhook-secret-migration.FR-011.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-artifact/FR-003.release-artifact-absence.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-artifact/FR-003.release-catalogue-route-survival.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-artifact/FR-003.release-module-graph.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/practice-baseline-manifest.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/practice-evidence-flow.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/practice-path-to-enabled.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/practice-production-signin.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/practice-release-root.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/release-auth-ac-003.state-machine.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/release-auth-p2-gap2-admin-leaf.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-authority/release-authority-operator-session.adapter.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-catalogue/adr007-unregistered-route.practice.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-catalogue/release-catalogue-finance-bindings.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/release-catalogue/release-catalogue-rows-views.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/security-ops/security-ops-fr-008-fr-009.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/settings/US-11.3.country-profiles-recovery.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/staff/payroll/payroll-fr-031.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/subscriptions/lifecycle/saas-guard-inventory.us-93-3.repo-contract.test.ts`
  — host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/sync/fr-029-portal-online-only.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/sync/offline-refusal.row-proof-w15-57.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/sync/sync-pull-school-scope.postgres.repo-contract.test.ts` —
  host Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/tertiary/tertiary-policy.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/timetable/timetable-versions-db.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.
- `backend/src/transport/transport-authority-lock.repo-contract.test.ts` — host
  Jest/ts-jest/repository prerequisites; UNOBSERVED; NOT_RUN.

### [71] shell regression children

The default selection is all. The source resolves BINDING_TESTS, HARDENING_TESTS
and PORTAL_TESTS, then invokes run_test "$t" for each selected function; there
are no literal `run test_*` lines. Each exact selector below is a separate child
with parent [71] prerequisites, last source-bound verdict UNOBSERVED at H, exit
NOT_RUN and test/assertion count UNMEASURED. Some children use real pinned Caddy
Docker probes, others synthetic backup mocks. Neither establishes deployed
services or replaces the separate PostgreSQL backup/restore proof.

Read-only census command (it reads Git source, not env files and does not
execute the selectors):

```text
python3 -c 'import subprocess,re; s=subprocess.check_output(["git","show","HEAD:deploy/selfhost/tests/regression.sh"],text=True); groups=re.findall(r"^(BINDING_TESTS|HARDENING_TESTS|PORTAL_TESTS)=\"([^\"]+)\"",s,re.M); print("selfhost_group_count="+str(len(groups))); print("selfhost_selected_children="+str(sum(len(v.split()) for _,v in groups))); [print(g+"|bash deploy/selfhost/tests/regression.sh "+n) for g,v in groups for n in v.split()]; print("selfhost_census_exit=0")'
```

Exact combined output; command exit code 0, not a regression-suite verdict:

```text
warning: unable to find all commit-graph files
selfhost_group_count=3
selfhost_selected_children=53
BINDING_TESTS|bash deploy/selfhost/tests/regression.sh test_b1_access_log_drops_query
BINDING_TESTS|bash deploy/selfhost/tests/regression.sh test_b1_runtime_log_has_no_token
BINDING_TESTS|bash deploy/selfhost/tests/regression.sh test_b1_runtime_headers_have_no_token
BINDING_TESTS|bash deploy/selfhost/tests/regression.sh test_b2_filled_templates_ignored
BINDING_TESTS|bash deploy/selfhost/tests/regression.sh test_b3_postgrest_not_public
BINDING_TESTS|bash deploy/selfhost/tests/regression.sh test_b4_offsite_targets_enforced
BINDING_TESTS|bash deploy/selfhost/tests/regression.sh test_b5_images_pinned
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_l1_failed_encryption_publishes_nothing
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_l1_success_publishes_verified_archive
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_l2_signup_disabled_by_default
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_l3_db_isolated_from_edge
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_l4_secrets_not_on_argv
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_drill_removal_failure_surfaces
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_restore_skips_image_extensions_schema
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_cleanup_rmdir_guarded
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_caddy_postgrest_comment_matches_gap
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_static_shell
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_gotrue_issuer_matches_backend
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_storage_bytes_round_trip
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_snapshot_failure_publishes_nothing
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_manifest_matches_dump_snapshot
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_crontab_example_contract
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_synthetic_seed_contract
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_p7_fixtures_idempotent
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_envoy_query_apikey_linear
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_nightly_keeps_newest_seven
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_nightly_failure_is_loud_and_prunes_nothing
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_nightly_rejects_bad_keep
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_nightly_retention_outlives_age_prune
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_nightly_crontab_example
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_backup_reaches_db_without_a_host_name
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_backup_drill_round_trip
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_backup_drill_detects_row_mismatch
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_backup_drill_ignores_foreign_containers
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_backup_drill_signal_removes_own_containers
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_sec_f22_mac_matches_reference
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_sec_f22_tampered_archive_refused
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_sec_f22_missing_or_renamed_mac_refused
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_sec_f22_restore_refuses_before_database
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_dec_settings_staging_gotrue_limiter
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_backend_required_env_provisioned
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_data013_restore_creates_only_missing_roles
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_data013_restore_refuses_odd_role_name
HARDENING_TESTS|bash deploy/selfhost/tests/regression.sh test_data013_restore_refuses_odd_attributes
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_portal_dist_mount_read_only
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_portal_index_no_cache
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_portal_spa_fallback
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_portal_api_routes_to_backend
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_portal_headers_present
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_portal_hashed_assets_immutable
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_portal_csp_same_origin_only
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_sec_f12_gotrue_rate_limit_keyed
PORTAL_TESTS|bash deploy/selfhost/tests/regression.sh test_sec_f12_auth_requires_client_ip
selfhost_census_exit=0
```

### Exact nested contract: scripts/run-migration-regression-gate.sh

SHA-256 `16b3180f6c7f8c01810a604a342c9c09a34dc7497bd7ad294a7b6ae3e06e4b85`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
#!/usr/bin/env bash

set -uo pipefail
cd "$(dirname "$0")/.."

readonly MINIMUM_MIGRATION_FILES=189
readonly MINIMUM_PORTABLE_MIGRATION_TESTS=1048
readonly MINIMUM_R124_FINANCE_PGLITE_TESTS=46
readonly MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS=5
readonly MINIMUM_MIGRATION_TESTS=1083
readonly R124_FINANCE_PGLITE_FILE="supabase/migrations/tests/r124_finance_relation_coherence.test.mjs"
readonly R124_SCHOOL_SCOPE_PGLITE_FILE="supabase/migrations/tests/r124_school_authorization_scope.test.mjs"
readonly R124_FINANCE_POSTGRES_FILE="supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs"
readonly R124_SCHOOL_SCOPE_POSTGRES_FILE="supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs"
readonly R124_BULK_IMPORT_POSTGRES_FILE="supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs"
readonly BPA_TRANSPORT_POSTGRES_FILE="supabase/migrations/tests/bpa_transport.postgres.test.mjs"
readonly PAYMENT_REVERSAL_RACE_POSTGRES_FILE="supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs"
readonly REQUIRED_MIGRATION_FILES=(
  supabase/migrations/tests/BP-ACADEMIC-ASSIGNMENT-001.test.mjs
  supabase/migrations/tests/BP-ACADEMIC-CALENDAR-001.test.mjs
  supabase/migrations/tests/BP-ACADEMIC-COHORT-001.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.status-enablement.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-POLICY-001.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-SESSION-001.test.mjs
  supabase/migrations/tests/audit_logs_school_id.test.mjs
  supabase/migrations/tests/bpa_transport.postgres.test.mjs
  supabase/migrations/tests/bpa_transport.test.mjs
  supabase/migrations/tests/fee_policy_versions.test.mjs
  supabase/migrations/tests/fr016_grades_organization_scope.test.mjs
  supabase/migrations/tests/grade_revisions_truncate_guard.test.mjs
  supabase/migrations/tests/grade_revisions_withdrawal_assertions.test.mjs
  supabase/migrations/tests/grade_revisions_withdrawal_lock.test.mjs
  supabase/migrations/tests/grade_revisions_withdrawal_ledger_guard.test.mjs
  supabase/migrations/tests/grant_store_truncate_guard.test.mjs
  supabase/migrations/tests/history_append_only_guards.test.mjs
  supabase/migrations/tests/import_audit_outcome_unique.test.mjs
  supabase/migrations/tests/invitation_legacy_token_erasure.test.mjs
  supabase/migrations/tests/invitation_legacy_token_expiry.test.mjs
  supabase/migrations/tests/payment_reversal_ledger.test.mjs
  supabase/migrations/tests/payment_reversal_source_money_binding.test.mjs
  supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs
  supabase/migrations/tests/r100_atomic_stripe_financial_lifecycle.test.mjs
  supabase/migrations/tests/r101_assessment_grade_max_marks.test.mjs
  supabase/migrations/tests/r101_atomic_stripe_subscription_lifecycle.test.mjs
  supabase/migrations/tests/r101_subscription_collection_reservation.test.mjs
  supabase/migrations/tests/r122_exam_and_reminder_claim_uniqueness.test.mjs
  supabase/migrations/tests/r122_hostel_attendance_natural_key.test.mjs
  supabase/migrations/tests/r122_org_scope_and_grade_release_claims.test.mjs
  supabase/migrations/tests/r122_parental_consent_natural_key.test.mjs
  supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs
  supabase/migrations/tests/r123_boarding_organization_ownership.test.mjs
  supabase/migrations/tests/release_authority_control_plane.test.mjs
  supabase/migrations/tests/r124_announcement_org_scope.test.mjs
  supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs
  supabase/migrations/tests/r124_currency_canonicalization.test.mjs
  supabase/migrations/tests/r124_drop_unsafe_imported_staff_rpc.test.mjs
  supabase/migrations/tests/r124_durable_realtime_producers.test.mjs
  supabase/migrations/tests/r124_finance_relation_coherence.test.mjs
  supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs
  supabase/migrations/tests/r124_live_fee_identity.test.mjs
  supabase/migrations/tests/r124_lms_assignment_contract.test.mjs
  supabase/migrations/tests/r124_primary_bank_account.test.mjs
  supabase/migrations/tests/r124_receipt_verification_statuses.test.mjs
  supabase/migrations/tests/r124_retired_test_role_grant.test.mjs
  supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs
  supabase/migrations/tests/r124_school_authorization_scope.test.mjs
  supabase/migrations/tests/r124_usage_counter_periods.test.mjs
  supabase/migrations/tests/r51_conv_participants_insert_bind_conversation.test.mjs
  supabase/migrations/tests/r55_conversation_and_deny_policies.test.mjs
  supabase/migrations/tests/r93_migrations.test.mjs
  supabase/migrations/tests/r99_late_fee_overcredit.test.mjs
  supabase/migrations/tests/risk_alerts_updated_at_replay_parity.test.mjs
  supabase/migrations/tests/schools_level_on_signup.test.mjs
  supabase/migrations/tests/students_minimum_learner_data.test.mjs
  supabase/migrations/tests/w003_contract_override_actor.test.mjs
  supabase/migrations/tests/w003_department_postgrest_boundary.test.mjs
  supabase/migrations/tests/w003_file_path_claims.test.mjs
  supabase/migrations/tests/w003_session_reauth_proofs.test.mjs
  supabase/migrations/tests/w003_user_session_uniqueness.test.mjs
  supabase/migrations/tests/w006_delete_integrity.test.mjs
  supabase/migrations/tests/w006_mess_bill_invariants.test.mjs
  supabase/migrations/tests/w006_student_import_invariants.test.mjs
  supabase/migrations/tests/w011_bed_allocation_invariants.test.mjs
  supabase/migrations/tests/w011_medical_envelopes.test.mjs
  supabase/migrations/tests/w012_signup_slug_allocation.test.mjs
  supabase/migrations/tests/BP-BLUEPRINT-0464-001.workflow-outcome-admissions.test.mjs
  supabase/migrations/tests/BP-ENROLMENT-CREATE-001.test.mjs
  supabase/migrations/tests/FR-002.accounting-policy-versions.test.mjs
  supabase/migrations/tests/FR-006.return-to-service.test.mjs
  supabase/migrations/tests/FR-017.append-only-history.test.mjs
  supabase/migrations/tests/academic_effect_intents.test.mjs
  supabase/migrations/tests/activity_versioned_records.test.mjs
  supabase/migrations/tests/admission_aggregates.test.mjs
  supabase/migrations/tests/admission_capacity_reservations.test.mjs
  supabase/migrations/tests/admission_corrections.test.mjs
  supabase/migrations/tests/admission_decisions.test.mjs
  supabase/migrations/tests/admission_evidence_items.test.mjs
  supabase/migrations/tests/admission_evidence_requests.test.mjs
  supabase/migrations/tests/admission_leads.test.mjs
  supabase/migrations/tests/admission_offer_expiry.test.mjs
  supabase/migrations/tests/admission_offers.test.mjs
  supabase/migrations/tests/admission_outbox.test.mjs
  supabase/migrations/tests/admission_reviews.test.mjs
  supabase/migrations/tests/alumni_contribution_families.test.mjs
  supabase/migrations/tests/alumni_inkind_finance_migrations.test.mjs
  supabase/migrations/tests/analytics_collection_policy_withdrawal.test.mjs
  supabase/migrations/tests/assessment_policy_definition_versions.test.mjs
  supabase/migrations/tests/assessments_max_marks_exact.test.mjs
  supabase/migrations/tests/asset_acquisitions.test.mjs
  supabase/migrations/tests/asset_custody_handover.test.mjs
  supabase/migrations/tests/asset_ownership_transaction.test.mjs
  supabase/migrations/tests/asset_policy_versions.test.mjs
  supabase/migrations/tests/boarding_effect_occupancy.test.mjs
  supabase/migrations/tests/boarding_occupancy_observations.test.mjs
  supabase/migrations/tests/boarding_placement_leave_policy.test.mjs
  supabase/migrations/tests/boarding_recipient_status.test.mjs
  supabase/migrations/tests/boarding_roll_call.test.mjs
  supabase/migrations/tests/boarding_welfare_assignments.test.mjs
  supabase/migrations/tests/clinic_visit_clinical_items.test.mjs
  supabase/migrations/tests/clinic_visit_erasure_restriction.test.mjs
  supabase/migrations/tests/clinic_visit_erasure_restriction_verification.test.mjs
  supabase/migrations/tests/clinic_visit_restriction_full_freeze.test.mjs
  supabase/migrations/tests/conduct_allegation_intake.test.mjs
  supabase/migrations/tests/conduct_case_facts.test.mjs
  supabase/migrations/tests/conduct_hearing_receipts.test.mjs
  supabase/migrations/tests/conduct_protective_measures.test.mjs
  supabase/migrations/tests/conduct_purpose_grants.test.mjs
  supabase/migrations/tests/counseling_case_notes.test.mjs
  supabase/migrations/tests/counseling_case_open_reassign.test.mjs
  supabase/migrations/tests/counseling_disclosure.test.mjs
  supabase/migrations/tests/counseling_disclosure_recipient.test.mjs
  supabase/migrations/tests/counseling_policy_publish.test.mjs
  supabase/migrations/tests/counseling_referral_learner_fk.test.mjs
  supabase/migrations/tests/counseling_support_plan.test.mjs
  supabase/migrations/tests/employment_appeal_history.test.mjs
  supabase/migrations/tests/employment_appeals_restorations.test.mjs
  supabase/migrations/tests/employment_case_roles.test.mjs
  supabase/migrations/tests/employment_complaint_case_states.test.mjs
  supabase/migrations/tests/employment_complaint_intake.test.mjs
  supabase/migrations/tests/employment_decisions.test.mjs
  supabase/migrations/tests/employment_exit_custody_items.test.mjs
  supabase/migrations/tests/employment_findings.test.mjs
  supabase/migrations/tests/employment_investigation_completion.test.mjs
  supabase/migrations/tests/employment_investigations.test.mjs
  supabase/migrations/tests/employment_protected_transitions.test.mjs
  supabase/migrations/tests/employment_redundancy_proposals.test.mjs
  supabase/migrations/tests/employment_restoration_remedies.test.mjs
  supabase/migrations/tests/employment_safeguarding_reports.test.mjs
  supabase/migrations/tests/employment_transfers.test.mjs
  supabase/migrations/tests/f10_native_revocation_capability.test.mjs
  supabase/migrations/tests/f62_sc_003_single_leaf.test.mjs
  supabase/migrations/tests/fr003_grading_scale_versions.test.mjs
  supabase/migrations/tests/fr005_result_mappings.test.mjs
  supabase/migrations/tests/fr009_gpa_projections.test.mjs
  supabase/migrations/tests/fr014_transcript_label_records.test.mjs
  supabase/migrations/tests/fr016_attendance_leaf_scope.test.mjs
  supabase/migrations/tests/fr016_transcript_disclosure_grants.test.mjs
  supabase/migrations/tests/fr021_transcript_award_rules.test.mjs
  supabase/migrations/tests/fr022_award_correction_link.test.mjs
  supabase/migrations/tests/fr023_academic_standing_decisions.test.mjs
  supabase/migrations/tests/fr024_support_grants.test.mjs
  supabase/migrations/tests/fr028_academic_standing_appeals.test.mjs
  supabase/migrations/tests/fr_007_risk_alerts_to_support_cues.test.mjs
  supabase/migrations/tests/grade_assessment_target_expand.test.mjs
  supabase/migrations/tests/inventory_maintenance_school_scope.test.mjs
  supabase/migrations/tests/ledger_refund_destination.test.mjs
  supabase/migrations/tests/library_custody_append_only.test.mjs
  supabase/migrations/tests/library_fine_obligations.test.mjs
  supabase/migrations/tests/library_titles_backfill.test.mjs
  supabase/migrations/tests/lms_analytics_recognition_projections.test.mjs
  supabase/migrations/tests/lms_assignment_model.test.mjs
  supabase/migrations/tests/lms_content_publication_capability.test.mjs
  supabase/migrations/tests/lms_version_provenance.test.mjs
  supabase/migrations/tests/lms_version_provenance_assignment.test.mjs
  supabase/migrations/tests/maintenance_completion_acceptance.test.mjs
  supabase/migrations/tests/native_session_custody_actor_classes.test.mjs
  supabase/migrations/tests/op_migchk_browser_grant_close.test.mjs
  supabase/migrations/tests/op_rls_close_classification.test.mjs
  supabase/migrations/tests/recruitment_schema.test.mjs
  supabase/migrations/tests/report_projection_attendance_daily_version.test.mjs
  supabase/migrations/tests/release_authority_boot_installations.test.mjs
  supabase/migrations/tests/report_projection_attendance_daily_version.test.mjs
  supabase/migrations/tests/research_data_grant_lifetime.test.mjs
  supabase/migrations/tests/research_grant_issue_capability.test.mjs
  supabase/migrations/tests/restore_note_dependencies.test.mjs
  supabase/migrations/tests/scoped_access_path_indexes.test.mjs
  supabase/migrations/tests/stock_ledger.test.mjs
  supabase/migrations/tests/stock_opening_balance.test.mjs
  supabase/migrations/tests/timetable_versions.test.mjs
  supabase/migrations/tests/transcript_request_school_scope.test.mjs
  supabase/migrations/tests/whole_chain_prisma_parity.test.mjs
  supabase/migrations/tests/aid_award_sponsorship_revocations.test.mjs
  supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs
  supabase/migrations/tests/learner_onboard_intents.test.mjs
  supabase/migrations/tests/learner_batch_placement_optional.test.mjs
  supabase/migrations/tests/separate_enrolment_batch.test.mjs
  supabase/migrations/tests/learner_batch_committed_effect_by_kind.test.mjs
  supabase/migrations/tests/native_session_custody_tenant_scope.test.mjs
  supabase/migrations/tests/native_session_custody_tenant_move.test.mjs
  supabase/migrations/tests/aid_award_sponsorships.test.mjs
  supabase/migrations/tests/finance_plan_referrals.test.mjs
  supabase/migrations/tests/r124_usage_counter_current_value.test.mjs
  supabase/migrations/tests/preflight_g3_4_academic.test.mjs
  supabase/migrations/tests/preflight_g3_4_finance.test.mjs
  supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs
  supabase/migrations/tests/retire_legacy_mfa_backup_codes.test.mjs
  supabase/migrations/tests/w013_batch_operations_organization_scope.test.mjs
)

shopt -s nullglob
migration_files=(supabase/migrations/tests/*.test.mjs)
shopt -u nullglob

portable_migration_files=()
for migration_file in "${migration_files[@]}"; do
  case "$migration_file" in
    "$R124_FINANCE_PGLITE_FILE"|"$R124_SCHOOL_SCOPE_PGLITE_FILE"|"$R124_FINANCE_POSTGRES_FILE"|"$R124_SCHOOL_SCOPE_POSTGRES_FILE"|"$R124_BULK_IMPORT_POSTGRES_FILE"|"$PAYMENT_REVERSAL_RACE_POSTGRES_FILE"|"$BPA_TRANSPORT_POSTGRES_FILE") ;;
    *) portable_migration_files+=("$migration_file") ;;
  esac
done

missing_files=()
for required_file in "${REQUIRED_MIGRATION_FILES[@]}"; do
  if [ ! -f "$required_file" ]; then
    missing_files+=("$required_file")
  fi
done

portable_output=""
portable_status=1
if [ "${#portable_migration_files[@]}" -gt 0 ]; then
  portable_output=$(node --test --test-reporter=tap "${portable_migration_files[@]}" 2>&1)
  portable_status=$?
fi

portable_tests=$(printf '%s\n' "$portable_output" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
portable_passes=$(printf '%s\n' "$portable_output" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
portable_tests=${portable_tests:-0}
portable_passes=${portable_passes:-0}

# INV-MONEY-015 and INV-VERIFY-002: keep the R124 finance predicate suite on
# an explicit floor. Leaving it inside only the aggregate floor would let
# exact-money/relationship proofs disappear while unrelated suites subsidised
# the aggregate count.
r124_pglite_output=""
r124_pglite_status=1
if [ -f "$R124_FINANCE_PGLITE_FILE" ]; then
  r124_pglite_output=$(node --test --test-reporter=tap \
    "$R124_FINANCE_PGLITE_FILE" 2>&1)
  r124_pglite_status=$?
fi
r124_pglite_tests=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
r124_pglite_passes=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
r124_pglite_skipped=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# skipped [0-9]+$/ {print $3}' | tail -1)
r124_pglite_todo=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# todo [0-9]+$/ {print $3}' | tail -1)
r124_pglite_tests=${r124_pglite_tests:-0}
r124_pglite_passes=${r124_pglite_passes:-0}
r124_pglite_skipped=${r124_pglite_skipped:-0}
r124_pglite_todo=${r124_pglite_todo:-0}

# INV-TENANCY-009 and INV-VERIFY-002: keep the portable school-topology proof
# on its own literal invocation and floor. This makes both execution
# traceability and suite shrinkage independently falsifiable.
r124_school_pglite_output=$(node --test --test-reporter=tap \
  supabase/migrations/tests/r124_school_authorization_scope.test.mjs 2>&1)
r124_school_pglite_status=$?
r124_school_pglite_tests=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_passes=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_skipped=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# skipped [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_todo=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# todo [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_tests=${r124_school_pglite_tests:-0}
r124_school_pglite_passes=${r124_school_pglite_passes:-0}
r124_school_pglite_skipped=${r124_school_pglite_skipped:-0}
r124_school_pglite_todo=${r124_school_pglite_todo:-0}

migration_tests=$((portable_tests + r124_pglite_tests + r124_school_pglite_tests))
migration_passes=$((portable_passes + r124_pglite_passes + r124_school_pglite_passes))

# INV-CONC-001/036/037, INV-TENANCY-009 and INV-VERIFY-001/008/014: real PostgreSQL
# proofs are mandatory. The runner provisions and destroys PostgreSQL 17
# itself; no caller-supplied URL and no environment-dependent skip are
# accepted. Finance, school-scope, bulk-import and transport-custody cases use
# distinct databases.
postgres_selftest_output=$(bash \
  scripts/run-r124-finance-postgres-regression.sh --selftest 2>&1)
postgres_selftest_status=$?
postgres_output=""
postgres_status=1
if [ "$postgres_selftest_status" -eq 0 ]; then
  postgres_output=$(bash scripts/run-r124-finance-postgres-regression.sh 2>&1)
  postgres_status=$?
fi

failed=0
if [ "${#migration_files[@]}" -lt "$MINIMUM_MIGRATION_FILES" ]; then
  echo "FAIL: discovered ${#migration_files[@]} migration test files; minimum is $MINIMUM_MIGRATION_FILES"
  failed=1
fi
if [ "${#missing_files[@]}" -gt 0 ]; then
  echo "FAIL: required migration regression file(s) missing:"
  printf '  %s\n' "${missing_files[@]}"
  failed=1
fi
if [ "$portable_status" -ne 0 ]; then
  echo "FAIL: portable migration test process exited $portable_status"
  printf '%s\n' "$portable_output"
  failed=1
fi
if [ "$portable_tests" -lt "$MINIMUM_PORTABLE_MIGRATION_TESTS" ]; then
  echo "FAIL: discovered $portable_tests portable migration tests; minimum is $MINIMUM_PORTABLE_MIGRATION_TESTS"
  failed=1
fi
if [ "$portable_passes" -ne "$portable_tests" ]; then
  echo "FAIL: only $portable_passes/$portable_tests portable migration tests passed"
  failed=1
fi
if [ "$r124_pglite_status" -ne 0 ]; then
  echo "FAIL: R124 finance PGlite suite exited $r124_pglite_status"
  printf '%s\n' "$r124_pglite_output"
  failed=1
fi
if [ "$r124_pglite_tests" -lt "$MINIMUM_R124_FINANCE_PGLITE_TESTS" ]; then
  echo "FAIL: discovered $r124_pglite_tests R124 finance PGlite tests; minimum is $MINIMUM_R124_FINANCE_PGLITE_TESTS"
  failed=1
fi
if [ "$r124_pglite_passes" -ne "$r124_pglite_tests" ] \
    || [ "$r124_pglite_skipped" -ne 0 ] \
    || [ "$r124_pglite_todo" -ne 0 ]; then
  echo "FAIL: R124 finance PGlite suite is incomplete ($r124_pglite_passes/$r124_pglite_tests passed, $r124_pglite_skipped skipped, $r124_pglite_todo todo)"
  failed=1
fi
if [ "$r124_school_pglite_status" -ne 0 ]; then
  echo "FAIL: R124 school-scope PGlite suite exited $r124_school_pglite_status"
  printf '%s\n' "$r124_school_pglite_output"
  failed=1
fi
if [ "$r124_school_pglite_tests" -lt "$MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS" ]; then
  echo "FAIL: discovered $r124_school_pglite_tests R124 school-scope PGlite tests; minimum is $MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS"
  failed=1
fi
if [ "$r124_school_pglite_passes" -ne "$r124_school_pglite_tests" ] \
    || [ "$r124_school_pglite_skipped" -ne 0 ] \
    || [ "$r124_school_pglite_todo" -ne 0 ]; then
  echo "FAIL: R124 school-scope PGlite suite is incomplete ($r124_school_pglite_passes/$r124_school_pglite_tests passed, $r124_school_pglite_skipped skipped, $r124_school_pglite_todo todo)"
  failed=1
fi
if [ "$migration_tests" -lt "$MINIMUM_MIGRATION_TESTS" ]; then
  echo "FAIL: discovered $migration_tests migration tests; minimum is $MINIMUM_MIGRATION_TESTS"
  failed=1
fi
if [ "$migration_passes" -ne "$migration_tests" ]; then
  echo "FAIL: only $migration_passes/$migration_tests migration tests passed"
  failed=1
fi
if [ "$postgres_selftest_status" -ne 0 ]; then
  echo "FAIL: real-PostgreSQL runner selftest exited $postgres_selftest_status"
  printf '%s\n' "$postgres_selftest_output"
  failed=1
fi
if [ "$postgres_status" -ne 0 ]; then
  echo "FAIL: mandatory real-PostgreSQL finance/school-scope proof exited $postgres_status"
  printf '%s\n' "$postgres_output"
  failed=1
fi

if [ "$failed" -ne 0 ]; then
  exit 1
fi

printf '%s\n' "$postgres_selftest_output"
printf '%s\n' "$postgres_output"
echo "PASS: migration regressions (${#migration_files[@]} files, $migration_passes/$migration_tests portable/PGlite tests; real PostgreSQL separately floored)"
```

### Exact nested contract: scripts/run-r124-finance-postgres-regression.sh

SHA-256 `effdceb7761b7b13a9bb22f841fce60683b4508215e257a61d28c12f2913bb5a`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
#!/usr/bin/env bash

set -uo pipefail
cd "$(dirname "$0")/.."

# INV-CONC-001 / INV-MONEY-015: PGlite proves the predicates, but it cannot
# prove PostgreSQL advisory-lock contention between independent connections.
# This runner owns an isolated PostgreSQL 17 container so gate [17] never
# degrades to an environment-variable skip.
# INV-VERIFY-001/002/008/014: the runner selftests its TAP floor, requires a
# live Docker daemon, pins the real-PostgreSQL suite and fails on any skipped,
# missing, or non-passing test.
# INV-VERIFY-097: the PostgreSQL fixture specs never resolve supabase/ from
# their own directory (that path is outside the canonical backend mount). This
# runner owns the checkout, so it hands the absolute path in.
readonly MIGRATIONS_DIR_ABS="$PWD/supabase/migrations"
readonly POSTGRES_IMAGE="postgres:17-alpine"
readonly POSTGRES_USER="brightpath_r124"
readonly POSTGRES_PASSWORD="brightpath-r124-proof-only"
readonly POSTGRES_DATABASE="brightpath_r124_lock_proof"
readonly WRITER_POSTGRES_DATABASE="brightpath_r124_lock_writer_proof"
readonly SCHOOL_SCOPE_POSTGRES_DATABASE="brightpath_r124_school_scope_proof"
readonly BULK_IMPORT_POSTGRES_DATABASE="brightpath_r124_bulk_import_proof"
readonly BPA_TRANSPORT_POSTGRES_DATABASE="brightpath_bpa_transport_proof"
readonly PASSKEY_POSTGRES_DATABASE="brightpath_r124_passkey_inventory_proof"
readonly NATURAL_KEY_LOCK_POSTGRES_DATABASE="brightpath_natural_key_lock_proof"
readonly NATURAL_KEY_LOCK_JEST_TEST_FILE="src/common/natural-key-lock.postgres.integration.spec.ts"
readonly NATURAL_KEY_LOCK_JEST_TEST_FLOOR=5
# INV-CONC-039: one behavioural case registers only against the owned database.
readonly INVITATION_REISSUE_POSTGRES_DATABASE="brightpath_invitation_reissue_proof"
readonly INVITATION_REISSUE_JEST_TEST_FILE="src/onboarding/onboarding-invitation-reissue.postgres.integration.spec.ts"
readonly INVITATION_REISSUE_JEST_TEST_FLOOR=1
readonly BFF_POSTGRES_DATABASE="brightpath_bff_session_test"
readonly BFF_JEST_TEST_FILE="src/auth/bff-session-store.integration.spec.ts"
readonly BFF_JEST_TEST_FLOOR=32 # 31 actual database cases plus one admission case
readonly POSTGRES_TEST_FILE="supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs"
readonly POSTGRES_TEST_FLOOR=1
readonly SCHOOL_SCOPE_POSTGRES_TEST_FILE="supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs"
readonly SCHOOL_SCOPE_POSTGRES_TEST_FLOOR=9
readonly BULK_IMPORT_POSTGRES_TEST_FILE="supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs"
readonly BULK_IMPORT_POSTGRES_TEST_FLOOR=8
readonly BPA_TRANSPORT_POSTGRES_TEST_FILE="supabase/migrations/tests/bpa_transport.postgres.test.mjs"
readonly BPA_TRANSPORT_POSTGRES_TEST_FLOOR=17
readonly PAYMENT_REVERSAL_RACE_POSTGRES_DATABASE="brightpath_payment_reversal_race_proof"
readonly PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FILE="supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs"
readonly PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FLOOR=3
readonly IMPORT_RECOVERY_JEST_TEST_FILE="src/import/bulk-import-recovery.postgres.integration.spec.ts"
readonly IMPORT_RECOVERY_JEST_TEST_FLOOR=26
readonly PASSKEY_JEST_TEST_FILE="src/auth/passkey-credential-inventory.postgres.integration.spec.ts"
readonly PASSKEY_JEST_TEST_FLOOR=2
readonly JEST_TEST_FILE="src/finance/captured-cash-quarantine.postgres.integration.spec.ts"
readonly JEST_TEST_FLOOR=11
readonly WRITER_JEST_TEST_FILE="src/finance/finance-writer-callgraph.postgres.integration.spec.ts"
readonly WRITER_JEST_TEST_FLOOR=21
# INV-MONEY-023 / INV-CONC-001 (G4.4): the ledger headroom proof drives the
# production manual-settlement, allocation and reversal services on the same
# whole-chain writer database, so it shares that database and runs after the
# writer call-graph proof (it resets its own fixture before every case).
readonly LEDGER_HEADROOM_JEST_TEST_FILE="src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts"
readonly LEDGER_HEADROOM_JEST_TEST_FLOOR=8
readonly WRITER_SUPABASE_IDENTITIES_FIXTURE="supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql"
# INV-TENANCY-030 (feature 14 FR-015, gate [73] guarded history): the guarded and
# append-only history tables refuse every undeclared change at the database. The
# guards exist only in the migrations, so these proofs run on their own copy of the
# writer database's WHOLE-chain replay (taken before any writer fixture runs) and
# the floor is the exact number of tests the seven files register against it.
readonly GUARDED_HISTORY_POSTGRES_DATABASE="brightpath_guarded_history_proof"
readonly GUARDED_HISTORY_JEST_TEST_FILES=(
  "src/academic-publication/grade-history-guard.postgres.integration.spec.ts"
  "src/academic/research-history-guard.postgres.integration.spec.ts"
  "src/finance/payout-history-guard.postgres.integration.spec.ts"
  "src/integrations/provider-callback-history-guard.postgres.integration.spec.ts"
  "src/queues/webhook-outbox-history-guard.postgres.integration.spec.ts"
  "src/common/history-no-truncate-guard.postgres.integration.spec.ts"
  "src/sync/native-offline-receipt-history-guard.postgres.integration.spec.ts"
)
readonly GUARDED_HISTORY_JEST_TEST_FLOOR=241
# OWNER-2026-11-08-LOCAL / INV-CONTRACT-008: the writer database replays the WHOLE
# repository migration chain, derived from the directory (never a hand list), so
# the proof cannot silently run against a stale schema. The chain begins with the
# Supabase baseline migration, exactly like a real from-scratch replay.
readonly WRITER_MIGRATION_DIR="supabase/migrations"
readonly WRITER_MIN_CHAIN_FILES=200
WRITER_CHAIN_FILES=()
while IFS= read -r _chain_file; do
  WRITER_CHAIN_FILES+=("$_chain_file")
done < <(ls "$WRITER_MIGRATION_DIR"/*.sql 2>/dev/null | LC_ALL=C sort)

tap_metric() {
  _tap_output="$1"
  _tap_name="$2"
  printf '%s\n' "$_tap_output" \
    | awk -v metric="$_tap_name" '$1 == "#" && $2 == metric && $3 ~ /^[0-9]+$/ { value=$3 } END { if (value != "") print value }'
}

require_tap_floor() {
  _tap_label="$1"
  _tap_status="$2"
  _tap_floor="$3"
  _tap_output="$4"
  _tap_tests=$(tap_metric "$_tap_output" tests)
  _tap_passes=$(tap_metric "$_tap_output" pass)
  _tap_failures=$(tap_metric "$_tap_output" fail)
  _tap_cancelled=$(tap_metric "$_tap_output" cancelled)
  _tap_skipped=$(tap_metric "$_tap_output" skipped)
  _tap_todo=$(tap_metric "$_tap_output" todo)
  _tap_tests=${_tap_tests:-0}
  _tap_passes=${_tap_passes:-0}
  _tap_failures=${_tap_failures:-0}
  _tap_cancelled=${_tap_cancelled:-0}
  _tap_skipped=${_tap_skipped:-0}
  _tap_todo=${_tap_todo:-0}

  if [ "$_tap_status" -ne 0 ] \
      || [ "$_tap_tests" -lt "$_tap_floor" ] \
      || [ "$_tap_passes" -ne "$_tap_tests" ] \
      || [ "$_tap_failures" -ne 0 ] \
      || [ "$_tap_cancelled" -ne 0 ] \
      || [ "$_tap_skipped" -ne 0 ] \
      || [ "$_tap_todo" -ne 0 ]; then
    echo "FAIL: $_tap_label (exit $_tap_status, $_tap_passes/$_tap_tests passed, floor $_tap_floor, skipped $_tap_skipped, todo $_tap_todo)"
    return 1
  fi
  return 0
}

require_jest_floor() {
  _jest_label="$1"
  _jest_status="$2"
  _jest_floor="$3"
  _jest_tests="$4"
  _jest_passes="$5"
  _jest_tests=${_jest_tests:-0}
  _jest_passes=${_jest_passes:-0}
  if [ "$_jest_status" -ne 0 ] \
      || [ "$_jest_tests" -lt "$_jest_floor" ] \
      || [ "$_jest_passes" -ne "$_jest_tests" ]; then
    echo "FAIL: $_jest_label (exit $_jest_status, $_jest_passes/$_jest_tests passed, floor $_jest_floor)"
    return 1
  fi
  return 0
}

require_plain_balance_contract() {
  _balance_contract="$1"
  if [ "$_balance_contract" != "NEVER:null:null" ]; then
    return 1
  fi
  return 0
}

selftest() {
  _good_tap='# tests 2
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _short_tap='# tests 1
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _partial_tap='# tests 2
# pass 1
# fail 0
# cancelled 0
# skipped 1
# todo 0'
  _failed_tap='# tests 2
# pass 1
# fail 1
# cancelled 0
# skipped 0
# todo 0'
  _school_tap='# tests 9
# pass 9
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _school_short_tap='# tests 8
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _school_skipped_tap='# tests 9
# pass 8
# fail 0
# cancelled 0
# skipped 1
# todo 0'
  _bulk_tap='# tests 8
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _bulk_short_tap='# tests 7
# pass 7
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _transport_tap='# tests 17
# pass 17
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _transport_short_tap='# tests 16
# pass 16
# fail 0
# cancelled 0
# skipped 0
# todo 0'

  require_tap_floor selftest 0 2 "$_good_tap" >/dev/null || {
    echo "FAIL: the PostgreSQL TAP floor rejected a complete passing suite"
    return 1
  }
  if require_tap_floor selftest 0 2 "$_short_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor admitted a shrunken suite"
    return 1
  fi
  if require_tap_floor selftest 0 2 "$_partial_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor admitted a skipped test"
    return 1
  fi
  if require_tap_floor selftest 0 2 "$_failed_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor admitted a failed test"
    return 1
  fi
  if require_tap_floor selftest 9 2 "$_good_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor ignored the runner exit status"
    return 1
  fi
  require_tap_floor selftest 0 "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
      "$_school_tap" >/dev/null || {
    echo "FAIL: the school-scope TAP floor rejected the complete suite"
    return 1
  }
  if require_tap_floor selftest 0 "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
      "$_school_short_tap" >/dev/null; then
    echo "FAIL: the school-scope TAP floor admitted a shrunken suite"
    return 1
  fi
  if require_tap_floor selftest 0 "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
      "$_school_skipped_tap" >/dev/null; then
    echo "FAIL: the school-scope TAP floor admitted a skipped test"
    return 1
  fi
  require_tap_floor selftest 0 "$BULK_IMPORT_POSTGRES_TEST_FLOOR" \
      "$_bulk_tap" >/dev/null || {
    echo "FAIL: the bulk-import TAP floor rejected the complete suite"
    return 1
  }
  if require_tap_floor selftest 0 "$BULK_IMPORT_POSTGRES_TEST_FLOOR" \
      "$_bulk_short_tap" >/dev/null; then
    echo "FAIL: the bulk-import TAP floor admitted a shrunken suite"
    return 1
  fi
  require_tap_floor selftest 0 "$BPA_TRANSPORT_POSTGRES_TEST_FLOOR" \
      "$_transport_tap" >/dev/null || {
    echo "FAIL: the transport TAP floor rejected the complete suite"
    return 1
  }
  if require_tap_floor selftest 0 "$BPA_TRANSPORT_POSTGRES_TEST_FLOOR" \
      "$_transport_short_tap" >/dev/null; then
    echo "FAIL: the transport TAP floor admitted a shrunken suite"
    return 1
  fi
  require_jest_floor selftest 0 2 2 2 >/dev/null || {
    echo "FAIL: the Jest floor rejected a complete passing suite"
    return 1
  }
  if require_jest_floor selftest 0 3 2 2 >/dev/null; then
    echo "FAIL: the Jest floor admitted a shrunken suite"
    return 1
  fi
  if require_jest_floor selftest 0 2 2 1 >/dev/null; then
    echo "FAIL: the Jest floor admitted a non-passing test"
    return 1
  fi
  if require_jest_floor selftest 9 2 2 2 >/dev/null; then
    echo "FAIL: the Jest floor ignored the runner exit status"
    return 1
  fi
  if require_jest_floor selftest 0 2 0 0 >/dev/null; then
    echo "FAIL: the Jest floor admitted missing summary evidence"
    return 1
  fi
  require_jest_floor selftest 0 "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
      "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
      "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the natural-key lock Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
      "$((NATURAL_KEY_LOCK_JEST_TEST_FLOOR - 1))" \
      "$((NATURAL_KEY_LOCK_JEST_TEST_FLOOR - 1))" >/dev/null; then
    echo "FAIL: the natural-key lock Jest floor admitted a shrunken suite"
    return 1
  fi
  require_jest_floor selftest 0 "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
      "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
      "$INVITATION_REISSUE_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the invitation re-issue Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
      "0" "0" >/dev/null; then
    echo "FAIL: the invitation re-issue Jest floor admitted a skipped suite"
    return 1
  fi
  require_jest_floor selftest 0 "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
      "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
      "$LEDGER_HEADROOM_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the ledger headroom Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
      "1" "1" >/dev/null; then
    echo "FAIL: the ledger headroom Jest floor admitted the no-database admission case alone"
    return 1
  fi
  require_jest_floor selftest 0 "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "$GUARDED_HISTORY_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the guarded-history Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "$((GUARDED_HISTORY_JEST_TEST_FLOOR - 1))" \
      "$((GUARDED_HISTORY_JEST_TEST_FLOOR - 1))" >/dev/null; then
    echo "FAIL: the guarded-history Jest floor admitted a shrunken suite"
    return 1
  fi
  if require_jest_floor selftest 0 "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "${#GUARDED_HISTORY_JEST_TEST_FILES[@]}" \
      "${#GUARDED_HISTORY_JEST_TEST_FILES[@]}" >/dev/null; then
    echo "FAIL: the guarded-history Jest floor admitted the admission-only run (no database)"
    return 1
  fi
  require_plain_balance_contract "NEVER:null:null" || {
    echo "FAIL: the balance-contract check rejected the canonical plain column"
    return 1
  }
  if require_plain_balance_contract "ALWAYS:present:null"; then
    echo "FAIL: the balance-contract check admitted a generated column"
    return 1
  fi
  echo "PASS: PostgreSQL regression runner selftest (25 mutation cases)"
}

if [ "${1:-}" = "--selftest" ]; then
  if [ "$#" -ne 1 ]; then
    echo "Usage: bash scripts/run-r124-finance-postgres-regression.sh [--selftest]" >&2
    exit 2
  fi
  selftest
  exit $?
fi
if [ "$#" -ne 0 ]; then
  echo "Usage: bash scripts/run-r124-finance-postgres-regression.sh [--selftest]" >&2
  exit 2
fi

if [ ! -f "$POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required real-PostgreSQL proof is missing: $POSTGRES_TEST_FILE"
  exit 1
fi
if [ ! -f "$SCHOOL_SCOPE_POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required school-scope PostgreSQL proof is missing: $SCHOOL_SCOPE_POSTGRES_TEST_FILE"
  exit 1
fi
if [ ! -f "$BULK_IMPORT_POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required bulk-import PostgreSQL proof is missing: $BULK_IMPORT_POSTGRES_TEST_FILE"
  exit 1
fi
if [ ! -f "$BPA_TRANSPORT_POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required transport custody PostgreSQL proof is missing: $BPA_TRANSPORT_POSTGRES_TEST_FILE"
  exit 1
fi
for _required_file in \
    "backend/$BFF_JEST_TEST_FILE" \
    "supabase/migrations/20260906020000_durable_bff_sessions.sql" \
    "backend/$IMPORT_RECOVERY_JEST_TEST_FILE" \
    "backend/$PASSKEY_JEST_TEST_FILE" \
    "backend/$INVITATION_REISSUE_JEST_TEST_FILE" \
    "backend/$JEST_TEST_FILE" \
    "backend/$WRITER_JEST_TEST_FILE" \
    "backend/$LEDGER_HEADROOM_JEST_TEST_FILE" \
    "${GUARDED_HISTORY_JEST_TEST_FILES[@]/#/backend/}" \
    "$WRITER_SUPABASE_IDENTITIES_FIXTURE"; do
  if [ ! -f "$_required_file" ]; then
    echo "FAIL: required production-writer PostgreSQL input is missing: $_required_file"
    exit 1
  fi
done
if [ "${#WRITER_CHAIN_FILES[@]}" -lt "$WRITER_MIN_CHAIN_FILES" ]; then
  echo "FAIL: derived only ${#WRITER_CHAIN_FILES[@]} migrations from $WRITER_MIGRATION_DIR (floor $WRITER_MIN_CHAIN_FILES)"
  exit 1
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "FAIL: Docker is required for the mandatory PostgreSQL 17 proof"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "FAIL: the Docker daemon is unavailable; PostgreSQL 17 proof did not run"
  exit 1
fi

RUN_DIR=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-r124-finance-pg.XXXXXX") || {
  echo "FAIL: could not allocate the PostgreSQL proof identity"
  exit 1
}
RUN_TOKEN=${RUN_DIR##*.}
if ! printf '%s' "$RUN_TOKEN" | grep -Eq '^[A-Za-z0-9]+$'; then
  echo "FAIL: invalid PostgreSQL proof identity"
  rmdir "$RUN_DIR" 2>/dev/null || true
  exit 1
fi
CONTAINER_NAME="brightpath-r124-finance-pg-$RUN_TOKEN"
CONTAINER_STARTED=0

cleanup() {
  _cleanup_status="$1"
  trap - EXIT
  if [ "$CONTAINER_STARTED" -eq 1 ]; then
    if ! printf '%s' "$CONTAINER_NAME" \
        | grep -Eq '^brightpath-r124-finance-pg-[A-Za-z0-9]+$'; then
      echo "FAIL: refusing cleanup for an invalid container identity" >&2
      _cleanup_status=1
    elif ! docker rm --force "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: could not remove PostgreSQL proof container $CONTAINER_NAME" >&2
      _cleanup_status=1
    elif docker inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: PostgreSQL proof container survived cleanup: $CONTAINER_NAME" >&2
      _cleanup_status=1
    fi
  fi
  if ! rmdir "$RUN_DIR" 2>/dev/null; then
    echo "FAIL: could not remove PostgreSQL proof identity directory $RUN_DIR" >&2
    _cleanup_status=1
  fi
  exit "$_cleanup_status"
}
trap 'cleanup "$?"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

if ! docker run --detach --rm \
    --name "$CONTAINER_NAME" \
    --label com.brightpath.verification=r124-finance-writer-lock \
    --publish 127.0.0.1::5432 \
    --env "POSTGRES_USER=$POSTGRES_USER" \
    --env "POSTGRES_PASSWORD=$POSTGRES_PASSWORD" \
    --env "POSTGRES_DB=$POSTGRES_DATABASE" \
    --health-cmd "pg_isready -U $POSTGRES_USER -d $POSTGRES_DATABASE" \
    --health-interval 1s \
    --health-timeout 2s \
    --health-retries 45 \
    "$POSTGRES_IMAGE" >/dev/null; then
  echo "FAIL: could not start isolated $POSTGRES_IMAGE"
  exit 1
fi
CONTAINER_STARTED=1

HOST_PORT=$(docker port "$CONTAINER_NAME" 5432/tcp 2>/dev/null \
  | awk -F: '$1 == "127.0.0.1" && $NF ~ /^[0-9]+$/ { print $NF; exit }')
if [ -z "$HOST_PORT" ] || [ "$HOST_PORT" -lt 1 ] || [ "$HOST_PORT" -gt 65535 ]; then
  echo "FAIL: isolated PostgreSQL port was not published on loopback"
  exit 1
fi

health=""
attempt=0
while [ "$attempt" -lt 45 ]; do
  health=$(docker inspect --format '{{.State.Health.Status}}' "$CONTAINER_NAME" 2>/dev/null || true)
  [ "$health" = "healthy" ] && break
  [ "$health" = "unhealthy" ] && break
  attempt=$((attempt + 1))
  sleep 1
done
if [ "$health" != "healthy" ]; then
  echo "FAIL: isolated PostgreSQL 17 did not become healthy (status ${health:-missing})"
  docker logs "$CONTAINER_NAME" 2>&1 || true
  exit 1
fi

POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$POSTGRES_DATABASE"
POSTGRES_OUT=$(R124_POSTGRES_URL="$POSTGRES_URL" \
  node --test --test-reporter=tap "$POSTGRES_TEST_FILE" 2>&1)
POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 finance-writer lock proof" \
    "$POSTGRES_STATUS" \
    "$POSTGRES_TEST_FLOOR" \
    "$POSTGRES_OUT"; then
  printf '%s\n' "$POSTGRES_OUT"
  exit 1
fi

POSTGRES_TESTS=$(tap_metric "$POSTGRES_OUT" tests)

# INV-TENANCY-009: execute the exact school-scope migration on PostgreSQL 17.
# A dedicated database prevents its destructive admission fixtures from
# sharing state with either finance proof while retaining this runner's owned
# container lifecycle and fail-closed Docker requirement.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$SCHOOL_SCOPE_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated school-scope proof database"
  exit 1
fi
SCHOOL_SCOPE_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$SCHOOL_SCOPE_POSTGRES_DATABASE"
SCHOOL_SCOPE_POSTGRES_OUT=$(R124_SCHOOL_SCOPE_POSTGRES_URL="$SCHOOL_SCOPE_POSTGRES_URL" \
  node --test --test-reporter=tap \
    supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs 2>&1)
SCHOOL_SCOPE_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 school-authorization-scope proof" \
    "$SCHOOL_SCOPE_POSTGRES_STATUS" \
    "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
    "$SCHOOL_SCOPE_POSTGRES_OUT"; then
  printf '%s\n' "$SCHOOL_SCOPE_POSTGRES_OUT"
  exit 1
fi
SCHOOL_SCOPE_POSTGRES_TESTS=$(tap_metric "$SCHOOL_SCOPE_POSTGRES_OUT" tests)

# INV-CONC-036: execute the exact durable bulk-import migration in its own
# database and prove leases, CAS checkpoints, cancellation and receipt atomicity.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$BULK_IMPORT_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated bulk-import proof database"
  exit 1
fi
BULK_IMPORT_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$BULK_IMPORT_POSTGRES_DATABASE"
BULK_IMPORT_POSTGRES_OUT=$(R124_BULK_IMPORT_POSTGRES_URL="$BULK_IMPORT_POSTGRES_URL" \
  node --test --test-reporter=tap \
    supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs 2>&1)
BULK_IMPORT_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 durable bulk-import proof" \
    "$BULK_IMPORT_POSTGRES_STATUS" \
    "$BULK_IMPORT_POSTGRES_TEST_FLOOR" \
    "$BULK_IMPORT_POSTGRES_OUT"; then
  printf '%s\n' "$BULK_IMPORT_POSTGRES_OUT"
  exit 1
fi
BULK_IMPORT_POSTGRES_TESTS=$(tap_metric "$BULK_IMPORT_POSTGRES_OUT" tests)

# INV-CONC-001 / INV-TENANCY-009 / INV-VERIFY-001/008/014 (BPA-TRANSPORT,
# feature 38): execute the exact transport migration on PostgreSQL 17 in its
# own database and prove what PGlite cannot - that two independent sessions
# writing different custody kinds for one learner and trip are serialised, so
# a release and an uncertain report never both commit. The TAP floor below is
# selftested above, and the same clauses are cited by run-migration-regression-
# gate.sh, which ci-local-gates.sh runs as gate [17] and which runs this runner.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$BPA_TRANSPORT_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated transport custody proof database"
  exit 1
fi
BPA_TRANSPORT_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$BPA_TRANSPORT_POSTGRES_DATABASE"
BPA_TRANSPORT_POSTGRES_OUT=$(BPA_TRANSPORT_POSTGRES_URL="$BPA_TRANSPORT_POSTGRES_URL" \
  node --test --test-reporter=tap "$BPA_TRANSPORT_POSTGRES_TEST_FILE" 2>&1)
BPA_TRANSPORT_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 transport custody proof" \
    "$BPA_TRANSPORT_POSTGRES_STATUS" \
    "$BPA_TRANSPORT_POSTGRES_TEST_FLOOR" \
    "$BPA_TRANSPORT_POSTGRES_OUT"; then
  printf '%s\n' "$BPA_TRANSPORT_POSTGRES_OUT"
  exit 1
fi
BPA_TRANSPORT_POSTGRES_TESTS=$(tap_metric "$BPA_TRANSPORT_POSTGRES_OUT" tests)

# INV-MONEY-016 / INV-CONC-001 (PR #436 gate round 3, RACE-1): the reversal
# source binding and the payment money guard must serialise on the payment row.
# PGlite is single-connection, so run the reversal migration chain on
# PostgreSQL 17 in its own database and interleave two sessions. A reversal
# insert and a payment money update may never both commit a mismatched pair.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$PAYMENT_REVERSAL_RACE_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated payment reversal race proof database"
  exit 1
fi
PAYMENT_REVERSAL_RACE_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$PAYMENT_REVERSAL_RACE_POSTGRES_DATABASE"
PAYMENT_REVERSAL_RACE_POSTGRES_OUT=$(PAYMENT_REVERSAL_RACE_POSTGRES_URL="$PAYMENT_REVERSAL_RACE_POSTGRES_URL" \
  node --test --test-reporter=tap "$PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FILE" 2>&1)
PAYMENT_REVERSAL_RACE_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 payment reversal money-binding race proof" \
    "$PAYMENT_REVERSAL_RACE_POSTGRES_STATUS" \
    "$PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FLOOR" \
    "$PAYMENT_REVERSAL_RACE_POSTGRES_OUT"; then
  printf '%s\n' "$PAYMENT_REVERSAL_RACE_POSTGRES_OUT"
  exit 1
fi
PAYMENT_REVERSAL_RACE_POSTGRES_TESTS=$(tap_metric "$PAYMENT_REVERSAL_RACE_POSTGRES_OUT" tests)

PRISMA_OUT=$(cd backend && DATABASE_URL="$POSTGRES_URL" \
  DIRECT_URL="$POSTGRES_URL" ./node_modules/.bin/prisma generate 2>&1)
PRISMA_STATUS=$?
if [ "$PRISMA_STATUS" -ne 0 ]; then
  echo "FAIL: Prisma generation for production-helper PostgreSQL proof exited $PRISMA_STATUS"
  printf '%s\n' "$PRISMA_OUT"
  exit 1
fi

if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$PASSKEY_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned passkey snapshot proof database"
  exit 1
fi
PASSKEY_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$PASSKEY_POSTGRES_DATABASE"
PASSKEY_JEST_OUT=$(cd backend && \
  R124_PASSKEY_POSTGRES_URL="$PASSKEY_POSTGRES_URL" \
  DATABASE_URL="$PASSKEY_POSTGRES_URL" \
  DIRECT_URL="$PASSKEY_POSTGRES_URL" \
  ./node_modules/.bin/jest --config ./test/jest-integration.json \
    --runInBand --runTestsByPath "$PASSKEY_JEST_TEST_FILE" --colors=false 2>&1)
PASSKEY_JEST_STATUS=$?
PASSKEY_JEST_PASSES=$(printf '%s\n' "$PASSKEY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' | tail -1)
PASSKEY_JEST_TESTS=$(printf '%s\n' "$PASSKEY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' | tail -1)
if ! require_jest_floor "actual passkey PostgreSQL snapshot and authority proof" \
    "$PASSKEY_JEST_STATUS" "$PASSKEY_JEST_TEST_FLOOR" \
    "$PASSKEY_JEST_TESTS" "$PASSKEY_JEST_PASSES"; then
  printf '%s\n' "$PASSKEY_JEST_OUT"
  exit 1
fi

IMPORT_RECOVERY_JEST_OUT=$(cd backend && \
  R124_BULK_IMPORT_POSTGRES_URL="$BULK_IMPORT_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  DATABASE_URL="$BULK_IMPORT_POSTGRES_URL" \
  DIRECT_URL="$BULK_IMPORT_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$IMPORT_RECOVERY_JEST_TEST_FILE" \
    --colors=false 2>&1)
IMPORT_RECOVERY_JEST_STATUS=$?
IMPORT_RECOVERY_JEST_PASSES=$(printf '%s\n' "$IMPORT_RECOVERY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
IMPORT_RECOVERY_JEST_TESTS=$(printf '%s\n' "$IMPORT_RECOVERY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "actual production import coordinator/store PostgreSQL proof" \
    "$IMPORT_RECOVERY_JEST_STATUS" \
    "$IMPORT_RECOVERY_JEST_TEST_FLOOR" \
    "$IMPORT_RECOVERY_JEST_TESTS" \
    "$IMPORT_RECOVERY_JEST_PASSES"; then
  printf '%s\n' "$IMPORT_RECOVERY_JEST_OUT"
  exit 1
fi

# INV-CONC-037: the production withNaturalKeyLock helper must run and serialize
# on real PostgreSQL; mocked Prisma cannot see that a void lock result fails
# under $queryRaw.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$NATURAL_KEY_LOCK_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned natural-key lock proof database"
  exit 1
fi
NATURAL_KEY_LOCK_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$NATURAL_KEY_LOCK_POSTGRES_DATABASE"
NATURAL_KEY_LOCK_JEST_OUT=$(cd backend && \
  BP_NATURAL_KEY_LOCK_POSTGRES_URL="$NATURAL_KEY_LOCK_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$NATURAL_KEY_LOCK_JEST_TEST_FILE" \
    --colors=false 2>&1)
NATURAL_KEY_LOCK_JEST_STATUS=$?
NATURAL_KEY_LOCK_JEST_PASSES=$(printf '%s\n' "$NATURAL_KEY_LOCK_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
NATURAL_KEY_LOCK_JEST_TESTS=$(printf '%s\n' "$NATURAL_KEY_LOCK_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "natural-key advisory lock PostgreSQL proof" \
    "$NATURAL_KEY_LOCK_JEST_STATUS" \
    "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
    "$NATURAL_KEY_LOCK_JEST_TESTS" \
    "$NATURAL_KEY_LOCK_JEST_PASSES"; then
  printf '%s\n' "$NATURAL_KEY_LOCK_JEST_OUT"
  exit 1
fi

# INV-CONC-039: the invitation re-issue must run against real PostgreSQL 17
# with the migration's microsecond updated_at, not the mocked Prisma unit spec.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$INVITATION_REISSUE_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned invitation re-issue proof database"
  exit 1
fi
INVITATION_REISSUE_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$INVITATION_REISSUE_POSTGRES_DATABASE"
INVITATION_REISSUE_JEST_OUT=$(cd backend && \
  BP_INVITATION_REISSUE_POSTGRES_URL="$INVITATION_REISSUE_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$INVITATION_REISSUE_JEST_TEST_FILE" \
    --colors=false 2>&1)
INVITATION_REISSUE_JEST_STATUS=$?
INVITATION_REISSUE_JEST_PASSES=$(printf '%s\n' "$INVITATION_REISSUE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
INVITATION_REISSUE_JEST_TESTS=$(printf '%s\n' "$INVITATION_REISSUE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "invitation re-issue PostgreSQL proof (INV-CONC-039)" \
    "$INVITATION_REISSUE_JEST_STATUS" \
    "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
    "$INVITATION_REISSUE_JEST_TESTS" \
    "$INVITATION_REISSUE_JEST_PASSES"; then
  printf '%s\n' "$INVITATION_REISSUE_JEST_OUT"
  exit 1
fi

JEST_OUT=$(cd backend && \
  R124_POSTGRES_URL="$POSTGRES_URL" \
  DATABASE_URL="$POSTGRES_URL" \
  DIRECT_URL="$POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$JEST_TEST_FILE" \
    --colors=false 2>&1)
JEST_STATUS=$?
JEST_PASSES=$(printf '%s\n' "$JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
JEST_TESTS=$(printf '%s\n' "$JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "actual production-helper PostgreSQL proof" \
    "$JEST_STATUS" \
    "$JEST_TEST_FLOOR" \
    "$JEST_TESTS" \
    "$JEST_PASSES"; then
  printf '%s\n' "$JEST_OUT"
  exit 1
fi

# INV-MONEY-011/015, INV-CONTRACT-024, INV-CONC-001: the broader writer proof
# uses the repository's applied database contract, not a hand-written table
# double. A second database keeps its 456-table replay isolated from the small
# R124 predicate fixture above while retaining the same owned PG17 lifecycle.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$WRITER_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated production-writer proof database"
  exit 1
fi
WRITER_IDENTITIES_OUT=$(docker exec -i "$CONTAINER_NAME" \
    psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$WRITER_POSTGRES_DATABASE" \
      < "$WRITER_SUPABASE_IDENTITIES_FIXTURE" 2>&1)
WRITER_IDENTITIES_STATUS=$?
if [ "$WRITER_IDENTITIES_STATUS" -ne 0 ]; then
  echo "FAIL: could not initialize production-writer Supabase identities"
  printf '%s\n' "$WRITER_IDENTITIES_OUT"
  exit 1
fi

apply_writer_ddl() {
  _writer_ddl="$1"
  _writer_ddl_out=$(docker exec -i \
    --env PGOPTIONS='-c client_min_messages=warning' \
    "$CONTAINER_NAME" \
    psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" \
      -d "$WRITER_POSTGRES_DATABASE" < "$_writer_ddl" 2>&1)
  _writer_ddl_status=$?
  if [ "$_writer_ddl_status" -ne 0 ]; then
    echo "FAIL: production-writer schema replay failed: $_writer_ddl"
    printf '%s\n' "$_writer_ddl_out"
    return 1
  fi
}

for _writer_ddl in \
    "${WRITER_CHAIN_FILES[@]}"; do
  apply_writer_ddl "$_writer_ddl" || exit 1
done

# INV-MONEY-017: the canonical applied contract stores a plain, writer-
# maintained derived balance. Baseline replay begins with a generated column,
# so this catalog assertion proves R124 performed the required conversion
# before any production writer is allowed to execute.
WRITER_BALANCE_CONTRACT=$(docker exec "$CONTAINER_NAME" \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$WRITER_POSTGRES_DATABASE" \
    -Atc "SELECT is_generated || ':' ||
      CASE WHEN generation_expression IS NULL THEN 'null' ELSE 'present' END || ':' ||
      CASE WHEN column_default IS NULL THEN 'null' ELSE 'present' END
      FROM information_schema.columns
      WHERE table_schema='public' AND table_name='invoices'
        AND column_name='balance'" 2>/dev/null)
if ! require_plain_balance_contract "$WRITER_BALANCE_CONTRACT"; then
  echo "FAIL: R124 did not convert invoices.balance to the canonical plain/no-default writer contract (observed ${WRITER_BALANCE_CONTRACT:-missing})"
  exit 1
fi

# The cluster-wide identities exist once per cluster, so the guarded-history
# database is a template copy of the freshly replayed writer database rather
# than a second bootstrap.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      -T "$WRITER_POSTGRES_DATABASE" \
      "$GUARDED_HISTORY_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create the guarded-history proof database from the whole-chain replay"
  exit 1
fi

WRITER_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$WRITER_POSTGRES_DATABASE"
WRITER_JEST_OUT=$(cd backend && \
  R124_WRITER_POSTGRES_URL="$WRITER_POSTGRES_URL" \
  DATABASE_URL="$WRITER_POSTGRES_URL" \
  DIRECT_URL="$WRITER_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$WRITER_JEST_TEST_FILE" \
    --colors=false 2>&1)
WRITER_JEST_STATUS=$?
WRITER_JEST_PASSES=$(printf '%s\n' "$WRITER_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
WRITER_JEST_TESTS=$(printf '%s\n' "$WRITER_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "production finance-writer call-graph PostgreSQL proof" \
    "$WRITER_JEST_STATUS" \
    "$WRITER_JEST_TEST_FLOOR" \
    "$WRITER_JEST_TESTS" \
    "$WRITER_JEST_PASSES"; then
  printf '%s\n' "$WRITER_JEST_OUT"
  exit 1
fi

# INV-MONEY-023 / INV-CONC-001 (G4.4): exact string money, row currency and
# conserved settlement/obligation headroom under concurrent production writers.
LEDGER_HEADROOM_JEST_OUT=$(cd backend && \
  R124_WRITER_POSTGRES_URL="$WRITER_POSTGRES_URL" \
  DATABASE_URL="$WRITER_POSTGRES_URL" \
  DIRECT_URL="$WRITER_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$LEDGER_HEADROOM_JEST_TEST_FILE" \
    --colors=false 2>&1)
LEDGER_HEADROOM_JEST_STATUS=$?
LEDGER_HEADROOM_JEST_PASSES=$(printf '%s\n' "$LEDGER_HEADROOM_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
LEDGER_HEADROOM_JEST_TESTS=$(printf '%s\n' "$LEDGER_HEADROOM_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "ledger headroom PostgreSQL proof (G4.4)" \
    "$LEDGER_HEADROOM_JEST_STATUS" \
    "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
    "$LEDGER_HEADROOM_JEST_TESTS" \
    "$LEDGER_HEADROOM_JEST_PASSES"; then
  printf '%s\n' "$LEDGER_HEADROOM_JEST_OUT"
  exit 1
fi

# INV-TENANCY-030 (gate [73] guarded history, feature 14 FR-015): the guard
# proofs run on their own copy of the whole-chain database, taken from the writer
# database right after its replay (before any writer fixture runs), so their
# committed fixture rows never meet the finance writer's resets.
GUARDED_HISTORY_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$GUARDED_HISTORY_POSTGRES_DATABASE"
GUARDED_HISTORY_JEST_OUT=$(cd backend && \
  BP_GUARDED_HISTORY_POSTGRES_URL="$GUARDED_HISTORY_POSTGRES_URL" \
  DATABASE_URL="$GUARDED_HISTORY_POSTGRES_URL" \
  DIRECT_URL="$GUARDED_HISTORY_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "${GUARDED_HISTORY_JEST_TEST_FILES[@]}" \
    --colors=false 2>&1)
GUARDED_HISTORY_JEST_STATUS=$?
GUARDED_HISTORY_JEST_PASSES=$(printf '%s\n' "$GUARDED_HISTORY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
GUARDED_HISTORY_JEST_TESTS=$(printf '%s\n' "$GUARDED_HISTORY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "guarded-history PostgreSQL proof (INV-TENANCY-030)" \
    "$GUARDED_HISTORY_JEST_STATUS" \
    "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
    "$GUARDED_HISTORY_JEST_TESTS" \
    "$GUARDED_HISTORY_JEST_PASSES"; then
  printf '%s\n' "$GUARDED_HISTORY_JEST_OUT"
  exit 1
fi

# ADR-005 / INV-CONTRACT-012: run after the legacy fixtures, which own their
# initial cluster-role bootstrap. Only this disposable cluster is changed;
# subsequent BFF tests require the real Supabase BYPASSRLS service-role model.
if ! docker exec "$CONTAINER_NAME" createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
    "$BFF_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned BFF session proof database"
  exit 1
fi
HAS_BYPASSRLS=$(docker exec "$CONTAINER_NAME" psql -U "$POSTGRES_USER" -d "$BFF_POSTGRES_DATABASE" \
    -t -A -f /dev/stdin <<< "SELECT rolbypassrls FROM pg_roles WHERE rolname='service_role'" 2>/dev/null | tr -d '[:space:]')
if [ "$HAS_BYPASSRLS" != "t" ]; then
  docker exec "$CONTAINER_NAME" psql -U "$POSTGRES_USER" -d "$BFF_POSTGRES_DATABASE" \
      -f /dev/stdin <<< 'ALTER ROLE service_role BYPASSRLS' >/dev/null 2>&1 || true
fi
BFF_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$BFF_POSTGRES_DATABASE"
BFF_JEST_OUT=$(cd backend && env -i PATH="$PATH" LANG=C LC_ALL=C TZ=UTC \
  BFF_SESSION_TEST_DATABASE_URL="$BFF_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  node node_modules/jest/bin/jest.js --config ./test/jest-integration.json \
    --runInBand --runTestsByPath "$BFF_JEST_TEST_FILE" --colors=false 2>&1)
BFF_JEST_STATUS=$?
BFF_JEST_PASSES=$(printf '%s\n' "$BFF_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' | tail -1)
BFF_JEST_TESTS=$(printf '%s\n' "$BFF_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' | tail -1)
if ! require_jest_floor "durable BFF session PostgreSQL proof" \
    "$BFF_JEST_STATUS" "$BFF_JEST_TEST_FLOOR" "$BFF_JEST_TESTS" "$BFF_JEST_PASSES"; then
  printf '%s\n' "$BFF_JEST_OUT"
  exit 1
fi
echo "PASS: durable BFF session PostgreSQL proof ($BFF_JEST_PASSES/$BFF_JEST_TESTS tests, floor $BFF_JEST_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 finance-writer lock proof ($POSTGRES_TESTS/$POSTGRES_TESTS tests, floor $POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 school-authorization-scope proof ($SCHOOL_SCOPE_POSTGRES_TESTS/$SCHOOL_SCOPE_POSTGRES_TESTS tests, floor $SCHOOL_SCOPE_POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 durable bulk-import proof ($BULK_IMPORT_POSTGRES_TESTS/$BULK_IMPORT_POSTGRES_TESTS tests, floor $BULK_IMPORT_POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 transport custody proof ($BPA_TRANSPORT_POSTGRES_TESTS/$BPA_TRANSPORT_POSTGRES_TESTS tests, floor $BPA_TRANSPORT_POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 payment reversal money-binding race proof ($PAYMENT_REVERSAL_RACE_POSTGRES_TESTS/$PAYMENT_REVERSAL_RACE_POSTGRES_TESTS tests, floor $PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FLOOR)"
echo "PASS: actual production import coordinator/store PostgreSQL proof ($IMPORT_RECOVERY_JEST_PASSES/$IMPORT_RECOVERY_JEST_TESTS tests, floor $IMPORT_RECOVERY_JEST_TEST_FLOOR)"
echo "PASS: actual passkey PostgreSQL snapshot and authority proof ($PASSKEY_JEST_PASSES/$PASSKEY_JEST_TESTS tests, floor $PASSKEY_JEST_TEST_FLOOR)"
echo "PASS: actual production-helper PostgreSQL proof ($JEST_PASSES/$JEST_TESTS tests, floor $JEST_TEST_FLOOR)"
echo "PASS: natural-key advisory lock PostgreSQL proof ($NATURAL_KEY_LOCK_JEST_PASSES/$NATURAL_KEY_LOCK_JEST_TESTS tests, floor $NATURAL_KEY_LOCK_JEST_TEST_FLOOR)"
echo "PASS: invitation re-issue PostgreSQL proof ($INVITATION_REISSUE_JEST_PASSES/$INVITATION_REISSUE_JEST_TESTS tests, floor $INVITATION_REISSUE_JEST_TEST_FLOOR)"
echo "PASS: production finance-writer call-graph PostgreSQL proof ($WRITER_JEST_PASSES/$WRITER_JEST_TESTS tests, floor $WRITER_JEST_TEST_FLOOR)"
echo "PASS: ledger headroom PostgreSQL proof ($LEDGER_HEADROOM_JEST_PASSES/$LEDGER_HEADROOM_JEST_TESTS tests, floor $LEDGER_HEADROOM_JEST_TEST_FLOOR)"
echo "PASS: guarded-history PostgreSQL proof ($GUARDED_HISTORY_JEST_PASSES/$GUARDED_HISTORY_JEST_TESTS tests, floor $GUARDED_HISTORY_JEST_TEST_FLOOR)"
```

### Exact nested contract: scripts/portal-typecheck-ratchet.sh

SHA-256 `53a7165f8449b4ef445167b128d5bf48c45e3729273c8bd62fc66123bf704516`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
#!/usr/bin/env bash
# INV-VERIFY-038-SHRINK-ONLY: diagnostic identity swaps, growth, strict shrink,
# and equality are proved by scripts/portal-typecheck-baseline.test.mjs.
# Portal typecheck RATCHET (2026-07-23).
#
# The portal's `typecheck` script used to run `tsc -p tsconfig.json --noEmit`
# against a solution-style config with "files": [] — it checked ZERO files
# (vacuous green). The package script now delegates here. This real check
# (`tsc -p tsconfig.app.json`) reveals a large legacy
# error baseline (mostly shim/JSX noise, tracked for gradual burn-down) — a
# hard gate would fail forever, so this is a RATCHET: fail only when the count
# INCREASES over the checked-in baseline; tighten the baseline when it drops.
#
# Proof it matters: the vacuous gate hid a file with SYNTAX errors (an import
# statement inside an interface, shipped in R49) that would have failed the
# next `vite build`/deploy.
#
# Usage: bash scripts/portal-typecheck-ratchet.sh          # gate
#        bash scripts/portal-typecheck-ratchet.sh --update # tighten baseline
#        bash scripts/portal-typecheck-ratchet.sh --selftest # prove detector
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd) || { echo "FAIL: repo root not found"; exit 1; }

# INV-VERIFY-001 mutation proof: run THIS script, copied into a temp fixture
# repo, against a stub tsc — hostile transcripts (count above the ratchet, a
# swapped-in diagnostic identity, a 0-file vacuous run, ...) must be rejected
# for the expected reason and clean ones accepted. Never touches the real
# apps/portal baselines.
if [ "${1:-}" = "--selftest" ]; then
  exec node "$REPO_ROOT/scripts/portal-typecheck-ratchet-selftest.mjs"
fi

cd "$REPO_ROOT/apps/portal" || { echo "FAIL: apps/portal not found"; exit 1; }
BASELINE_FILE=".typecheck-baseline"
DIAGNOSTIC_BASELINE_FILE=".typecheck-diagnostics-baseline"

# INV-VERIFY-001: the baseline is the ONLY thing that can make this gate fail,
# so an unreadable baseline must fail the gate, never soften it.
#
# `baseline=$(cat "$BASELINE_FILE" 2>/dev/null || echo 999999)` failed both
# ways at once. A MISSING file degraded to a 999999 ceiling — an unlimited
# allowance reported as PASS. And a file carrying a provenance comment (the
# convention already used by .semgrep-baseline and .vacuous-test-baseline) made
# `baseline` a multi-line string, so BOTH comparison branches below aborted with
# "integer expression expected"; there is no `set -e` here, so control simply
# fell through to `echo PASS` and exit 0 over any number of new type errors.
#
# scripts/semgrep-baseline.py is the repo's one scalar-baseline parser: it skips
# `#` comments and requires EXACTLY ONE numeric record. Reusing it (rather than
# re-implementing the rule here) is deliberate — a second copy is how the live
# parser regresses while its self-test stays green.
if ! baseline=$(python3 "$REPO_ROOT/scripts/semgrep-baseline.py" "$BASELINE_FILE"); then
  echo "FAIL: $BASELINE_FILE is missing or is not exactly one numeric record."
  echo "      A ratchet whose baseline cannot be read gates nothing — it must"
  echo "      not degrade to an unlimited allowance."
  exit 1
fi
case "$baseline" in
  ''|*[!0-9]*)
    echo "FAIL: $BASELINE_FILE did not yield a non-negative integer (got '$baseline')."
    exit 1
    ;;
esac

run_tsc() {
  # The full portal program exceeds Node 24's default 2 GiB heap in hosted CI.
  # Keep the larger heap scoped to tsc so every caller runs the same real gate.
  NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=8192" \
    pnpm exec tsc --pretty false "$@" 2>&1
}

# tsconfig.app.json is composite and its tsBuildInfoFile lives under
# apps/portal/node_modules. node_modules is shared across symlinked clones, so
# reusing that file lets another clone's stale build-info leak absolute paths
# into this run's diagnostic identities. Give each run its own build-info file
# in a fresh temp dir, removed on exit.
tsbuildinfo_dir=$(mktemp -d) || { echo "FAIL: could not create temp dir for tsc build-info"; exit 1; }
trap 'rm -f "$tsbuildinfo_dir/app.tsbuildinfo"; rmdir "$tsbuildinfo_dir" 2>/dev/null' EXIT

# One compiler invocation owns BOTH the exact diagnostic transcript and the
# exact source-membership proof. A separate successful --listFilesOnly process
# could previously lend a complete surface to an app compile that emitted one
# allowed legacy diagnostic and then crashed/OOMed part-way through.
out=$(run_tsc -p tsconfig.app.json --noEmit --listFiles --tsBuildInfoFile "$tsbuildinfo_dir/app.tsbuildinfo")
rc=$?
count=$(printf '%s\n' "$out" | grep -c "error TS" || true)
syntax=$(printf '%s\n' "$out" | grep -cE "error TS1[0-9]{3}:" || true)

# TypeScript 5.9.3's public ExitStatus contract is exact: 0 is success, 1 is
# DiagnosticsPresent_OutputsSkipped, and 2 is DiagnosticsPresent_OutputsGenerated.
# This is a composite project: a cold --noEmit compile may still write only its
# tsBuildInfoFile and therefore return 2; a warm compile with the same ordinary
# diagnostics returns 1. Both diagnostic statuses are valid only with a parsed,
# config-valid, exact-membership transcript. Invalid projects (3), reference
# cycles (4), crashes, and partial termination may never borrow an allowance.
if [ "$rc" -ne 0 ] && [ "$rc" -ne 1 ] && [ "$rc" -ne 2 ]; then
  echo "FAIL: portal app tsc terminated abnormally (exit $rc). Output:"
  printf '%s\n' "$out" | head -20
  exit 1
fi
if { [ "$rc" -eq 0 ] && [ "$count" -ne 0 ]; } ||
   { { [ "$rc" -eq 1 ] || [ "$rc" -eq 2 ]; } && [ "$count" -eq 0 ]; }; then
  echo "FAIL: portal app tsc exit/diagnostic transcript is inconsistent (exit $rc, $count parsed errors)."
  printf '%s\n' "$out" | head -20
  exit 1
fi

# Guard against a vacuous pass: tsc exiting nonzero WITHOUT any "error TS"
# lines means the check itself failed to run (npx/tsc missing, bad tsconfig
# path, OOM) — the exact silent-green failure mode this ratchet exists to
# kill. Never PASS (and never --update) on a run that didn't actually check.
if [ "$rc" -ne 0 ] && [ "$count" -eq 0 ]; then
  echo "FAIL: tsc did not run (exit $rc, no TS errors parsed). Output:"
  printf '%s\n' "$out" | head -10
  exit 1
fi

# A CONFIG-level diagnostic means tsc read no inputs — and it is itself an
# "error TS" line, so `count` becomes 1 and the guard above is satisfied. The
# worst case is exact: point `include` at a directory that does not exist and
# tsc emits `error TS18003: No inputs were found in config file`, rc=2,
# count=1, syntax=0 (the syntax regex wants four digits, so five-digit TS18003
# can never match it), and 1 < baseline printed "Ratchet can tighten: 6709 ->
# 1" and exited 0. This gate would have reported PASS while checking NOTHING.
if printf '%s\n' "$out" | grep -qE "error TS(18003|5[0-9]{3}):"; then
  echo "FAIL: tsc read no inputs / rejected the config — nothing was checked:"
  printf '%s\n' "$out" | grep -E "error TS(18003|5[0-9]{3}):" | head -5
  exit 1
fi

# …and exact membership of the compilation SURFACE. A coarse floor allowed
# hundreds of tracked src files to disappear while remaining above 5,000,
# making both the scalar and identity ratchets look legitimately smaller.
membership_out=$(printf '%s\n' "$out" \
  | node "$REPO_ROOT/scripts/portal-typecheck-source-membership.mjs" check 2>&1)
membership_rc=$?
if [ "$membership_rc" -ne 0 ]; then
  echo "FAIL: portal application compilation surface changed:"
  printf '%s\n' "$membership_out"
  exit 1
fi
printf '%s\n' "$membership_out"

# Playwright and the fail-closed API/offline probes are production verification
# programs too. They have their own config because the app config intentionally
# scopes itself to src/, but they must compile with zero errors.
e2e_out=$(run_tsc -p tsconfig.e2e.json --noEmit --listFiles)
e2e_rc=$?
if [ "$e2e_rc" -ne 0 ]; then
  echo "FAIL: portal E2E/config typecheck failed (exit $e2e_rc):"
  printf '%s\n' "$e2e_out" | head -20
  exit 1
fi
e2e_membership_out=$(printf '%s\n' "$e2e_out" \
  | node "$REPO_ROOT/scripts/portal-typecheck-source-membership.mjs" check-e2e 2>&1)
e2e_membership_rc=$?
if [ "$e2e_membership_rc" -ne 0 ]; then
  echo "FAIL: portal E2E/config compilation surface changed:"
  printf '%s\n' "$e2e_membership_out"
  exit 1
fi
printf '%s\n' "$e2e_membership_out"

# The Stripe webhook behavioral proof imports production Edge helpers that sit
# outside the portal composite root. Compile that cross-surface contract as its
# own zero-error program: dynamic import casts would let an Edge export or
# signature drift while the portal continued to report green.
stripe_out=$(run_tsc -p tsconfig.stripe-webhook.json --noEmit)
stripe_rc=$?
if [ "$stripe_rc" -ne 0 ]; then
  echo "FAIL: portal/Stripe cross-surface typecheck failed (exit $stripe_rc):"
  printf '%s\n' "$stripe_out" | head -20
  exit 1
fi
stripe_compiled=$(run_tsc -p tsconfig.stripe-webhook.json --noEmit --listFilesOnly \
  | grep -Ec '(/apps/portal/src/tests/webhooks/stripe-webhook\.test\.ts|/supabase/functions/stripe-webhook/(tenant-signing-secret|subscription-refund-coverage)\.ts|/supabase/functions/_shared/(stripe-amount|exact-money)\.ts)$' \
  || true)
STRIPE_CONTRACT_MIN_COMPILED=5
if [ "$stripe_compiled" -lt "$STRIPE_CONTRACT_MIN_COMPILED" ]; then
  echo "FAIL: tsc compiled only $stripe_compiled portal/Stripe contract files (floor $STRIPE_CONTRACT_MIN_COMPILED)."
  exit 1
fi
echo "portal/Stripe typecheck surface: $stripe_compiled files compiled, 0 errors"

# The generated Supabase client is a reviewed membership exception: the
# composite app project cannot serialize its inferred declaration type
# (TS7056) and the file may not be hand-edited, so it is type-checked in its
# own zero-error noEmit program instead (INV-STRUCT-004 reviewed-exception route).
supabase_client_out=$(run_tsc -p tsconfig.supabase-client.json --noEmit)
supabase_client_rc=$?
if [ "$supabase_client_rc" -ne 0 ]; then
  echo "FAIL: generated Supabase client typecheck failed (exit $supabase_client_rc):"
  printf '%s\n' "$supabase_client_out" | head -20
  exit 1
fi
supabase_client_compiled=$(run_tsc -p tsconfig.supabase-client.json --noEmit --listFilesOnly \
  | grep -Ec '/apps/portal/src/integrations/supabase/client\.ts$' || true)
if [ "$supabase_client_compiled" -ne 1 ]; then
  echo "FAIL: dedicated program did not compile apps/portal/src/integrations/supabase/client.ts."
  exit 1
fi
echo "generated Supabase client typecheck: compiled, 0 errors"

echo "portal typecheck: $count errors (baseline $baseline, syntax-class $syntax)"

# Syntax errors (TS1xxx) are NEVER acceptable — they break the vite build
# regardless of the semantic baseline.
if [ "$syntax" -gt 0 ]; then
  echo "FAIL: $syntax SYNTAX error(s) — these break 'vite build' outright:"
  printf '%s\n' "$out" | grep -E "error TS1[0-9]{3}:" | head -10
  exit 1
fi

# Refuse a regression before considering --update. Otherwise the maintenance
# command can turn a newly broken tree into the next accepted ceiling.
if [ "$count" -gt "$baseline" ]; then
  echo "FAIL: error count rose $baseline -> $count. New errors (vs baseline):"
  printf '%s\n' "$out" | grep "error TS" | head -15
  echo "Fix the new errors. This ratchet only permits downward baseline updates."
  exit 1
fi

# A scalar alone permits swaps: remove one legacy diagnostic, introduce one
# novel production error, and the count stays flat. Bind the allowance to a
# multiset of repo-relative file + TS code + normalized full message instead.
# Line/column are excluded so harmless movement does not rewrite the baseline;
# multiplicity is retained so duplicating an existing error is still fatal.
identity_out=$(printf '%s\n' "$out" \
  | node "$REPO_ROOT/scripts/portal-typecheck-diagnostics.mjs" check \
    "$DIAGNOSTIC_BASELINE_FILE" "$baseline" "$count" 2>&1)
identity_rc=$?
if [ "$identity_rc" -ne 0 ]; then
  echo "FAIL: portal diagnostic-identity ratchet rejected this compile:"
  printf '%s\n' "$identity_out"
  exit 1
fi
printf '%s\n' "$identity_out"

if [ "${1:-}" = "--update" ]; then
  if [ "$count" -eq "$baseline" ]; then
    echo "baseline unchanged -> $count"
    exit 0
  fi
  identity_update=$(printf '%s\n' "$out" \
    | node "$REPO_ROOT/scripts/portal-typecheck-diagnostics.mjs" update-pair \
      "$DIAGNOSTIC_BASELINE_FILE" "$BASELINE_FILE" "$baseline" "$count" 2>&1)
  identity_update_rc=$?
  if [ "$identity_update_rc" -ne 0 ]; then
    echo "FAIL: paired scalar/diagnostic baseline update failed:"
    printf '%s\n' "$identity_update"
    exit 1
  fi
  printf '%s\n' "$identity_update"
  exit 0
fi

if [ "$count" -lt "$baseline" ]; then
  echo "Ratchet can tighten: $baseline -> $count. Run with --update to lock it in."
fi
echo "PASS"
```

### Exact nested contract: scripts/mobile-dart-sdk.sh

SHA-256 `6b65c3209603cfeaa71c92116166083d5cdc418248b16993f5b6d2c9ff6b4182`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
#!/usr/bin/env bash
# Generate or verify the reviewable Flutter contract slice derived from the
# canonical backend OpenAPI document.
#
# Full dart-dio generation currently emits >2,000 files and rewrites 1,769
# tracked paths. Flutter needs only its phone workflow contracts, so this
# pipeline deliberately filters the canonical spec before invoking the pinned
# generator. The committed output is still 100% generator/build_runner-owned.
set -euo pipefail

cd "$(dirname "$0")/.."

MODE="${1:---check}"
SOURCE_SPEC="${OPENAPI_SPEC:-backend/openapi.json}"
TARGET_DIR="${MOBILE_DART_SDK_DIR:-packages/dart-sdk/mobile}"
GENERATOR_WRAPPER_VERSION="2.30.2"
GENERATOR_VERSION="7.20.0"
LOCK_FILE="$TARGET_DIR/pubspec.lock"

if [[ "$MODE" != "--check" && "$MODE" != "--write" ]]; then
  echo "usage: bash scripts/mobile-dart-sdk.sh [--check|--write]" >&2
  exit 2
fi
if [[ "$MODE" == "--write" && "$TARGET_DIR" != "packages/dart-sdk/mobile" ]]; then
  echo "FAIL: --write only permits the repository mobile SDK target" >&2
  exit 2
fi
if [[ ! -f "$SOURCE_SPEC" ]]; then
  echo "FAIL: canonical OpenAPI spec not found: $SOURCE_SPEC" >&2
  exit 1
fi
command -v node >/dev/null || {
  echo "FAIL: node is required to derive the mobile OpenAPI slice" >&2
  exit 1
}
command -v npx >/dev/null || {
  echo "FAIL: npx is required to run OpenAPI Generator" >&2
  exit 1
}
command -v dart >/dev/null || {
  echo "FAIL: dart is required to run build_runner" >&2
  exit 1
}
if [[ ! -s "$LOCK_FILE" ]]; then
  echo "FAIL: committed mobile SDK dependency lock is missing: $LOCK_FILE" >&2
  exit 1
fi
if [[ "$TARGET_DIR" == "packages/dart-sdk/mobile" ]] \
  && ! git ls-files --error-unmatch "$LOCK_FILE" >/dev/null 2>&1; then
  echo "FAIL: mobile SDK dependency lock is not tracked: $LOCK_FILE" >&2
  exit 1
fi

WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/brightpath-mobile-sdk.XXXXXX")"
trap 'rm -rf "$WORK_DIR"' EXIT
FILTERED_SPEC="$WORK_DIR/mobile-openapi.json"
GENERATED_DIR="$WORK_DIR/generated"

node scripts/mobile-dart-sdk/extract-mobile-openapi.mjs \
  "$SOURCE_SPEC" "$FILTERED_SPEC"

ACTUAL_GENERATOR_VERSION="$(
  npx --yes "@openapitools/openapi-generator-cli@${GENERATOR_WRAPPER_VERSION}" \
    version 2>/dev/null |
    awk '/^[0-9]+\.[0-9]+\.[0-9]+$/ { version=$0 } END { print version }'
)"
if [[ "$ACTUAL_GENERATOR_VERSION" != "$GENERATOR_VERSION" ]]; then
  echo "FAIL: expected OpenAPI Generator $GENERATOR_VERSION, got ${ACTUAL_GENERATOR_VERSION:-unknown}" >&2
  exit 1
fi

npx --yes "@openapitools/openapi-generator-cli@${GENERATOR_WRAPPER_VERSION}" \
  generate \
  -i "$FILTERED_SPEC" \
  -o "$GENERATED_DIR" \
  -c scripts/mobile-dart-sdk/generator-config.json \
  >/dev/null

cp "$LOCK_FILE" "$GENERATED_DIR/pubspec.lock"

if [[ "$(<"$GENERATED_DIR/.openapi-generator/VERSION")" != "$GENERATOR_VERSION" ]]; then
  echo "FAIL: generated metadata is not pinned to $GENERATOR_VERSION" >&2
  exit 1
fi

(
  cd "$GENERATED_DIR"
  if ! dart pub get --enforce-lockfile >"$WORK_DIR/pub-get.log" 2>&1; then
    cat "$WORK_DIR/pub-get.log" >&2
    exit 1
  fi
  if ! dart run build_runner build \
    --delete-conflicting-outputs >"$WORK_DIR/build-runner.log" 2>&1; then
    cat "$WORK_DIR/build-runner.log" >&2
    exit 1
  fi
  if ! dart format lib >"$WORK_DIR/format.log" 2>&1; then
    cat "$WORK_DIR/format.log" >&2
    exit 1
  fi
  if ! dart analyze >"$WORK_DIR/analyze.log" 2>&1; then
    cat "$WORK_DIR/analyze.log" >&2
    exit 1
  fi
)

if [[ ! -s "$GENERATED_DIR/lib/src/model/create_grade_dto.g.dart" ]]; then
  echo "FAIL: build_runner did not emit the grade DTO serializer" >&2
  exit 1
fi

DIFF_ARGS=(
  -ruN
  --exclude=.dart_tool
  --exclude=build
  --exclude=README.md
)

if [[ "$MODE" == "--write" ]]; then
  mkdir -p "$TARGET_DIR"
  rsync -a --delete \
    --exclude=.dart_tool \
    --exclude=build \
    --exclude=README.md \
    "$GENERATED_DIR/" "$TARGET_DIR/"
  echo "Generated mobile Dart SDK at $TARGET_DIR (OpenAPI Generator $GENERATOR_VERSION + build_runner)"
  exit 0
fi

if [[ ! -d "$TARGET_DIR" ]]; then
  echo "FAIL: generated mobile Dart SDK is missing: $TARGET_DIR" >&2
  echo "Run: bash scripts/mobile-dart-sdk.sh --write" >&2
  exit 1
fi

DIFF_FILE="$WORK_DIR/sdk.diff"
if ! diff "${DIFF_ARGS[@]}" "$TARGET_DIR" "$GENERATED_DIR" >"$DIFF_FILE"; then
  echo "FAIL: $TARGET_DIR is stale or was not generated from $SOURCE_SPEC" >&2
  echo "Run: bash scripts/mobile-dart-sdk.sh --write" >&2
  sed -n '1,200p' "$DIFF_FILE" >&2
  exit 1
fi

echo "PASS: mobile Dart SDK matches $SOURCE_SPEC (OpenAPI Generator $GENERATOR_VERSION + build_runner)"
```

### Exact nested contract: packages/dart-sdk/tool/regenerate_contract_apis.sh

SHA-256 `c480ea8336f8d2aeb4a9c41b3e8b3b4a0bed2793c4c21e76c000b0b6a26201b5`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
#!/usr/bin/env bash
# Regenerate or verify the complete legacy Dart SDK runtime library from the
# canonical backend OpenAPI document. The expected API/model filenames are the
# pinned generator's output, never a hand-maintained tag or DTO allowlist.
set -euo pipefail

cd "$(dirname "$0")/../../.."

mode="${1:---check}"
source_spec="backend/openapi.json"
target_root="packages/dart-sdk"
surface_guard="$target_root/tool/contract_surface.mjs"
surface_tests="$target_root/tool/contract_surface.test.mjs"
generator_wrapper_version="2.30.2"
generator_version="7.20.0"

if [[ "$mode" != "--check" && "$mode" != "--write" && "$mode" != "--selftest" ]]; then
  echo "usage: bash packages/dart-sdk/tool/regenerate_contract_apis.sh [--check|--write|--selftest]" >&2
  exit 2
fi

if [[ "$mode" == "--selftest" ]]; then
  exec node --test "$surface_tests"
fi

for command in dart node npx; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "FAIL: $command is required to verify the complete legacy Dart SDK" >&2
    exit 1
  fi
done
if [[ ! -s "$source_spec" ]]; then
  echo "FAIL: canonical OpenAPI document is missing: $source_spec" >&2
  exit 1
fi

work_dir="$(mktemp -d "${TMPDIR:-/tmp}/brightpath-contract-sdk.XXXXXX")"
trap 'rm -rf "$work_dir"' EXIT
generated_dir="$work_dir/generated"

actual_version="$(
  npx --yes "@openapitools/openapi-generator-cli@${generator_wrapper_version}" \
    version 2>/dev/null |
    awk '/^[0-9]+\.[0-9]+\.[0-9]+$/ { value=$0 } END { print value }'
)"
if [[ "$actual_version" != "$generator_version" ]]; then
  echo "FAIL: expected OpenAPI Generator $generator_version, got ${actual_version:-unknown}" >&2
  exit 1
fi

# Do not pass --global-property apis=... or models=.... Those selectors were
# the original fail-open bug: the freshness check compared two chosen APIs and
# no models while the canonical document already described dozens of API tags
# and hundreds of schemas.
if ! npx --yes "@openapitools/openapi-generator-cli@${generator_wrapper_version}" \
  generate \
  -i "$source_spec" \
  -g dart-dio \
  -o "$generated_dir" \
  --additional-properties=pubName=brightpath_api,pubVersion=1.0.0,serializationLibrary=built_value \
  >"$work_dir/generate.log" 2>&1; then
  cat "$work_dir/generate.log" >&2
  exit 1
fi
if [[ "$(<"$generated_dir/.openapi-generator/VERSION")" != "$generator_version" ]]; then
  echo "FAIL: generated metadata is not pinned to OpenAPI Generator $generator_version" >&2
  exit 1
fi

node "$surface_guard" normalize --generated "$generated_dir"

# Generator 7.20.0 can repeat an identical import for schemas represented as
# JsonObject. Make that deterministic across the whole generated library, then
# format the exact sources the freshness guard will compare.
generated_sources=()
while IFS= read -r -d '' generated_source; do
  awk '!(/^import / && seen[$0]++) { print }' "$generated_source" \
    >"$generated_source.deduplicated"
  mv "$generated_source.deduplicated" "$generated_source"
  generated_sources+=("$generated_source")
done < <(find "$generated_dir/lib" -type f -name '*.dart' ! -name '*.g.dart' -print0)
if [[ "${#generated_sources[@]}" -eq 0 ]]; then
  echo "FAIL: OpenAPI Generator emitted no Dart runtime sources" >&2
  exit 1
fi
dart format "${generated_sources[@]}" >"$work_dir/format.log" 2>&1

# A byte-fresh but uncompilable package is not a generated contract. Generate
# every built_value part in isolation and reject analyzer errors. Generator
# warnings remain non-fatal because they are upstream style diagnostics.
if ! (
  cd "$generated_dir"
  dart pub get >"$work_dir/pub-get.log" 2>&1
  dart run build_runner build >"$work_dir/build-runner.log" 2>&1
  dart analyze --no-fatal-warnings >"$work_dir/analyze.log" 2>&1
); then
  for log in pub-get.log build-runner.log analyze.log; do
    if [[ -s "$work_dir/$log" ]]; then
      echo "--- $log" >&2
      tail -200 "$work_dir/$log" >&2
    fi
  done
  exit 1
fi

guard_mode="check"
[[ "$mode" == "--write" ]] && guard_mode="write"
node "$surface_guard" "$guard_mode" \
  --spec "$source_spec" \
  --generated "$generated_dir" \
  --target "$target_root"

if [[ "$mode" == "--write" ]]; then
  echo "Generated the complete legacy Dart SDK runtime library from $source_spec (OpenAPI Generator $generator_version)"
fi
```

### Exact nested contract: scripts/test-edge-functions.sh

SHA-256 `f1219ba7aea83af15922324e533cf57b3dae583952ddeac6f1e19ce845be1bcd`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
#!/usr/bin/env bash
# Canonical least-privilege runner for repository Edge Function tests.
set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
functions_root="$repo_root/supabase/functions"
deno_bin=$(command -v deno || true)

if [[ -z "$deno_bin" ]]; then
  echo "FAIL: deno is required for Edge Function tests." >&2
  exit 127
fi

expected_version=$(tr -d '[:space:]' < "$repo_root/.deno-version")
actual_version=$(
  "$deno_bin" --version | awk 'NR == 1 && $1 == "deno" { print $2 }'
)
if [[ -z "$expected_version" || "$actual_version" != "$expected_version" ]]; then
  echo "FAIL: expected Deno $expected_version, found ${actual_version:-unknown}." >&2
  exit 2
fi

report_args=()
proof_mode=0
if [[ "${1:-}" == "--junit-exact" ]]; then
  if (($# != 3)); then
    echo "FAIL: --junit-exact requires one test name and one test file." >&2
    exit 2
  fi
  test_name=$2
  if [[ -z "$test_name" || ${#test_name} -gt 4096 || "$test_name" == *$'\n'* || "$test_name" == *$'\r'* ]]; then
    echo "FAIL: exact test name must be non-empty, single-line and bounded." >&2
    exit 2
  fi
  # Deno treats slash-delimited filters as regexes. Escape the name as literal
  # data, including the delimiter, so it cannot select an unreviewed sibling.
  exact_filter='/^'
  for ((i = 0; i < ${#test_name}; i++)); do
    character=${test_name:i:1}
    case "$character" in
      '.'|'^'|'$'|'*'|'+'|'?'|'('|')'|'['|']'|'{'|'}'|'|'|'\'|'/')
        exact_filter+="\\$character" ;;
      *) exact_filter+="$character" ;;
    esac
  done
  exact_filter+='$/'
  report_args=(--quiet --filter "$exact_filter" --reporter junit)
  proof_mode=1
  shift 2
fi

if (($# == 0)); then
  set -- "$functions_root"
fi

targets=()
for target in "$@"; do
  if [[ "$target" == -* ]]; then
    echo "FAIL: runner flags are fixed; target begins with '-': $target" >&2
    exit 2
  fi
  if [[ "$target" != /* ]]; then
    target="$repo_root/$target"
  fi
  if [[ ! -e "$target" ]]; then
    echo "FAIL: Edge Function test target does not exist: $target" >&2
    exit 2
  fi
  target=$(realpath "$target")
  if ((proof_mode)) && [[ ! -f "$target" ]]; then
    echo "FAIL: exact-test mode requires one regular test file." >&2
    exit 2
  fi
  case "$target" in
    "$functions_root"|"$functions_root"/*) ;;
    *)
      echo "FAIL: target escapes supabase/functions: $target" >&2
      exit 2
      ;;
  esac
  targets+=("$target")
done

runner_workspace=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-edge-deno.XXXXXX")
deno_cache="$runner_workspace/cache"
test_tmp="$runner_workspace/tmp"
mkdir -p "$deno_cache" "$test_tmp"
cleanup() {
  # `runner_workspace` is the exact directory returned by mktemp above; never accept
  # a caller path for this cleanup target.
  rm -r -- "$runner_workspace"
}
trap cleanup EXIT

allowed_reads=(
  "$repo_root/supabase/functions"
  "$repo_root/supabase/migrations"
  "$repo_root/backend/prisma"
  "$repo_root/backend/src/auth/app-roles.ts"
  "$repo_root/backend/src/common/provisioning-saga.helper.ts"
  "$repo_root/backend/src/finance/finance.module.ts"
  "$repo_root/backend/src/finance/payments-write.service.spec.ts"
  "$repo_root/backend/src/finance/stripe-settlement.controller.ts"
  "$repo_root/backend/src/finance/stripe-settlement.queries.ts"
  "$repo_root/backend/src/financial/financial-child-scope.helper.ts"
  "$repo_root/backend/src/queues/provisioning-attempt-reconciliation.helper.ts"
  "$repo_root/apps/portal/src/lib/auth/passkey.ts"
  "$test_tmp"
)
read_permission=$(IFS=,; printf '%s' "${allowed_reads[*]}")
# The granted names are pinned by scripts/test-edge-functions.test.mjs and
# listed in INV-VERIFY-057 (see also INV-SEC-039 to INV-SEC-044). ENVIRONMENT
# drives the cleanup-test-users guard (INV-SEC-037); MPESA_CONSUMER_KEY/SECRET
# and SENDGRID_API_KEY are read by test-mpesa-connection and
# test-email-connection (INV-SEC-038), whose handler tests set them per case to
# prove missing-credential handling; MPESA_ENVIRONMENT is never read and is
# granted only so a test can prove it is ignored; SUPABASE_PUBLISHABLE_KEY is
# the public key the shared caller verification rejects as a bearer token;
# AFRICASTALKING_API_KEY/USERNAME and INFOBIP_API_KEY/INFOBIP_BASE_URL are the
# test-sms-connection platform keys and WHATSAPP_ACCESS_TOKEN/
# WHATSAPP_PHONE_NUMBER_ID the test-whatsapp-connection ones (INV-SEC-044). The
# runner starts with an empty environment, so the tests only ever see values
# they set.
env_permission=$(
  printf '%s' \
    'SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,'\
'RESEND_API_KEY,STRIPE_WEBHOOK_SECRET,STRIPE_SECRET_KEY,CRON_SECRET,'\
'BACKEND_URL,ENCRYPTION_KEY,SENDGRID_API_KEY,WHATSAPP_ACCESS_TOKEN,'\
'WHATSAPP_PHONE_NUMBER_ID,SUPABASE_PUBLISHABLE_KEY,MPESA_CONSUMER_KEY,'\
'MPESA_CONSUMER_SECRET,MPESA_ENVIRONMENT,AFRICASTALKING_API_KEY,'\
'AFRICASTALKING_USERNAME,INFOBIP_API_KEY,INFOBIP_BASE_URL,TMPDIR,ENVIRONMENT'
)

cd "$repo_root"
# --node-modules-dir=none: npm: specifiers resolve through the frozen lock into
# Deno's runner-owned cache. With the root package.json and a pnpm node_modules,
# Deno would otherwise use manual (BYONM) resolution and cannot find them.
env -i \
  NO_COLOR=1 \
  PATH="$(dirname "$deno_bin"):/usr/bin:/bin" \
  DENO_DIR="$deno_cache" \
  TMPDIR="$test_tmp" \
  "$deno_bin" test \
  --frozen \
  --lock="$repo_root/deno.lock" \
  --no-check \
  --no-prompt \
  --node-modules-dir=none \
  --allow-read="$read_permission" \
  --allow-write="$test_tmp" \
  --allow-env="$env_permission" \
  ${report_args[@]+"${report_args[@]}"} \
  "${targets[@]}"
```

### Exact nested contract: backend/jest.repo-contract.config.js

SHA-256 `cecc800e0076039704e9979d48fd3fdf4f90571d12cc38d895b0f8d68d65a306`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
// Repository-level contract proofs (INV-VERIFY-010). These tests read files
// that live outside backend/ (supabase/, docs/, apps/ ...), so they cannot run
// under the canonical backend-only Docker mount. Gate [84] of
// scripts/ci-local-gates.sh runs them on the host, where a missing file throws.
// They are excluded from the canonical run (testRegex there is *.spec.ts) and
// from coverage (collectCoverageFrom excludes *.test.ts).
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.repo-contract\\.test\\.ts$',
  transform: {
    '^.+.(t|j)s$': [
      'ts-jest',
      {
        tsconfig: {
          removeComments: false,
          importHelpers: true,
          emitDecoratorMetadata: true,
        },
      },
    ],
  },
  collectCoverage: false,
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/../test/support/api-replay-env.setup.ts'],
};
```

### Exact nested contract: backend/stryker.masterpiece.conf.mjs

SHA-256 `6d79d3728150db1d580eea1421d4b1c880df2fa7050f168c9ea35fbe22559364`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
// Masterpiece scorecard row A5 (INV-VERIFY-070): backend mutation score over the
// allowlisted modules. The gate (scripts/check-mutation-score.mjs), not Stryker,
// decides pass/fail, so `break` is null. The file list is not written here: the
// gate computes it (allowlist ∩ diff against the merge base) and passes it in
// BP_MUTATE as a JSON array, so an empty or absent list is a configuration error
// rather than a silent "mutate everything".
import { writeFileSync } from 'node:fs';

const raw = process.env.BP_MUTATE;
if (!raw) {
  throw new Error('BP_MUTATE is required: run scripts/check-mutation-score.mjs');
}
const mutate = JSON.parse(raw);
if (!Array.isArray(mutate) || mutate.length === 0) {
  throw new Error('BP_MUTATE must be a non-empty JSON array of backend-relative files');
}
// The whole backend program (~8k source files) exhausts a 6 GB heap in the TypeScript
// checker, so type-check only the mutated files plus what they import. The file is
// generated here and removed by scripts/check-mutation-score.mjs after the run.
writeFileSync(
  'tsconfig.mutation.generated.json',
  JSON.stringify({
    extends: './tsconfig.json',
    compilerOptions: { incremental: false },
    include: mutate,
    exclude: [],
  }),
);
const specs = JSON.parse(process.env.BP_SPECS ?? '[]');
if (!Array.isArray(specs) || specs.length === 0) {
  throw new Error('BP_SPECS must be a non-empty JSON array: the whole backend suite is never run for a mutation score');
}
// Only the allowlisted specs run, in the dry run and for every mutant.
const escape = (f) => f.replaceAll('.', '\\.'); // paths hold only letters, digits, - . /
const testRegex = [`(${specs.map(escape).join('|')})$`];
const concurrency = Number(process.env.BP_MUTATION_CONCURRENCY ?? '2');

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  // pnpm does not hoist the sibling plugins next to core: name them so they resolve from backend/.
  plugins: ['@stryker-mutator/jest-runner', '@stryker-mutator/typescript-checker'],
  testRunner: 'jest',
  jest: { enableFindRelatedTests: false, config: { testRegex } },
  checkers: ['typescript'],
  tsconfigFile: 'tsconfig.mutation.generated.json',
  coverageAnalysis: 'perTest',
  mutate,
  reporters: ['json', 'clear-text'],
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  clearTextReporter: { allowEmojis: false, logTests: false, maxTestsToLog: 0 },
  thresholds: { high: 80, low: 60, break: null },
  incremental: false,
  concurrency,
  // A loaded host runs ~15 jobs at once: generous fixed and relative timeouts.
  timeoutMS: 60000,
  timeoutFactor: 3,
  dryRunTimeoutMinutes: 15,
  tempDirName: 'reports/stryker-tmp',
  cleanTempDir: true,
  ignorePatterns: ['dist', 'coverage', 'reports', 'generated', '*.txt'],
};
```

### Exact nested contract: scripts/check-migration-order-ci.sh

SHA-256 `19fbd9098f711a782cece4b5f4d9899f0adf2fe87eeac2c553764e84f385fbe3`.
Source, not run output or setup/cleanup authorization. Every child inherits
owning banner prerequisites/unknowns and UNOBSERVED/NOT_RUN/count UNMEASURED.

```text
#!/usr/bin/env bash
# INV-DATA-005 gate [69] helper, called by scripts/ci-local-gates.sh from the repository root.
# Hosted GitHub Actions checkouts are shallow and carry no base branch, so the gate cannot find the merge base
# there. Under GitHub Actions this helper fetches the complete history and origin/dev, then prints the base the gate
# must use: the exact PR base (GRAPH_PROOF_BASE_SHA, set on pull_request) or origin/dev (pushes). Outside GitHub
# Actions it prints nothing, so the gate uses its own default base. Exit 2 means the history could not be fetched.
set -uo pipefail

[ -n "${GITHUB_ACTIONS:-}" ] || exit 0

if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
  if ! git fetch --no-tags --unshallow origin '+refs/heads/dev:refs/remotes/origin/dev' >&2; then
    echo "check-migration-order-ci: cannot fetch the complete history; refusing to pass" >&2
    exit 2
  fi
fi

printf '%s\n' "${GRAPH_PROOF_BASE_SHA:-origin/dev}"
```

### Deeper runtime handoff

[28] owns locked backend-only Docker install/Prisma/coverage
(`npm run test:cov -- --maxWorkers=2`), masks application env and binds
dependencies/source/mutation. [28b] real receipt binds clean
HEAD/tree/script/log, not just stub tests. [60] local
stop/restart/introspection/planted drift is not unit replay fixture evidence.
[71] backup runner owns unique pinned DB container/no published port/volume and
TAP floor1, not replaceable by mocks. [94] intersects allowlist with merge-base
diff then Prisma/Stryker BP_MUTATE/BP_SPECS; empty changed allowlist is scoped
no-op, not measured mutation score. origin/dev equals H at observation; future
candidate needs real base. [95] wall-clock verdict still requires run; source
date/selftest not current expiry proof. Every component here UNOBSERVED.

## Reconcile every changed path, 90e4486ce5..H

Dependency invalidation/command selection, not whole-diff correctness review.
Unchanged checker file does not preserve evidence when
source/schema/fixtures/locks/instructions/evidence inputs change. All188 paths
disposed below. Secret filenames metadata only; no env/example contents
inspected, SQL applied or generated projections changed.

| Git status | Changed path                                                                                      | Dependency disposition                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| M          | `.github/workflows/workflow-guard-tests.yml`                                                      | [22]/[30]/[65] static workflow wiring; hosted run unknown                                                                       |
| M          | `apps/portal/package.json`                                                                        | [9]/[15b]/[21]/[32]/[34]/[36]/[59]; portal dependency/test input                                                                |
| M          | `apps/portal/src/tests/pages/alumni/consent/FR-012.field-visibility.test.tsx`                     | [9]/[15b]/[21]/[32]/[34]/[36]/[59]; portal dependency/test input                                                                |
| M          | `backend/.env.example`                                                                            | [75]/[76]/runtime config; CONTENT NOT READ, no verdict                                                                          |
| M          | `backend/.vacuous-test-baseline`                                                                  | [34b]/[57]; ratchet input, adjustment legitimacy not asserted                                                                   |
| M          | `backend/package-lock.json`                                                                       | [6]/[7c]/[15a]/[26]/[28]/[77]/[78]/[79]/[94]; dependency receipt invalidation                                                   |
| M          | `backend/package.json`                                                                            | [6]/[7c]/[15a]/[26]/[28]/[77]/[78]/[79]/[94]; dependency receipt invalidation                                                   |
| M          | `backend/prisma/schema.prisma`                                                                    | [6]/[17]/[26]/[28]/[43]/[47]/[60]/[72]/[93]; Prisma/DDL/wire input                                                              |
| A          | `backend/src/academic-publication/fr-014.row-proof-20261204.spec.ts`                              | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/admissions/admissions-offer.controller.response-shape.spec.ts`                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/app-env-validation.spec.ts`                                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/app-env-validation.ts`                                                               | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/attendance/dto/bulk-mark-attendance.dto.spec.ts`                                     | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/attendance/dto/create-attendance-record.dto.spec.ts`                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts`                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/bp-identity-recovery-001-factor-kept.spec.ts`                        | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/bp-identity-recovery-001-fr-003.spec.ts`                             | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/ceremony-effect.row-proof-w15-feature-05.spec.ts`                    | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/ceremony-hash.helper.ts`                                             | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/fr-003-recovery-ceremony.spec.ts`                                    | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/fr-003-setup-link-issuance.spec.ts`                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/fr-013-ceremony-values-row.spec.ts`                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/inv-conc-fr-015.spec.ts`                                             | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/recovery.service.ts`                                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth-ceremonies/us-05-3-recovery-sequence.spec.ts`                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/applied-schema-fallback.spec.ts`                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/auth-current-coverage-closure.spec.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/auth/auth-dev-config.helper.ts`                                                      | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/auth/auth-dev-registration.spec.ts`                                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/auth.integration.spec.ts`                                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/auth.module.ts`                                                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/bff-config.helper.spec.ts`                                                      | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/bff-request-intake.http.spec.ts`                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/bff-session-authenticator.spec.ts`                                              | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/bff-web-session.http.spec.ts`                                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/fr-014-provider-assurance-snapshot.spec.ts`                                     | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/fr-016-cutoff-clock-tolerance.spec.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/auth/jwks-enforce-default.f4.spec.ts`                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/jwks-validation-flag.helper.spec.ts`                                            | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/jwks-validation-flag.helper.ts`                                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/mfa-policy.guard.spec.ts`                                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/mfa-policy.guard.ts`                                                            | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/mfa-session-proof.helper.ts`                                                    | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/passkey-authentication.helper.spec.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/passkey-authentication.helper.ts`                                               | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/public-surface-part4b.G25.spec.ts`                                              | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/request-authorization-snapshot.helper.ts`                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/request-snapshot-prisma.spec-helper.ts`                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/auth/sec-f5-enrolled-factor-mfa.spec.ts`                                             | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/security-principal-threat-us-rows.spec.ts`                                      | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/supabase-token-verification.helper.spec.ts`                                     | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/supabase.strategy.spec.ts`                                                      | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/auth/web-ceremonies/ceremony-budget.store.ts`                                        | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/abuse-budget/abuse-budget-policy.helper.ts`                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/egress-guard.refusal-classes.spec.ts`                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/exact-identifier.attack.spec.ts`                                              | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/exact-identifier.helper.ts`                                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/graph-auth-ceremonies-acceptance.spec.ts`                                     | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/guards/app-throttler.guard.spec.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/guards/subscription-tenant-resolver.spec.ts`                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/guards/subscription.guard.spec.ts`                                            | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/provider-egress-deadline.helper.spec.ts`                                      | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/provider-egress-deadline.helper.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/provider-egress-deadline.review.md`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/security-content/raw-sql-allowlist.ts`                                        | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/session-custody/budget-identifier.helper.ts`                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/session-custody/login-budget-guard.helper.ts`                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/session-custody/login-budget-recovery.guard.spec.ts`                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/session-custody/login-budget.helper.ts`                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/common/ssrf-guard.ts`                                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/common/testing/fixed-clock.spec-helper.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/communication/email/system-email/resolvers/onboarding-verification-code.template.ts` | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/communication/email/system-email/resolvers/signup-verification-code.template.ts`     | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/communication/email/system-email/system-email-budget.helper.ts`                      | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/communication/sms/FR-017.sms-provider-decision-gate.spec.ts`                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/export/cohort-export-proof-52-fr-001-fr-003.spec.ts`                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/finance/FR-014.provider-evidence-loss-gate.spec.ts`                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/finance/FR-016.payment-provider-decision-gate.spec.ts`                               | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/finance/principal-snapshot.spec-helper.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/finance/provider-egress.helper.ts`                                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/guardians/guardian-import.helper.ts`                                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/guardians/guardian-import.service.spec.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/import/import-dedup.service.ts`                                                      | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/integrations/integrations-country-config.controller.spec.ts`                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/integrations/integrations-messaging-test.service.spec.ts`                            | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/integrations/integrations-messaging-test.service.ts`                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/integrations/integrations-smtp-port.helper.ts`                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/learner-membership/proof/US-22-rows.proof.spec.ts`                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-batch-operations.controller.spec.ts`                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-batch-operations.controller.ts`                                            | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/misc/misc-batch-operations.school-scope.INV-AUTHZ-054.spec.ts`                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-batch-operations.service.spec.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-batch-operations.service.ts`                                               | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-email-whitelist-write.helper.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-enrollment.service.spec.ts`                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-household-students-boundary.spec.ts`                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-staff-assignment-write.helper.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/misc/misc-staff-import-cross-school.spec-helper.ts`                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/misc/misc-staff-import-cross-school.spec.ts`                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-staff-import-read.service.spec.ts`                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-staff-import-read.service.ts`                                              | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/misc/misc-staff-import-scope.helper.ts`                                              | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-staff-import-write.service.spec.ts`                                        | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-staff-import-write.service.ts`                                             | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-staff-import.controller.spec.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/misc/misc-staff-import.controller.ts`                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/notifications/report-card-email-authz.helper.ts`                                     | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/onboarding/onboarding-invitation-setup-link.helper.spec.ts`                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/onboarding/onboarding-invitation-setup-link.helper.ts`                               | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/organization/organization-tenant-root.guard.spec.ts`                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/privacy-rights/rights-subject-key.helper.ts`                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/queues/processors/import.processor.egress.spec.ts`                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/queues/processors/import.processor.spec.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/queues/processors/import.processor.ts`                                               | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/queues/provider-webhook-delivery.helper.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/search/indexers/student.indexer.ts`                                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/search/search-index-bootstrap.helper.ts`                                             | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/search/search-school-scope.INV-AUTHZ-054.spec.ts`                                    | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/search/search-school-scope.helper.ts`                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/search/search.controller.spec.ts`                                                    | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/search/search.controller.ts`                                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/search/search.service.spec.ts`                                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/search/search.service.ts`                                                            | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/security/mfa-backup-code-consume.helper.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/security/mfa-backup-code-digest.helper.ts`                                           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/security/mfa-backup-code-hardening.spec.ts`                                          | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/security/mfa-backup-generation.helper.ts`                                            | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/security/mfa-verify-budget.helper.ts`                                                | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| A          | `backend/src/security/sec-018-totp-attempt-budget.spec.ts`                                        | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/security/security-mfa-backup-codes.service.spec.ts`                                  | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/security/security-mfa-backup-codes.service.ts`                                       | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/security/security-mfa-mutation-path.spec.ts`                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/security/security-mfa.service.ts`                                                    | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/security/security.module.ts`                                                         | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/security/security.service.spec.ts`                                                   | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/settings/SEC-F4-F6-F15.tenant-wide-settings.spec.ts`                                 | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/staff/employment-relationships-boundary.controller.response-shape.spec.ts`           | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/sync/sync-upsert.service.spec.ts`                                                    | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `backend/src/users/users-create-identity.helper.ts`                                               | [6]/[15a]/[28] compile/lint/canonical; applicable [41]/[43]/[54]/[89]/[90]/[91] static input; focused behavior still unexecuted |
| M          | `deploy/selfhost/.env.example`                                                                    | [75]/[76]/runtime config; CONTENT NOT READ, no verdict                                                                          |
| M          | `deploy/selfhost/docker-compose.yml`                                                              | [71]/[75]/[76]/[81] selfhost/config/supply chain; no deployment                                                                 |
| M          | `deploy/selfhost/functions-warm-cache.sh`                                                         | [71]/[75]/[76]/[81] selfhost/config/supply chain; no deployment                                                                 |
| M          | `deploy/selfhost/seed.sh`                                                                         | [71]/[75]/[76]/[81] selfhost/config/supply chain; no deployment                                                                 |
| M          | `deploy/selfhost/tests/regression.sh`                                                             | [71]/[75]/[76]/[81] selfhost/config/supply chain; no deployment                                                                 |
| M          | `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`                                             | [41]/[66] clauses/lifecycle input; no requirement closure                                                                       |
| M          | `docs/architecture/specs/SECURITY_SPEC.md`                                                        | [41]/[66] clauses/lifecycle input; no requirement closure                                                                       |
| A          | `docs/evidence/security-07-egress-inventory-20261203.md`                                          | [41]/[64]/[68] evidence/document/corpus input; prose not current run proof                                                      |
| A          | `docs/evidence/timebomb-test-sweep-20261203.md`                                                   | [41]/[64]/[68] evidence/document/corpus input; prose not current run proof                                                      |
| A          | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_AC_REGISTER.json`                           | [41]/[66]/[67]/[72] profile/declaration/atomic-register tools; no canonical row update by this task                             |
| A          | `docs/product/release-profiles/k14-tools/atomic_register.py`                                      | [41]/[66]/[67]/[72] profile/declaration/atomic-register tools; no canonical row update by this task                             |
| A          | `docs/product/release-profiles/k14-tools/test_atomic_register.py`                                 | [41]/[66]/[67]/[72] profile/declaration/atomic-register tools; no canonical row update by this task                             |
| M          | `package.json`                                                                                    | [7]/[7c]/[21]/[77]/[78]/[79] lock/override closures and consumer dependencies                                                   |
| M          | `pnpm-lock.yaml`                                                                                  | [7]/[7c]/[21]/[77]/[78]/[79] lock/override closures and consumer dependencies                                                   |
| M          | `pnpm-workspace.yaml`                                                                             | [7]/[7c]/[21]/[77]/[78]/[79] lock/override closures and consumer dependencies                                                   |
| M          | `scripts/check-container-iac-scan.mjs`                                                            | [81]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/check-masterpiece-lifecycle.mjs`                                                         | [41]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/check-mutation-score.mjs`                                                                | [94/canonical mutation]; changed gate/fixture/input, rerun all owning children                                                  |
| M          | `scripts/check-security-txt-expiry.mjs`                                                           | [95]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/check-skip-ratchet.mjs`                                                                  | [92]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/check-supply-chain-exceptions.mjs`                                                       | [77]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/check-tenancy-invariants.mjs`                                                            | [91]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/check-wire-contract-roundtrip.mjs`                                                       | [93]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/ci-local-gates.sh`                                                                       | [all/28b]; changed gate/fixture/input, rerun all owning children                                                                |
| M          | `scripts/code-quality-subgates.py`                                                                | [2,5/workflow]; changed gate/fixture/input, rerun all owning children                                                           |
| A          | `scripts/egress-census.test.mjs`                                                                  | [Node egress/canonical28]; changed gate/fixture/input, rerun all owning children                                                |
| A          | `scripts/lib/wire-contract-selftest.mjs`                                                          | [93]; changed gate/fixture/input, rerun all owning children                                                                     |
| A          | `scripts/portal-typecheck-ratchet-selftest.mjs`                                                   | [9]; changed gate/fixture/input, rerun all owning children                                                                      |
| M          | `scripts/portal-typecheck-ratchet.sh`                                                             | [9]; changed gate/fixture/input, rerun all owning children                                                                      |
| M          | `scripts/r122-verification-wiring.test.mjs`                                                       | [28/17]; changed gate/fixture/input, rerun all owning children                                                                  |
| M          | `scripts/release-artifact-http-census.test.mjs`                                                   | [6]; changed gate/fixture/input, rerun all owning children                                                                      |
| M          | `scripts/run-migration-regression-gate.sh`                                                        | [17/28]; changed gate/fixture/input, rerun all owning children                                                                  |
| A          | `scripts/sbom-selftest.mjs`                                                                       | [79]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/sbom.mjs`                                                                                | [79]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/scan-edge-unchecked-writes.mjs`                                                          | [45]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/secret-canary-scan.mjs`                                                                  | [76]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/tenancy-blindspot-triage.md`                                                             | [91]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/tenancy-invariants-baseline.json`                                                        | [91]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/test-flutter-workflow-guards.sh`                                                         | [22/workflow]; changed gate/fixture/input, rerun all owning children                                                            |
| M          | `scripts/test-schema-validation-guards.py`                                                        | [30]; changed gate/fixture/input, rerun all owning children                                                                     |
| M          | `scripts/validate-mpesa-allowlist.sh`                                                             | [12]; changed gate/fixture/input, rerun all owning children                                                                     |
| A          | `supabase/functions/send-whatsapp/graph-url.ts`                                                   | [12]/[45]/[87]/[90] Edge behavior/scan population                                                                               |
| A          | `supabase/functions/send-whatsapp/graph-url_test.ts`                                              | [12]/[45]/[87]/[90] Edge behavior/scan population                                                                               |
| M          | `supabase/functions/send-whatsapp/index.ts`                                                       | [12]/[45]/[87]/[90] Edge behavior/scan population                                                                               |
| M          | `supabase/functions/send-whatsapp/index_test.ts`                                                  | [12]/[45]/[87]/[90] Edge behavior/scan population                                                                               |
| A          | `supabase/migrations/20261203200000_retire_legacy_mfa_backup_codes.sql`                           | [16]/[17]/[31]/[43]/[47]/[52]/[60]/[62]/[69]/[73]/[88] DDL invalidation                                                         |
| A          | `supabase/migrations/20261204090000_batch_operations_organization_scope.sql`                      | [16]/[17]/[31]/[43]/[47]/[52]/[60]/[62]/[69]/[73]/[88] DDL invalidation                                                         |
| A          | `supabase/migrations/tests/retire_legacy_mfa_backup_codes.test.mjs`                               | [17]/[28] migration suite and wiring, assertions unexecuted                                                                     |
| A          | `supabase/migrations/tests/w013_batch_operations_organization_scope.test.mjs`                     | [17]/[28] migration suite and wiring, assertions unexecuted                                                                     |

### Command-list deltas

Runner diff below adds selftest-first obligations
[5]/[9]/[12]/[22]/[30]/[41]/[45]/[76]/[77]/[79]/[81]/[92]/[93]/[94]/[95], plus
Contact in [95] banner; wiring not execution proof. Companion runner/R122
changes file pins187 to189 and includes two new suites. HTTP census expectation
changes when AuthDevController is removed from release-restricted build. No
result manufactured.

## Exact read-only proof outputs

Command exits below are inventory exits, never gate exits. Existing commit-graph
warning retained; Git returns0. Source blocks above are not output.

### Proof P1

Command:

```text
git status --porcelain=v1 --untracked-files=all; git branch --show-current; git rev-parse HEAD; git rev-parse HEAD^{tree}; git rev-parse origin/dev; git rev-parse 90e4486ce5^{commit}; git merge-base --is-ancestor 90e4486ce5 HEAD; printf "ancestor_exit=%s\n" "$?"; date -u "+observed_at=%Y-%m-%dT%H:%M:%SZ"
```

Exact combined output:

```text
warning: unable to find all commit-graph files
feature/p49-gate-execution-census-20261206
5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1
warning: unable to find all commit-graph files
dc5025b54646268a2435e71a0d23ce67c61ec12d
5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1
warning: unable to find all commit-graph files
90e4486ce5910a626469a340c0a0df69f73ee9b4
warning: unable to find all commit-graph files
ancestor_exit=0
observed_at=2026-12-07T06:19:28Z
```

Command exit code: 0.

### Proof P2

Command:

```text
python3 -c 'import subprocess,re,json,hashlib; s=subprocess.check_output(["git","show","HEAD:scripts/ci-local-gates.sh"],text=True); b=[(i,m[1],m[2]) for i,l in enumerate(s.splitlines(),1) if (m:=re.search(r'"'"'^(?:hr; )?echo "\s*\[([^]\"]+)\] ([^\"]*)"'"'"',l))]; print("source_commit="+subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()); print("runner_sha256="+hashlib.sha256(s.encode()).hexdigest()); print("banner_count="+str(len(b))); [print(str(i)+"|["+label+"] "+title) for i,label,title in b]; print("duplicate_labels="+json.dumps(sorted({x[1] for x in b if sum(y[1]==x[1] for y in b)>1}))); print("census_exit=0")'
```

Exact combined output:

```text
warning: unable to find all commit-graph files
source_commit=5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1
runner_sha256=97b0e86061f8145bc038ba228d687ed2993c06a9b7823ac33dccac1d5cc3435b
banner_count=105
36|[graph proof] One source-bound graph unittest case
225|[1] Backend services <=200 lines
232|[2] Nest @Controller route owners <=150 lines (semantic, not filename-based)
241|[3] Portal files <=300 lines
256|[4] Flutter lib <=200 lines
267|[5] No unbounded findMany (honors prisma-scan-allow-unbounded marker)
316|[5a] Capped reads may not masquerade as complete results.
324|[6] Backend compiles and emits a complete deployable module graph.
402|[7] Security overrides agree between package.json (pnpm 9, what CI uses)
435|[7b] React Router RSC advisory applicability guard
439|[7c] Compatibility-sensitive transitive overrides stay exact and importable.
446|[8] Custom semgrep invariants (.claude/semgrep/) — ratchet.
463|[9] Portal compilation and production module-linkage gates.
486|[10] No mutation-test stubs left in source. The audit protocol requires
539|[11] Assertion-free spec ratchet. 2,461 blocks of the form
547|[12] Edge-function (Deno) test suite. NOTHING ran these — not CI, not
670|[13] Git hooks are EXECUTABLE. Git silently ignores a hook without the
720|[14] No .gitignore rule can hide files inside SOURCE trees. A bare
723|[14a] CI rule audit (works in a fresh checkout):
838|[14b] LOCAL ONLY working-tree audit (useful before pushing):
862|[15a] Backend lint (the exact lint:ci command used by deploy CI)
895|[15b] Portal lint (the exact zero-warning command used by web CI)
906|[16] No credentials or unguarded auth seeding in supabase/migrations.
930|[17] All migration semantic regression suites.
959|[18] PreToolUse safety-rail regression suites (dangerous-bash, god-files, invariants).
994|[19] Offline service-worker E2E policy regression suite.
1018|[19b] Supabase target guard: local tooling and E2E refuse a hosted or production project by default (INV-SEC-053).
1024|[20] Loop-graph orchestrator regression suite.
1047|[21] Web surfaces build from this tree and their real suites pass.
1225|[22] Flutter workflow trigger and failure-propagation guards.
1235|[23] Shared TypeScript package typechecks and is consumed by the portal.
1262|[24] Lighthouse performance workflow is fail-closed.
1269|[25] OpenAPI freshness guard behavior.
1275|[26] OpenAPI document exactly matches a deterministic fresh export.
1286|[27] Generated Dart SDKs and the TypeScript operation projection match their declared canonical OpenAPI surfaces.
1373|[28] Canonical backend verification receipt is fail-closed and current.
1430|[28b] ci-local-gates PASS receipt is fail-closed and bound to HEAD, tree and gate script.
1436|[29] Portal CSP is singular, profile-driven, and not broadly widened (INV-SEC-002).
1443|[30] Verification workflows are wired and fail closed.
1471|[31] Vendored applied DDL matches supabase/migrations.
1497|[32] Portal full Chromium E2E executes against a fresh production build.
1601|[33] Portal tests may not vi.mock the module under test.
1639|[34] Portal vacuous-test ratchet. Gate [11] covers backend spec files
1669|[34b] Backend vacuous-test ratchet (the residue gate [11] cannot see).
1686|[36] Portal tests must reference the product they claim to test.
1698|[37] A role RANK is never the authorization for a record.
1711|[38] A money Semgrep rule must match money as this repo spells it.
1722|[39] Portal money is never formatted without saying WHICH money.
1733|[40] The Flutter app analyzes clean and its whole suite passes.
1784|[58] Flutter transport trust fails closed in every build.
1795|[41] Spec-driven development: every rule is a clause, every gate
1832|[42] DTO validation bounds fit the columns they ultimately write.
1840|[43] Shipped code may depend only on the applied database schema.
1848|[44] An invokable subject needs a behavioural regression proof.
1859|[45] Supabase edge writes must inspect the resolved error result.
1868|[45a] Browser Supabase Auth and Functions failures must be observed.
1881|[46] Whole Nest request objects use runtime-validatable DTO classes.
1887|[47] Prisma native date/money types match the applied DDL.
1893|[48] Clean-sweep state is derived from frozen, exclusive evidence.
1959|[49] New web styling uses MUI sx/styled; Tailwind debt only shrinks.
1966|[50] Async Flutter tests wait for causes, not scheduler-turn counts.
1972|[51] Exhaustive pagers have a throwing materialisation ceiling.
1979|[52] Supabase-js and nested Prisma reads use only applied schema.
1985|[53] Published query filters survive the global validation pipe.
1991|[54] Every client-input binding is runtime validated.
2001|[55] Database schema and privilege changes execute only as migrations.
2009|[56] Structured success responses publish concrete OpenAPI schemas.
2019|[57] Ratchet maintenance can only tighten reviewed debt.
2033|[59] Portal promises are awaited, handled, or voided.
2040|[62] Every public table created by a migration enables RLS and a policy.
2049|[63] The published API stays backward compatible with the released snapshot.
2058|[64] No merge-conflict markers in tracked or working-tree text files.
2066|[35] Every tree-walking gate asserts it scanned something.
2076|[60] Migrations rebuild the schema from empty and match Prisma (INV-DATA-001).
2098|[65] Runner placement and local-runner routing hold for every workflow.
2114|[66] Ledger-integrity derivation for the masterpiece convergence rule.
2135|[69] Migration versions are unique, names are YYYYMMDDHHMMSS_snake.sql, and new migrations sort after the merge base (INV-DATA-005).
2143|[67] Every path a product declaration names resolves at HEAD (INV-VERIFY-083).
2153|[68] Third-party source text never enters the repository's documents.
2166|[70] Roles E2E static verification (check, typecheck, lint) runs and fails the build (INV-VERIFY-085).
2189|[71] Self-host deploy tests run, and the set they run is non-empty (INV-VERIFY-086).
2250|[72] Feature 14 persistence contract: exact schema, scope classes, namespaces, JSON boundary.
2262|[73] New migrations pass feature-14 review; history tables are append-only.
2278|[74] A local green artifact is never labelled release-ready.
2284|[82] Country evidence stays falsifiable until the evidence runner accepts it (INV-VERIFY-093).
2296|[83] Cross-repo backend contract proofs run where their evidence lives (INV-VERIFY-010).
2423|[84] Backend jest suites that read repository files run on the host (INV-VERIFY-010, INV-VERIFY-097).
2466|[75] No secret-shaped variable carries a public build prefix (INV-SEC-065).
2477|[76] Client builds with server-secret canaries leak no canary (INV-SEC-066).
2503|[77] Supply-chain exceptions expire to failure; the workspace audit gates at HIGH (INV-SEC-067).
2534|[78] Security overrides agree between the root and backend manifests (INV-STRUCT-005).
2544|[79] Every deployable surface yields a CycloneDX 1.5 SBOM bound to its lockfile (INV-SEC-068).
2569|[80] Build provenance binds exact artifact digests to protected-branch source (INV-SEC-069).
2578|[81] Container and IaC scans prove a non-empty tracked population and fail closed (INV-SEC-071).
2627|[85] Invariant scans: one tenant day per read-modify-write; absent evidence fails closed.
2641|[87] Every assignable role is reachable, and a direct Edge gate admits its aliases.
2659|[88] A write GRANT to authenticated is never gated only by a tenant predicate.
2676|[86] A gate is proven able to fail before it is trusted.
2687|[89] Every guard has a test that proves it still ADMITS the legitimate path (INV-SEC-003).
2700|[90] No test double computes what its own suite asserts (INV-VERIFY-023).
2713|[91] A tenant-scoped Prisma call carries tenant evidence; a role row carries its organization; a client scope argument is transmitted or removed (INV-TENANCY-001/002/003).
2739|[92] Skipped tests may not rise and every skip carries a ledger identifier (INV-VERIFY-075, row A13).
2757|[93] The wire contract round-trips the declared serialized type (INV-VERIFY-078).
2786|[94] Backend mutation score, diff-scoped over an allowlisted module set (scorecard A5, INV-VERIFY-070).
2800|[95] security.txt stays valid: a Contact, exactly one Expires field, at least 60 days ahead (INV-SEC-091).
duplicate_labels=[]
census_exit=0
```

Command exit code: 0.

### Proof P3

Command:

```text
git diff --no-ext-diff --name-status 90e4486ce5..HEAD
```

Exact combined output:

```text
warning: unable to find all commit-graph files
M	.github/workflows/workflow-guard-tests.yml
M	apps/portal/package.json
M	apps/portal/src/tests/pages/alumni/consent/FR-012.field-visibility.test.tsx
M	backend/.env.example
M	backend/.vacuous-test-baseline
M	backend/package-lock.json
M	backend/package.json
M	backend/prisma/schema.prisma
A	backend/src/academic-publication/fr-014.row-proof-20261204.spec.ts
M	backend/src/admissions/admissions-offer.controller.response-shape.spec.ts
M	backend/src/app-env-validation.spec.ts
M	backend/src/app-env-validation.ts
M	backend/src/attendance/dto/bulk-mark-attendance.dto.spec.ts
M	backend/src/attendance/dto/create-attendance-record.dto.spec.ts
M	backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts
M	backend/src/auth-ceremonies/bp-identity-recovery-001-factor-kept.spec.ts
M	backend/src/auth-ceremonies/bp-identity-recovery-001-fr-003.spec.ts
M	backend/src/auth-ceremonies/ceremony-effect.row-proof-w15-feature-05.spec.ts
M	backend/src/auth-ceremonies/ceremony-hash.helper.ts
M	backend/src/auth-ceremonies/fr-003-recovery-ceremony.spec.ts
M	backend/src/auth-ceremonies/fr-003-setup-link-issuance.spec.ts
M	backend/src/auth-ceremonies/fr-013-ceremony-values-row.spec.ts
M	backend/src/auth-ceremonies/inv-conc-fr-015.spec.ts
M	backend/src/auth-ceremonies/recovery.service.ts
M	backend/src/auth-ceremonies/us-05-3-recovery-sequence.spec.ts
M	backend/src/auth/applied-schema-fallback.spec.ts
M	backend/src/auth/auth-current-coverage-closure.spec.ts
A	backend/src/auth/auth-dev-config.helper.ts
A	backend/src/auth/auth-dev-registration.spec.ts
M	backend/src/auth/auth.integration.spec.ts
M	backend/src/auth/auth.module.ts
M	backend/src/auth/bff-config.helper.spec.ts
M	backend/src/auth/bff-request-intake.http.spec.ts
M	backend/src/auth/bff-session-authenticator.spec.ts
M	backend/src/auth/bff-web-session.http.spec.ts
M	backend/src/auth/fr-014-provider-assurance-snapshot.spec.ts
M	backend/src/auth/fr-016-cutoff-clock-tolerance.spec.ts
A	backend/src/auth/jwks-enforce-default.f4.spec.ts
M	backend/src/auth/jwks-validation-flag.helper.spec.ts
M	backend/src/auth/jwks-validation-flag.helper.ts
M	backend/src/auth/mfa-policy.guard.spec.ts
M	backend/src/auth/mfa-policy.guard.ts
M	backend/src/auth/mfa-session-proof.helper.ts
M	backend/src/auth/passkey-authentication.helper.spec.ts
M	backend/src/auth/passkey-authentication.helper.ts
M	backend/src/auth/public-surface-part4b.G25.spec.ts
M	backend/src/auth/request-authorization-snapshot.helper.ts
M	backend/src/auth/request-snapshot-prisma.spec-helper.ts
A	backend/src/auth/sec-f5-enrolled-factor-mfa.spec.ts
M	backend/src/auth/security-principal-threat-us-rows.spec.ts
M	backend/src/auth/supabase-token-verification.helper.spec.ts
M	backend/src/auth/supabase.strategy.spec.ts
M	backend/src/auth/web-ceremonies/ceremony-budget.store.ts
M	backend/src/common/abuse-budget/abuse-budget-policy.helper.ts
A	backend/src/common/egress-guard.refusal-classes.spec.ts
A	backend/src/common/exact-identifier.attack.spec.ts
A	backend/src/common/exact-identifier.helper.ts
M	backend/src/common/graph-auth-ceremonies-acceptance.spec.ts
M	backend/src/common/guards/app-throttler.guard.spec.ts
M	backend/src/common/guards/subscription-tenant-resolver.spec.ts
M	backend/src/common/guards/subscription.guard.spec.ts
A	backend/src/common/provider-egress-deadline.helper.spec.ts
A	backend/src/common/provider-egress-deadline.helper.ts
A	backend/src/common/provider-egress-deadline.review.md
M	backend/src/common/security-content/raw-sql-allowlist.ts
A	backend/src/common/session-custody/budget-identifier.helper.ts
M	backend/src/common/session-custody/login-budget-guard.helper.ts
A	backend/src/common/session-custody/login-budget-recovery.guard.spec.ts
M	backend/src/common/session-custody/login-budget.helper.ts
M	backend/src/common/ssrf-guard.ts
A	backend/src/common/testing/fixed-clock.spec-helper.ts
M	backend/src/communication/email/system-email/resolvers/onboarding-verification-code.template.ts
M	backend/src/communication/email/system-email/resolvers/signup-verification-code.template.ts
M	backend/src/communication/email/system-email/system-email-budget.helper.ts
M	backend/src/communication/sms/FR-017.sms-provider-decision-gate.spec.ts
M	backend/src/export/cohort-export-proof-52-fr-001-fr-003.spec.ts
M	backend/src/finance/FR-014.provider-evidence-loss-gate.spec.ts
M	backend/src/finance/FR-016.payment-provider-decision-gate.spec.ts
M	backend/src/finance/principal-snapshot.spec-helper.ts
M	backend/src/finance/provider-egress.helper.ts
M	backend/src/guardians/guardian-import.helper.ts
M	backend/src/guardians/guardian-import.service.spec.ts
M	backend/src/import/import-dedup.service.ts
M	backend/src/integrations/integrations-country-config.controller.spec.ts
M	backend/src/integrations/integrations-messaging-test.service.spec.ts
M	backend/src/integrations/integrations-messaging-test.service.ts
A	backend/src/integrations/integrations-smtp-port.helper.ts
M	backend/src/learner-membership/proof/US-22-rows.proof.spec.ts
M	backend/src/misc/misc-batch-operations.controller.spec.ts
M	backend/src/misc/misc-batch-operations.controller.ts
A	backend/src/misc/misc-batch-operations.school-scope.INV-AUTHZ-054.spec.ts
M	backend/src/misc/misc-batch-operations.service.spec.ts
M	backend/src/misc/misc-batch-operations.service.ts
M	backend/src/misc/misc-email-whitelist-write.helper.ts
M	backend/src/misc/misc-enrollment.service.spec.ts
M	backend/src/misc/misc-household-students-boundary.spec.ts
M	backend/src/misc/misc-staff-assignment-write.helper.ts
A	backend/src/misc/misc-staff-import-cross-school.spec-helper.ts
A	backend/src/misc/misc-staff-import-cross-school.spec.ts
M	backend/src/misc/misc-staff-import-read.service.spec.ts
M	backend/src/misc/misc-staff-import-read.service.ts
A	backend/src/misc/misc-staff-import-scope.helper.ts
M	backend/src/misc/misc-staff-import-write.service.spec.ts
M	backend/src/misc/misc-staff-import-write.service.ts
M	backend/src/misc/misc-staff-import.controller.spec.ts
M	backend/src/misc/misc-staff-import.controller.ts
M	backend/src/notifications/report-card-email-authz.helper.ts
M	backend/src/onboarding/onboarding-invitation-setup-link.helper.spec.ts
M	backend/src/onboarding/onboarding-invitation-setup-link.helper.ts
M	backend/src/organization/organization-tenant-root.guard.spec.ts
M	backend/src/privacy-rights/rights-subject-key.helper.ts
A	backend/src/queues/processors/import.processor.egress.spec.ts
M	backend/src/queues/processors/import.processor.spec.ts
M	backend/src/queues/processors/import.processor.ts
M	backend/src/queues/provider-webhook-delivery.helper.ts
M	backend/src/search/indexers/student.indexer.ts
M	backend/src/search/search-index-bootstrap.helper.ts
A	backend/src/search/search-school-scope.INV-AUTHZ-054.spec.ts
A	backend/src/search/search-school-scope.helper.ts
M	backend/src/search/search.controller.spec.ts
M	backend/src/search/search.controller.ts
M	backend/src/search/search.service.spec.ts
M	backend/src/search/search.service.ts
A	backend/src/security/mfa-backup-code-consume.helper.ts
A	backend/src/security/mfa-backup-code-digest.helper.ts
A	backend/src/security/mfa-backup-code-hardening.spec.ts
M	backend/src/security/mfa-backup-generation.helper.ts
A	backend/src/security/mfa-verify-budget.helper.ts
A	backend/src/security/sec-018-totp-attempt-budget.spec.ts
M	backend/src/security/security-mfa-backup-codes.service.spec.ts
M	backend/src/security/security-mfa-backup-codes.service.ts
M	backend/src/security/security-mfa-mutation-path.spec.ts
M	backend/src/security/security-mfa.service.ts
M	backend/src/security/security.module.ts
M	backend/src/security/security.service.spec.ts
M	backend/src/settings/SEC-F4-F6-F15.tenant-wide-settings.spec.ts
M	backend/src/staff/employment-relationships-boundary.controller.response-shape.spec.ts
M	backend/src/sync/sync-upsert.service.spec.ts
M	backend/src/users/users-create-identity.helper.ts
M	deploy/selfhost/.env.example
M	deploy/selfhost/docker-compose.yml
M	deploy/selfhost/functions-warm-cache.sh
M	deploy/selfhost/seed.sh
M	deploy/selfhost/tests/regression.sh
M	docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md
M	docs/architecture/specs/SECURITY_SPEC.md
A	docs/evidence/security-07-egress-inventory-20261203.md
A	docs/evidence/timebomb-test-sweep-20261203.md
A	docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_AC_REGISTER.json
A	docs/product/release-profiles/k14-tools/atomic_register.py
A	docs/product/release-profiles/k14-tools/test_atomic_register.py
M	package.json
M	pnpm-lock.yaml
M	pnpm-workspace.yaml
M	scripts/check-container-iac-scan.mjs
M	scripts/check-masterpiece-lifecycle.mjs
M	scripts/check-mutation-score.mjs
M	scripts/check-security-txt-expiry.mjs
M	scripts/check-skip-ratchet.mjs
M	scripts/check-supply-chain-exceptions.mjs
M	scripts/check-tenancy-invariants.mjs
M	scripts/check-wire-contract-roundtrip.mjs
M	scripts/ci-local-gates.sh
M	scripts/code-quality-subgates.py
A	scripts/egress-census.test.mjs
A	scripts/lib/wire-contract-selftest.mjs
A	scripts/portal-typecheck-ratchet-selftest.mjs
M	scripts/portal-typecheck-ratchet.sh
M	scripts/r122-verification-wiring.test.mjs
M	scripts/release-artifact-http-census.test.mjs
M	scripts/run-migration-regression-gate.sh
A	scripts/sbom-selftest.mjs
M	scripts/sbom.mjs
M	scripts/scan-edge-unchecked-writes.mjs
M	scripts/secret-canary-scan.mjs
M	scripts/tenancy-blindspot-triage.md
M	scripts/tenancy-invariants-baseline.json
M	scripts/test-flutter-workflow-guards.sh
M	scripts/test-schema-validation-guards.py
M	scripts/validate-mpesa-allowlist.sh
A	supabase/functions/send-whatsapp/graph-url.ts
A	supabase/functions/send-whatsapp/graph-url_test.ts
M	supabase/functions/send-whatsapp/index.ts
M	supabase/functions/send-whatsapp/index_test.ts
A	supabase/migrations/20261203200000_retire_legacy_mfa_backup_codes.sql
A	supabase/migrations/20261204090000_batch_operations_organization_scope.sql
A	supabase/migrations/tests/retire_legacy_mfa_backup_codes.test.mjs
A	supabase/migrations/tests/w013_batch_operations_organization_scope.test.mjs
```

Command exit code: 0.

### Proof P4

Command:

```text
git diff --no-ext-diff --unified=3 90e4486ce5..HEAD -- scripts/ci-local-gates.sh
```

Exact combined output:

```text
warning: unable to find all commit-graph files
diff --git a/scripts/ci-local-gates.sh b/scripts/ci-local-gates.sh
index f1423c66e1..9aeaf18dbc 100644
--- a/scripts/ci-local-gates.sh
+++ b/scripts/ci-local-gates.sh
@@ -305,7 +305,10 @@ PY
 [ $? -ne 0 ] && fail=1
 # The shared parser covers every call spelling, including `findMany()` and
 # variable/spread arguments that the legacy inline literal scanner cannot see.
-python3 scripts/code-quality-subgates.py unbounded-queries
+# INV-VERIFY-001: its hostile/clean case table runs first, so the detector is
+# observed failing before its PASS certifies the real backend tree.
+python3 scripts/code-quality-subgates.py unbounded-queries --selftest && \
+  python3 scripts/code-quality-subgates.py unbounded-queries
 [ $? -ne 0 ] && fail=1
 node_test_floor 'G6.2 unbounded queries fixture' scripts/g62-unbounded.test.mjs 1
 [ $? -ne 0 ] && fail=1
@@ -477,7 +480,7 @@ node_test_floor 'portal/Stripe static type-contract mutation proof' \
 node_test_floor 'portal crawl credential and environment boundary' \
   apps/portal/scripts/crawl-config.test.mjs 8
 [ $? -ne 0 ] && fail=1
-bash scripts/portal-typecheck-ratchet.sh
+bash scripts/portal-typecheck-ratchet.sh --selftest && bash scripts/portal-typecheck-ratchet.sh
 [ $? -ne 0 ] && fail=1

 hr; echo "[10] No mutation-test stubs left in source. The audit protocol requires"
@@ -627,6 +630,12 @@ if command -v deno >/dev/null 2>&1; then

   # INV-SEC-036 offline allowlist validator wrapper: one ACCEPT (exit 0) and one
   # REJECT (exit 1) through the real locked-Deno wrapper, not just its _test.ts.
+  # INV-VERIFY-001: the wrapper's --selftest runs FIRST — its must-reject /
+  # must-accept table proves the refusals fire before the live cases certify.
+  if ! bash scripts/validate-mpesa-allowlist.sh --selftest; then
+    echo "FAIL: validate-mpesa-allowlist.sh --selftest misclassified a case"
+    fail=1
+  fi
   if bash scripts/validate-mpesa-allowlist.sh '196.201.214.200' >/dev/null 2>&1 \
       && ! bash scripts/validate-mpesa-allowlist.sh '10.0.0.0/8' >/dev/null 2>&1; then
     bash scripts/validate-mpesa-allowlist.sh '10.0.0.0/8' >/dev/null 2>&1
@@ -1216,8 +1225,9 @@ fi
 hr; echo "[22] Flutter workflow trigger and failure-propagation guards."
 # This also runs in workflow-guard-tests.yml. Keep an independent invocation in
 # the all-PR code-quality gate so deleting that workflow step cannot disconnect
-# the guard from every required check at once.
-bash scripts/test-flutter-workflow-guards.sh
+# the guard from every required check at once. The selftest first proves each
+# guard rejects its hostile fixture (INV-VERIFY-001) before the live tree runs.
+bash scripts/test-flutter-workflow-guards.sh --selftest && bash scripts/test-flutter-workflow-guards.sh
 [ $? -ne 0 ] && fail=1
 node_test_floor 'G6.2 Flutter workflow fixture' scripts/g62-flutter-workflow.test.mjs 1
 [ $? -ne 0 ] && fail=1
@@ -1443,7 +1453,7 @@ python3 scripts/test-security-workflow-guards.py
 [ $? -ne 0 ] && fail=1
 node_test_floor 'G6.2 security workflow fixture' scripts/g62-security-workflow.test.mjs 1
 [ $? -ne 0 ] && fail=1
-python3 scripts/test-schema-validation-guards.py
+python3 scripts/test-schema-validation-guards.py --selftest && python3 scripts/test-schema-validation-guards.py
 [ $? -ne 0 ] && fail=1
 node_test_floor 'G6.2 schema validation fixture' scripts/g62-schema-validation.test.mjs 1
 [ $? -ne 0 ] && fail=1
@@ -1805,7 +1815,7 @@ node_test_floor 'release-authority readiness checker follows the refusal to its
 node_test_floor 'BFF owner-decision env contract' scripts/check-bff-config-contract.test.mjs 1 && \
   node_test_floor 'masterpiece lifecycle hostile fixtures' scripts/check-masterpiece-lifecycle.test.mjs 34 && \
   node scripts/check-spec-traceability.mjs --selftest && node scripts/check-spec-traceability.mjs && \
-  node scripts/check-masterpiece-lifecycle.mjs && \
+  node scripts/check-masterpiece-lifecycle.mjs --selftest && node scripts/check-masterpiece-lifecycle.mjs && \
   node scripts/check-release-authority-readiness.mjs --selftest && \
   node scripts/check-release-authority-readiness.mjs && \
   python_test_floor 'blueprint reconciliation mutation proofs' 23 \
@@ -1852,7 +1862,7 @@ echo "     does not throw. The detector walks every deployable edge source,"
 echo "     fails closed on a shrunken corpus, and is ratcheted at zero."
 node_test_floor 'edge unchecked-write detector proof' scripts/scan-edge-unchecked-writes.test.mjs 24
 [ $? -ne 0 ] && fail=1
-node scripts/scan-edge-unchecked-writes.mjs
+node scripts/scan-edge-unchecked-writes.mjs --selftest && node scripts/scan-edge-unchecked-writes.mjs
 [ $? -ne 0 ] && fail=1

 hr; echo "[45a] Browser Supabase Auth and Functions failures must be observed."
@@ -2475,6 +2485,8 @@ echo "     empty artifact proves nothing and fails."
 node_test_floor 'FR-010 canary generation, encodings and target floors' \
   scripts/feature-80-fr-010-secret-canary.test.mjs 10
 [ $? -ne 0 ] && fail=1
+node scripts/secret-canary-scan.mjs --selftest
+[ $? -ne 0 ] && fail=1
 SC_CANARY_DIR=$(sc_scratch canary-build)
 if [ -z "$SC_CANARY_DIR" ]; then
   echo "FAIL: could not allocate the canary build directory."
@@ -2507,7 +2519,7 @@ if [ -z "$SC_AUDIT_DIR" ]; then
 else
   pnpm audit --prod --json > "$SC_AUDIT_DIR/pnpm-audit.json" 2> "$SC_AUDIT_DIR/pnpm-audit.err"
   SC_AUDIT_STATUS=$?
-  node scripts/check-supply-chain-exceptions.mjs \
+  node scripts/check-supply-chain-exceptions.mjs --selftest && node scripts/check-supply-chain-exceptions.mjs \
     --pnpm-audit "$SC_AUDIT_DIR/pnpm-audit.json" --audit-status "$SC_AUDIT_STATUS" --threshold HIGH
   if [ $? -ne 0 ]; then
     echo "     pnpm audit exit $SC_AUDIT_STATUS; last stderr lines:"
@@ -2546,7 +2558,7 @@ if [ -z "$SC_SBOM_DIR" ]; then
   echo "FAIL: could not allocate the SBOM directory."
   fail=1
 else
-  if node scripts/sbom.mjs all "$SC_SBOM_DIR"; then
+  if node scripts/sbom.mjs --selftest && node scripts/sbom.mjs all "$SC_SBOM_DIR"; then
     rm -rf "$SC_SBOM_DIR"
   else
     echo "     SBOM output kept for inspection: $SC_SBOM_DIR"
@@ -2599,7 +2611,8 @@ else
       --output "$SC_TRIVY_DIR/trivy-config.json" \
       --skip-dirs '**/node_modules' . 2> "$SC_TRIVY_DIR/trivy.err"
     SC_TRIVY_STATUS=$?
-    if node scripts/check-container-iac-scan.mjs \
+    if node scripts/check-container-iac-scan.mjs --selftest \
+        && node scripts/check-container-iac-scan.mjs \
         --trivy-report "$SC_TRIVY_DIR/trivy-config.json" --trivy-status "$SC_TRIVY_STATUS" --threshold HIGH; then
       rm -rf "$SC_TRIVY_DIR"
     else
@@ -2736,7 +2749,7 @@ echo "     Every surface has a test-file floor, so a moved tree fails instead of
 echo "     certifying a tree it never read."
 node_test_floor 'skip ratchet hostile fixtures' scripts/check-skip-ratchet.test.mjs 33
 [ $? -ne 0 ] && fail=1
-node scripts/check-skip-ratchet.mjs
+node scripts/check-skip-ratchet.mjs --selftest && node scripts/check-skip-ratchet.mjs
 [ $? -ne 0 ] && fail=1
 node_test_floor 'G6.2 skip ratchet fixture' scripts/g62-skip-ratchet.test.mjs 1
 [ $? -ne 0 ] && fail=1
@@ -2754,7 +2767,7 @@ echo "     compares the wire type and format with the declared one; known mismat
 echo "     shrink-only knownMismatches list, so a new mismatch and an unrecorded fix both fail."
 node_test_floor 'wire-contract checker hostile fixtures' scripts/check-wire-contract-roundtrip.test.mjs 23
 [ $? -ne 0 ] && fail=1
-node scripts/check-wire-contract-roundtrip.mjs
+node scripts/check-wire-contract-roundtrip.mjs --selftest && node scripts/check-wire-contract-roundtrip.mjs
 [ $? -ne 0 ] && fail=1
 _wc_out=$(cd backend && npx jest -c jest.repo-contract.config.js --maxWorkers=2 --silent wire-contract-roundtrip 2>&1)
 _wc_status=$?
@@ -2781,13 +2794,13 @@ echo "     file with no report entry. With no allowlisted file changed it prints
 echo "     after verifying the allowlist hash and the baseline are intact."
 node_test_floor 'mutation-score hostile fixtures' scripts/check-mutation-score.test.mjs 31
 [ $? -ne 0 ] && fail=1
-node scripts/check-mutation-score.mjs
+node scripts/check-mutation-score.mjs --selftest && node scripts/check-mutation-score.mjs
 [ $? -ne 0 ] && fail=1

-hr; echo "[95] security.txt stays valid: exactly one Expires field, at least 60 days ahead (INV-SEC-091)."
+hr; echo "[95] security.txt stays valid: a Contact, exactly one Expires field, at least 60 days ahead (INV-SEC-091)."
 echo "     The file is hand-written (no generator), so nothing else stops the published"
 echo "     vulnerability-disclosure contact from lapsing silently (RFC 9116 section 2.5.5)."
-node scripts/check-security-txt-expiry.mjs
+node scripts/check-security-txt-expiry.mjs --selftest && node scripts/check-security-txt-expiry.mjs
 [ $? -ne 0 ] && fail=1
 node_test_floor 'security.txt expiry floor of 60 days (INV-SEC-091)' \
   scripts/check-security-txt-expiry.test.mjs 8
```

Command exit code: 0.

### Proof P5

Command:

```text
git diff --no-ext-diff --shortstat 90e4486ce5..HEAD; git diff --no-ext-diff --numstat 90e4486ce5..HEAD -- scripts .github/workflows/workflow-guard-tests.yml; git log -1 --format=%H -- docs/evidence/gates-receipt-blockers-20261130.md
```

Exact combined output:

```text
warning: unable to find all commit-graph files
 188 files changed, 16590 insertions(+), 791 deletions(-)
warning: unable to find all commit-graph files
1	0	.github/workflows/workflow-guard-tests.yml
158	1	scripts/check-container-iac-scan.mjs
314	1	scripts/check-masterpiece-lifecycle.mjs
115	3	scripts/check-mutation-score.mjs
69	10	scripts/check-security-txt-expiry.mjs
146	1	scripts/check-skip-ratchet.mjs
99	1	scripts/check-supply-chain-exceptions.mjs
4	2	scripts/check-tenancy-invariants.mjs
5	0	scripts/check-wire-contract-roundtrip.mjs
28	15	scripts/ci-local-gates.sh
94	1	scripts/code-quality-subgates.py
440	0	scripts/egress-census.test.mjs
305	0	scripts/lib/wire-contract-selftest.mjs
190	0	scripts/portal-typecheck-ratchet-selftest.mjs
11	0	scripts/portal-typecheck-ratchet.sh
2	2	scripts/r122-verification-wiring.test.mjs
3	1	scripts/release-artifact-http-census.test.mjs
3	1	scripts/run-migration-regression-gate.sh
317	0	scripts/sbom-selftest.mjs
15	4	scripts/sbom.mjs
107	1	scripts/scan-edge-unchecked-writes.mjs
103	1	scripts/secret-canary-scan.mjs
4	5	scripts/tenancy-blindspot-triage.md
1	4	scripts/tenancy-invariants-baseline.json
265	0	scripts/test-flutter-workflow-guards.sh
287	3	scripts/test-schema-validation-guards.py
126	11	scripts/validate-mpesa-allowlist.sh
warning: unable to find all commit-graph files
10d52721a0616b17d4c711d8fc935c398bd32b2d
```

Command exit code: 0.

## Bound source digests

SHA-256 of `git show H:<path>` bytes, not run receipts.

| Source                                               | SHA-256                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| `scripts/ci-local-gates.sh`                          | `97b0e86061f8145bc038ba228d687ed2993c06a9b7823ac33dccac1d5cc3435b` |
| `scripts/run-migration-regression-gate.sh`           | `16b3180f6c7f8c01810a604a342c9c09a34dc7497bd7ad294a7b6ae3e06e4b85` |
| `scripts/run-r124-finance-postgres-regression.sh`    | `effdceb7761b7b13a9bb22f841fce60683b4508215e257a61d28c12f2913bb5a` |
| `scripts/mobile-dart-sdk.sh`                         | `6b65c3209603cfeaa71c92116166083d5cdc418248b16993f5b6d2c9ff6b4182` |
| `packages/dart-sdk/tool/regenerate_contract_apis.sh` | `c480ea8336f8d2aeb4a9c41b3e8b3b4a0bed2793c4c21e76c000b0b6a26201b5` |
| `scripts/test-edge-functions.sh`                     | `f1219ba7aea83af15922324e533cf57b3dae583952ddeac6f1e19ce845be1bcd` |
| `scripts/check-mutation-score.mjs`                   | `7add0191f043cd3d15c669a8e753cd83d0d109f0506c0b6b73800f72ed1985fb` |
| `backend/stryker.masterpiece.conf.mjs`               | `6d79d3728150db1d580eea1421d4b1c880df2fa7050f168c9ea35fbe22559364` |
| `scripts/canonical-backend-verification.mjs`         | `b376bfbbd4f721698b565afd243bd1449dd9916e9543b4d92a1ec6622f8b411d` |
| `scripts/ci-local-gates-receipt.mjs`                 | `34b85a76c04e1aab1b098ef0dfcdde8635a93c6c156fd7df2107c10f2009923d` |
| `scripts/check-migration-replay.sh`                  | `72e9a9cf533ef9d03ebe5a933ea788777da275bbb91ee36435c5cf13b474f614` |
| `scripts/run-selfhost-backup-restore-proof.sh`       | `7b0624c3127226a1b61316ea83e3522deaed1fdeeacbcc36ac5427f80eeffb30` |
| `deploy/selfhost/tests/regression.sh`                | `a14db9f7dab3308f60824914e8ffd45f41186cd7c64d6c61ba00bdb28c92538b` |
| `scripts/portal-typecheck-ratchet.sh`                | `53a7165f8449b4ef445167b128d5bf48c45e3729273c8bd62fc66123bf704516` |
| `scripts/check-migration-order-ci.sh`                | `19fbd9098f711a782cece4b5f4d9899f0adf2fe87eeac2c553764e84f385fbe3` |
| `backend/jest.repo-contract.config.js`               | `cecc800e0076039704e9979d48fd3fdf4f90571d12cc38d895b0f8d68d65a306` |
| `backend/package.json`                               | `4a89ed8ef4f86a2aef7ebf1d6b4c89d2e95c9b989c9aee2dba792478c43d78a8` |
| `apps/portal/package.json`                           | `7788518599bd46abb02313ab9ca01af9e4e7e6c6bf0068afc04a4f909109336e` |
| `apps/marketing/package.json`                        | `74438fa9490693fbb3657acd7ea8dd8f8847b67c62121a061dc9329bfd08b43d` |
| `packages/shared/package.json`                       | `26c7ce6ad9a65b674d92d6c5915d86169379974e3d84d137389927815bfbbcb2` |
| `docs/evidence/gates-receipt-blockers-20261130.md`   | `71aa718ddd98fa64163c265f5544a39937432c9aabb060185d435e78b0030451` |

## Row movement and remaining work

- Item49/G0.3: command/dependency/evidence inventory preparation delivered.
  Build/generation/test/migration/deployment execution and target rehearsal
  remain unproved; no MET claim.
- Item15/G6.1: final-tip dependencies/evidence gaps inventoried, all current
  verdicts UNOBSERVED. Canonical
  battery/lint/format/typecheck/build/security/dependency/secret
  scans/generation/browser/native/migration and final-tree receipts remain
  required; no MET claim.
- No G6.2 mutation-proof closure (wiring only), G6.6 independent
  full-diff-review closure (dependency mapping only),
  A9/A10/A13/Tier-A/register/profile/graph/convergence/release/live closure.
- Integrator must resolve worker-safe invocation/output/secrets custody, retain
  each child including short-circuit/masked exits and allowed browser skips,
  bind to actual final commit, re-census changed inputs. External
  approvals/production/hosted/signing outside scope.

## Reproducible inventory verification

This verifier is read-only. It compares the retained command blocks and
inventories with Git source H; it does not invoke a gate, install a dependency,
read an env file or create an execution receipt. A passing inventory verifier is
not a passing product gate.

````python
# INVENTORY-VERIFY-BEGIN
import hashlib
import pathlib
import re
import subprocess

H = "5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1"
BASE = "90e4486ce5910a626469a340c0a0df69f73ee9b4"
TARGET = "docs/evidence/gate-execution-plan-5ffa0132fd.md"
document = pathlib.Path(TARGET).read_text()
inventory = document.split("## Current banners and command children", 1)[1].split("## Wrapper-level nested subgates", 1)[0]
header = " ".join(document.split("## Current banners and command children", 1)[0].split())


def git(*args):
    return subprocess.check_output(["git", *args], text=True)


source = git("show", H + ":scripts/ci-local-gates.sh")
source_lines = source.splitlines(keepends=True)
banner_pattern = r'^(?:hr; )?echo "\s*\[([^]\"]+)\] ([^\"]*)"'
banners = [
    (i, match[1], match[2])
    for i, line in enumerate(source_lines, 1)
    if (match := re.search(banner_pattern, line))
]
assert len(banners) == 105
assert len({label for _, label, _ in banners}) == 105
blocks = re.findall(
    r"<!-- source-gate:([^:]+):(\d+):(\d+) -->\n\n?```text\n(.*?)```",
    document,
    re.S,
)
assert len(blocks) == len(banners)
for index, (label, start, end, body) in enumerate(blocks):
    actual_start, actual_label, _ = banners[index]
    actual_end = banners[index + 1][0] - 1 if index + 1 < len(banners) else len(source_lines)
    assert (label, int(start), int(end)) == (actual_label, actual_start, actual_end)
    assert body.rstrip("\n") == "".join(source_lines[actual_start - 1 : actual_end]).rstrip("\n"), label
assert inventory.count("Last observed source-bound verdict: UNOBSERVED at H;") == 105
assert inventory.count("\nPrerequisites: ") == 105
assert inventory.count("\nUnknowns: ") == 105
assert hashlib.sha256(source.encode()).hexdigest() == "97b0e86061f8145bc038ba228d687ed2993c06a9b7823ac33dccac1d5cc3435b"

changed = git("diff", "--no-ext-diff", "--name-only", BASE + ".." + H).splitlines()
mapped = re.findall(r"^\|\s+[AMDRT]\s+\|\s+`([^`]+)`\s+\|", document, re.M)
assert len(changed) == len(mapped) == 188
assert set(changed) == set(mapped)
tracked = git("ls-tree", "-r", "--name-only", H).splitlines()
migration_files = sorted(p for p in tracked if re.fullmatch(r"supabase/migrations/tests/[^/]+\.test\.mjs", p))
migration_rows = re.findall(r"^- `([^`]+)`\s+—\s+(?:portable\s+batch|finance\s+PGlite\s+separately\s+floored|school\s+PGlite\s+separately\s+floored|real\s+PostgreSQL\s+runner);", document, re.M)
assert migration_files == sorted(migration_rows)
assert len(migration_files) == 189
repo_files = sorted(p for p in tracked if p.startswith("backend/src/") and p.endswith(".repo-contract.test.ts"))
repo_rows = re.findall(r"^- `([^`]+)`\s+—\s+host\s+Jest/ts-jest/repository\s+prerequisites;", document, re.M)
assert repo_files == sorted(repo_rows)
assert len(repo_files) == 76
regression = git("show", H + ":deploy/selfhost/tests/regression.sh")
groups = re.findall(r'^(BINDING_TESTS|HARDENING_TESTS|PORTAL_TESTS)="([^"]+)"', regression, re.M)
selectors = [(group, name) for group, names in groups for name in names.split()]
assert len(selectors) == 53
for group, name in selectors:
    assert group + "|bash deploy/selfhost/tests/regression.sh " + name + "\n" in document
wrapper_blocks = re.findall(
    r"^### Exact nested contract: ([^\n]+)\n.*?```text\n(.*?)```",
    document,
    re.S | re.M,
)
assert len(wrapper_blocks) == 9
for path, body in wrapper_blocks:
    assert body.rstrip("\n") == git("show", H + ":" + path).rstrip("\n"), path
assert "Final gate execution is NOT CLOSED" in header
assert "Roadmap items 49 and 15" in header
assert "G0.3/G6.1" in header
assert "test files executed 0; test cases executed 0" in header
print("INVENTORY_VERIFY banners=105 exact_source_blocks=105 wrapper_contracts=9 changed_paths=188 migration_files=189 repo_contract_files=76 selfhost_children=53 exit=0")
print("ROW_SCOPE items=49,15 G0.3=inventory-preparation G6.1=inventory-preparation final_gate_execution=NOT_CLOSED")
# INVENTORY-VERIFY-END
````

Run only the bounded verifier above:

```text
python3 -c 'import pathlib; p=pathlib.Path("docs/evidence/gate-execution-plan-5ffa0132fd.md"); s=p.read_text().split("# INVENTORY-VERIFY-BEGIN\n",1)[1].split("# INVENTORY-VERIFY-END",1)[0]; exec(compile(s,str(p),"exec"))'
```

Observed verifier result lines from this session; command exit code 0:

```text
INVENTORY_VERIFY banners=105 exact_source_blocks=105 wrapper_contracts=9 changed_paths=188 migration_files=189 repo_contract_files=76 selfhost_children=53 exit=0
ROW_SCOPE items=49,15 G0.3=inventory-preparation G6.1=inventory-preparation final_gate_execution=NOT_CLOSED
```

The command also emitted the existing
`warning: unable to find all commit-graph files` on Git reads. An earlier
verifier attempt exited 1 with `AssertionError` because its metadata text count
included its own assertion literal. The correction scopes metadata checks to the
inventory section, keeps every source/count assertion, and tolerates Markdown
line wrapping in inventory rows. That failed document-check attempt was not a
failed product gate; neither the failed attempt nor the restored passing
inventory check establishes product-gate execution.
