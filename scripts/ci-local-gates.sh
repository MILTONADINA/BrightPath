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

# Every tool, pin, dependency tree, receipt and repository precondition the
# gates below need, checked in seconds instead of where each is first used
# (gate [28] used to find a stale backend receipt only after the portal shards
# of gate [21]). It stops the run only on an item whose absence makes a named
# later gate fail anyway, so it changes when a doomed run fails, never whether.
# CI_LOCAL_GATES_PREFLIGHT=report prints the same list, records the failure and
# runs every gate regardless.
hr; echo "[preflight] Tools, pinned versions, installs, Docker, clean tree and backend receipt"
bash scripts/ci-local-gates-preflight.sh --selftest && bash scripts/ci-local-gates-preflight.sh
if [ $? -ne 0 ]; then
  fail=1
  if [ "${CI_LOCAL_GATES_PREFLIGHT:-}" != 'report' ]; then
    echo "     Stopped before gate [1]. Fix the list above, or set CI_LOCAL_GATES_PREFLIGHT=report to run every gate anyway."
    hr; echo "GATES: FAILED"; exit 1
  fi
fi


# A `node --test` invocation on an EMPTIED file reports "# pass 1" and exits 0,
# so a green exit status alone cannot prove that the named suite still exists.
# Define this before the first gate that calls it: shell functions do not become
# available until execution reaches their declaration.
node_test_floor() {
  _ntf_label="$1"; _ntf_file="$2"; _ntf_floor="$3"
  case "$_ntf_file" in
    # This suite requires the owning runner's disposable PG17 checkpoint databases.
    # The runner emits its TAP and rejects missing/failed/skipped tests itself;
    # retain the same exit-status and measured-floor checks below as other suites.
    scripts/migration-class.postgres.test.mjs)
      _ntf_out=$(bash scripts/check-migration-replay.sh --postgres 2>&1) ;;
    apps/portal/e2e/enrolment-http-replay.check.ts|apps/portal/e2e/role-boundary-evidence.check.ts)
      _ntf_out=$(apps/portal/node_modules/.bin/tsx --test --test-concurrency=1 --test-reporter=tap "$_ntf_file" 2>&1) ;;
    *) _ntf_out=$(node --test --test-reporter=tap "$_ntf_file" 2>&1) ;;
  esac
  _ntf_status=$?
  # Counts come from the one canonical TAP parser (INV-VERIFY-223); it exits 1 when a summary line is
  # missing, which fails the floor like a short count.
  _ntf_counts=$(printf '%s\n' "$_ntf_out" | node scripts/lib/node-test-count.mjs --parse)
  _ntf_parse=$?
  read -r _ntf_tests _ntf_pass _ntf_fail _ntf_rest <<NTF_COUNTS
$_ntf_counts
NTF_COUNTS
  _ntf_tests=${_ntf_tests:-0}; _ntf_pass=${_ntf_pass:-0}; _ntf_fail=${_ntf_fail:-0}
  if [ "$_ntf_status" -ne 0 ] || [ "$_ntf_parse" -ne 0 ] \
      || [ "$_ntf_tests" -lt "$_ntf_floor" ] \
      || [ "$_ntf_pass" -ne "$_ntf_tests" ] || [ "$_ntf_fail" -ne 0 ]; then
    echo "FAIL: $_ntf_label (exit $_ntf_status, $_ntf_pass/$_ntf_tests, floor $_ntf_floor):"
    printf '%s\n' "$_ntf_out"
    return 1
  fi
  echo "PASS ($_ntf_pass/$_ntf_tests, floor $_ntf_floor)"
  return 0
}

hr; echo "[1] Backend services <=200 lines"
svc_count=$(find backend/src -name "*.service.ts" -not -name "*.spec.ts" | wc -l | tr -d ' ')
over=$(find backend/src -name "*.service.ts" -not -name "*.spec.ts" -exec wc -l {} \; | awk '$1 > 200 {print}')
if require_files "backend services" "$svc_count" 200; then
  if [ -n "$over" ]; then echo "FAIL:"; echo "$over"; fail=1; else echo "PASS ($svc_count files)"; fi
fi

hr; echo "[2] Nest @Controller route owners <=150 lines (semantic, not filename-based)"
# A live controller can sit in gateway/helper-shaped files. Delegate to the
# mutation-tested parser shared with the required code-quality workflow; a
# `find '*.controller.ts'` walk would silently omit those route owners.
GOD_FILE_OUT=$(python3 scripts/code-quality-subgates.py god-files 2>&1)
GOD_FILE_STATUS=$?
printf '%s\n' "$GOD_FILE_OUT"
[ "$GOD_FILE_STATUS" -ne 0 ] && fail=1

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

hr; echo "[4] Flutter lib <=200 lines"
G4_PROOF_OUT=$(python3 -B -m unittest scripts.test_code_quality_subgates.GodFileTests 2>&1)
G4_PROOF_STATUS=$?
G4_PROOF_COUNT=$(printf '%s\n' "$G4_PROOF_OUT" | awk '/^Ran [0-9]+ tests? in / {print $2}')
G4_PROOF_COUNT=${G4_PROOF_COUNT:-0}
if [ "$G4_PROOF_STATUS" -ne 0 ] || [ "$G4_PROOF_COUNT" -lt 7 ]; then
  printf '%s\n' "$G4_PROOF_OUT"
  echo "FAIL: god-file hostile/control proof (exit $G4_PROOF_STATUS, $G4_PROOF_COUNT tests, floor 7)"
  fail=1
else
  echo "PASS: god-file hostile/control proof ($G4_PROOF_COUNT tests, floor 7)"
fi
python3 scripts/code-quality-subgates.py unbounded-queries --selftest && \
  python3 scripts/code-quality-subgates.py flutter-god-files
[ $? -ne 0 ] && fail=1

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

hr; echo "[5a] Capped reads may not masquerade as complete results."
echo "     INV-TRUTH-004: count, sum, and difference claims over a bounded"
echo "     read require authoritative totals, honest truncation metadata,"
echo "     a cap-rejection guard, or an exhausted pager."
node scripts/scan-capped-result-completeness.mjs --selftest && \
  node scripts/scan-capped-result-completeness.mjs
[ $? -ne 0 ] && fail=1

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
else
  echo "PASS"
  echo "     INV-VERIFY-037 / G2.2: retain this successful production build only from clean inputs."
  node scripts/retain-backend-build-receipt.mjs --selftest && \
    node scripts/retain-backend-build-receipt.mjs . --require-clean && \
    node scripts/retain-backend-build-receipt.mjs . --check --require-clean
  [ $? -ne 0 ] && fail=1
fi
node_test_floor 'backend build retention clean-input acceptance' scripts/backend-build-receipt.test.mjs 27
[ $? -ne 0 ] && fail=1
echo "     INV-SEC-102: the emitted production AuthModule has no dev assign-role route."
NODE_ENV=production AUTH_DEV_ROLE_ROUTE_ENABLED=true SWAGGER_EXPORT=false \
  node backend/scripts/auth-dev-production-route-proof.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'backend build artifact completeness' scripts/backend-build-artifact.test.mjs 8
[ $? -ne 0 ] && fail=1
echo "     G2.2 INV-AUTHZ-028: the build rejects a missing/duplicate/orphan operation against the"
echo "     built artifact and writes the hashed catalogue receipt (dist/operation-catalogue.build.json)."
node_test_floor 'backend build operation catalogue' scripts/backend-build-catalogue.test.mjs 12
[ $? -ne 0 ] && fail=1
echo "     ADR-007 LB-06-F15: the built backend emits the release artifact module the"
echo "     observation measures, and a route/OpenAPI set that differs from the allowlist fails."
node_test_floor 'release artifact build emission' scripts/release-artifact-build.test.mjs 6
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-090 / INV-VERIFY-118: hosted bootstrap is one-time and public release-root inputs match shipped bytes."
node_test_floor 'hosted operator bootstrap hostile cases' scripts/hosted-operator-bootstrap.test.mjs 9
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-151: first-operator factor binding is atomic, step-up remains live-proof and single-use."
node_test_floor 'hosted operator factor binding on migration-chain PGlite' scripts/hosted-operator-factor.test.mjs 19
[ $? -ne 0 ] && fail=1
node_test_floor 'hosted operator bootstrap binding real step-up' scripts/hosted-operator-step-up.test.mjs 7
[ $? -ne 0 ] && fail=1
node_test_floor 'hosted operator bootstrap PostgreSQL platform-lock contention (initdb and pg_ctl required)' scripts/hosted-operator-concurrency.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'sign-up one provider payment opens one school, two PostgreSQL connections (INV-MONEY-072; initdb and pg_ctl required)' scripts/signup-trial-payment-concurrency.test.mjs 1
[ $? -ne 0 ] && fail=1
node backend/scripts/hosted-operator-factor-mutations.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'hosted release-root production boot and shipping' scripts/hosted-release-shipping.test.mjs 5
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-110: the owner-only Amendment 4 signing script's show path and SIGN refusals run without a signature."
node_test_floor 'ADR-007 Amendment 4 signing script (no signature)' scripts/sign-adr007-amendment-4.test.mjs 13
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-110: the owner receipt tool's show path, signed-state and blocked refusals run without a signature."
node_test_floor 'owner signature receipt tool (no signature)' scripts/sign-owner-receipt.test.mjs 35
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-323: the owner-cells packet changes only the three owner cells and applies only after a verified owner-signed ACCEPT bound to the patch bytes."
node_test_floor 'owner-cells packet (no signature)' scripts/owner-cells-packet.test.mjs 11
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-047 / ADR-007 AC-006 (gate [6]): the pre-principal response proof is produced"
echo "     only from the built artifact, and a leaked userId, a missing subject key or another"
echo "     artifact's digest yields no evidence."
node_test_floor 'pre-principal response proof from the built artifact' scripts/pre-principal-response-proof.test.mjs 15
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
node_test_floor 'operation catalogue completeness' scripts/operation-catalogue.test.mjs 24
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-090 (feature 39 FR-008/FR-012): every typed release-catalogue entry binds"
echo "     exactly one catalogued backend route, once, with one meaning; every boot route kind"
echo "     is classed. The selftest proves each detector fires before the real tree is read."
node scripts/check-release-catalogue.mjs --selftest && node scripts/check-release-catalogue.mjs
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-090 (row 84c): every Edge Function and control-plane operation enumerated from source has a"
echo "     typed release-catalogue row or a shrink-only allowlist entry; an empty walk fails closed."
node scripts/check-edge-control-plane-rows.mjs --selftest
[ $? -ne 0 ] && fail=1
node_test_floor 'edge and control-plane catalogue rows' scripts/edge-control-plane-rows.test.mjs 18
[ $? -ne 0 ] && fail=1
echo "     The selftest proves each row-84c detector fires on hostile temp-dir files before the real tree is read."
node scripts/check-edge-control-plane-rows.mjs
[ $? -ne 0 ] && fail=1
echo "     INV-SEC-145 / CTO-EDGE-V1-001: no enabled first-release operation may call an Edge Function."
node_test_floor 'first-release no-Edge source guard' scripts/check-first-release-no-edge.test.mjs 5
[ $? -ne 0 ] && fail=1
node scripts/check-first-release-no-edge.mjs
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-138: build verifiers resolve from the backend-only Docker context, never the checkout parent."
node_test_floor 'backend-only build verifier hermeticity' scripts/check-backend-build-hermetic.test.mjs 8
[ $? -ne 0 ] && fail=1
node scripts/check-backend-build-hermetic.mjs
[ $? -ne 0 ] && fail=1
echo "     G2.1: an unmapped route outside backend/release-catalogue-unmapped.baseline fails, and a"
echo "     baseline row that is no longer unmapped fails (the baseline only shrinks)."
node_test_floor 'release catalogue unmapped-route ratchet' scripts/check-release-catalogue-unmapped.test.mjs 10
[ $? -ne 0 ] && fail=1
echo "     INV-AUTHZ-169: portal release-call census detectors, retained inventory and mutation proof."
node_test_floor 'portal release-call census' scripts/check-portal-release-calls.test.mjs 21
[ $? -ne 0 ] && fail=1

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
node scripts/check-react-router-rsc-exposure.mjs --selftest && node scripts/check-react-router-rsc-exposure.mjs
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
echo "    INV-SEC-033: the raw-SQL sink rules are ratcheted here against the main"
echo "    zero baseline; every dynamic Prisma.raw identifier is runtime-guarded."
echo "     INV-TENANCY-012: brightpath-no-empty-identity-coercion flags a missing"
echo "     tenant/actor coerced to '' instead of requireTenantId/requireActorId."
sh scripts/semgrep-invariants-ratchet.sh --selftest && bash scripts/semgrep-invariants-ratchet.sh
[ $? -ne 0 ] && fail=1
# SEC-039 / ADR-005 AC-011 / INV-AUTHZ-059: runtime support custody and live authority.
node scripts/sec039-support-elevation.pglite.cjs
[ $? -ne 0 ] && fail=1
node scripts/check-direct-db-calls.mjs --selftest \
  && node scripts/check-direct-db-calls.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'agent configuration rejection and preservation' scripts/agent-tool-config.test.mjs 27
[ $? -ne 0 ] && fail=1
# INV-SEC-127: the seven guard mutations, replayed on copies (ran in no gate and was broken until 2026-12-18).
node scripts/run-agent-tool-config-mutations.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'direct-database gate behind a symbolic link' scripts/check-direct-db-calls.test.mjs 2
[ $? -ne 0 ] && fail=1
node --test scripts/check-portal-csv-encoding.test.mjs \
  && node scripts/check-portal-csv-encoding.mjs
[ $? -ne 0 ] && fail=1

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
node_test_floor 'learner-only roster journey input contract' \
  apps/portal/e2e/roster-journey-input.check.ts 7
[ $? -ne 0 ] && fail=1
node_test_floor 'portal/Stripe static type-contract mutation proof' \
  scripts/portal-stripe-typecheck.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'portal crawl credential and environment boundary' \
  apps/portal/scripts/crawl-config.test.mjs 8
[ $? -ne 0 ] && fail=1
bash scripts/portal-typecheck-ratchet.sh --selftest && bash scripts/portal-typecheck-ratchet.sh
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
  STUBS=$(grep -rnE 'INERT[-_]CHECK|__INERT|process\.env\.__|if[[:space:]]*\([[:space:]]*true[[:space:]]*\)|if[[:space:]]*\([[:space:]]*false([[:space:]]|\)|&&)|if[[:space:]]*\([[:space:]]*0[[:space:]]*&&|&&[[:space:]]*false\b|enforcement temporarily (gutted|disabled)|MUTATION[- ]TEST STUB|TEMPORARILY DISABLED FOR TEST' \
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
echo "     exception and assert NOTHING — they inflate the 99/99/99/81 coverage"
echo "     gate while protecting nothing. Count may only go DOWN."
sh scripts/assertion-free-spec-ratchet.sh --selftest \
  && sh scripts/assertion-free-spec-ratchet.sh
[ $? -ne 0 ] && fail=1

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

echo "     [15c] Repository Node scripts lint (root eslint.config.mjs over scripts/ and deploy/, zero warnings) (INV-STRUCT-012)"
# The gate checkers, generators and deployment drivers are code too; before this
# step nothing linted them, so an undefined name in a rarely-taken branch of a
# gate stayed a latent ReferenceError. Prove the step's own failure mode first.
node_test_floor 'scripts lint gate fails on a planted undefined name' scripts/lint-node-scripts-gate.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'count-tables.js runs as an ES module (first no-undef the scripts lint found)' scripts/count-tables.test.mjs 1
[ $? -ne 0 ] && fail=1
SCRIPTS_LINT_OUT=$(pnpm exec eslint scripts deploy --max-warnings=0 2>&1)
SCRIPTS_LINT_STATUS=$?
if [ "$SCRIPTS_LINT_STATUS" -ne 0 ]; then
  echo "FAIL: scripts/deploy zero-warning lint (exit $SCRIPTS_LINT_STATUS):"
  printf '%s\n' "$SCRIPTS_LINT_OUT" | tail -120
  fail=1
else echo "PASS: scripts/deploy zero-warning lint"; fi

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

hr; echo "[17] All migration semantic regression suites."
node_test_floor 'FR-014 required leaf scope on whole-chain PostgreSQL' scripts/required-leaf-scope.postgres.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'R10/R11 owned database negative-control admission' scripts/w2-01a-r10-postgres-mutations.test.mjs 1
[ $? -ne 0 ] && fail=1
# INV-TENANCY-027: whole-chain PostgreSQL profile binding and real writer flows.
if ! node scripts/run-w2-01a-r10-postgres.mjs; then
  fail=1
fi
node_test_floor 'migration gate requires the provisioning custody regression (INV-TENANCY-027)' \
  scripts/provisioning-custody-wiring.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'INV-SEC-166 immutable BFF session authority snapshot' \
  supabase/migrations/tests/bff_session_stale_handle.test.mjs 8
[ $? -ne 0 ] && fail=1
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

# Docker-free admission/result guards for the disposable PostgreSQL proof runners.
node_test_floor 'BFF PostgreSQL auth-effects runner result guards' scripts/p100-pg-auth-effects-runner.test.mjs 14
[ $? -ne 0 ] && fail=1
node_test_floor 'G3.4 PostgreSQL target admission and proof summary' scripts/preflight-g3-4-postgres.test.mjs 5
[ $? -ne 0 ] && fail=1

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
node_test_floor 'dangerous-bash regression tests' .claude/hooks/guard-dangerous-bash.test.mjs 275
[ $? -ne 0 ] && fail=1
node_test_floor 'INV-SEC-270 hosted project owner refusals and stubbed advisor' scripts/hosted-project-guard.test.mjs 27
[ $? -ne 0 ] && fail=1
node_test_floor 'god-file guard regression suite' .claude/hooks/god-files-guard.test.mjs 15
[ $? -ne 0 ] && fail=1
node_test_floor 'invariant guard regression suite' .claude/hooks/guard-invariants.test.mjs 9
[ $? -ne 0 ] && fail=1
node_test_floor 'post-edit checkout-path regression suite' .claude/hooks/checkout-path.test.mjs 5
[ $? -ne 0 ] && fail=1

hr; echo "[19] Offline service-worker E2E policy regression suite."
# R95 added a policy test that distinguishes a truthful skip from mandatory
# production-worker coverage, but no package script or CI gate invoked it.
# Require all three branches so deleting the fail-closed assertion cannot turn
# the check green.
node_test_floor 'offline service-worker policy tests' apps/portal/e2e/offline-service-worker-policy.check.ts 3
[ $? -ne 0 ] && fail=1

hr; echo "[19b] Supabase target guard: local tooling and E2E refuse a hosted or production project by default (INV-SEC-053)."
node_test_floor 'supabase target guard (tooling)' scripts/supabase-target-guard.test.mjs 13
[ $? -ne 0 ] && fail=1
node_test_floor 'supabase target guard (E2E resolver and config)' apps/portal/e2e/supabase-target.check.ts 9
[ $? -ne 0 ] && fail=1

hr; echo "[20] Loop-graph orchestrator regression suite."
# The loop runner's resume, scope, evidence, and exclusive-lock behavior had 23
# tests but nothing required them. Gate the file and its minimum count so an
# emptied or partially disconnected suite cannot silently pass.
node_test_floor 'loop-graph regression tests' scripts/loop-graph/graph.test.mjs 27
[ $? -ne 0 ] && fail=1

hr; echo "[21] Web surfaces build from this tree and their real suites pass."
# The old include was rooted at src/tests/, so colocated tests under hooks/ and
# lib/ existed but no runner could see them. Compare Vitest's actual discovery
# to the filesystem inventory first; this fails if the include narrows again.
node scripts/test-portal-vitest-discovery.mjs --selftest && node scripts/test-portal-vitest-discovery.mjs
[ $? -ne 0 ] && fail=1

# INV-VERIFY-086 / ADR-005: joined signup screens and their cookie/CSRF transport.
pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 \
  src/lib/api/self-signup/client.test.ts \
  src/lib/api/self-signup/practice-person-client.test.ts \
  src/pages/signup/PracticePersonSignupPage.test.tsx \
  src/pages/signup/SelfSignupPage.test.tsx \
  src/components/onboarding/TrialStandingBanner.test.tsx \
  src/components/onboarding/CustomPlanStep.self-signup.test.tsx \
  src/tests/components/onboarding/CustomPlanStep.test.tsx \
  src/tests/components/onboarding/CustomPlanPriceSummary.test.tsx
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
# FR-011 outcome-copy gate begin (INV-TRUTH-028 / O-97-1).
node scripts/check-outcome-claims.mjs --selftest \
  && node scripts/check-outcome-claims.mjs
[ $? -ne 0 ] && fail=1
# FR-011 outcome-copy gate end.
node_test_floor 'FR-011 declared outcome-copy corpus and hostile mutations' \
  scripts/check-outcome-claims.test.mjs 60
[ $? -ne 0 ] && fail=1
node_test_floor 'FR-011 parser, split-claim and declared-corpus regressions' \
  scripts/check-outcome-claims-regressions.test.mjs 20
[ $? -ne 0 ] && fail=1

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

hr; echo "[22] Flutter workflow trigger and failure-propagation guards."
# This also runs in workflow-guard-tests.yml. Keep an independent invocation in
# the all-PR code-quality gate so deleting that workflow step cannot disconnect
# the guard from every required check at once. The selftest first proves each
# guard rejects its hostile fixture (INV-VERIFY-001) before the live tree runs.
bash scripts/test-flutter-workflow-guards.sh --selftest && bash scripts/test-flutter-workflow-guards.sh
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 Flutter workflow fixture' scripts/g62-flutter-workflow.test.mjs 1
[ $? -ne 0 ] && fail=1

hr; echo "[23] Shared TypeScript package typechecks and is consumed by the portal."
# A green orphan-package typecheck does not prove either web surface consumes
# the shared contract. Mutation tests keep this check fail-closed, then the live
# check requires both the authenticated API factory and RBAC bridge.
node_test_floor 'shared/portal consumption proof' scripts/check-shared-portal-consumption.test.mjs 6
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
node_test_floor 'lighthouse workflow proof' scripts/lighthouse-ci.test.mjs 14
[ $? -ne 0 ] && fail=1

hr; echo "[25] OpenAPI freshness guard behavior."
# Prove that the gate compares against a real export, including the historical
# false-green case where a stale spec received an unrelated incidental edit.
node_test_floor 'openapi freshness proof' scripts/check-openapi-freshness.test.mjs 4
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

hr; echo "[27] Generated Dart SDKs and the TypeScript operation projection match their declared canonical OpenAPI surfaces."
echo "     INV-CONTRACT-002: distinct OpenAPI wire properties must not collapse to one Dart member."
node_test_floor 'OpenAPI Dart member name collision proof' scripts/check-openapi-dart-name-collisions.test.mjs 15
[ $? -ne 0 ] && fail=1
node scripts/check-openapi-dart-name-collisions.mjs
[ $? -ne 0 ] && fail=1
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
node_test_floor 'legacy Dart SDK full-surface proof' packages/dart-sdk/tool/contract_surface.test.mjs 13
[ $? -ne 0 ] && fail=1
node_test_floor 'legacy Dart SDK formatter proof' packages/dart-sdk/tool/regenerate_contract_apis.test.mjs 4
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
node_test_floor 'shared TypeScript operation projection proof' scripts/shared-ts-projection.test.mjs 9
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

hr; echo "[28] Canonical backend verification receipt is fail-closed and current."
# INV-VERIFY-086: explicit joined signup registration complements canonical discovery.
pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath \
  src/auth/self-signup/signup-boundaries.spec.ts \
  src/auth/self-signup/signup-recovery.spec.ts \
  src/signup-integration/signup-ceremony-mount.spec.ts \
  src/auth/self-signup/signup.service.spec.ts \
  src/auth/self-signup/signup.store.spec.ts \
  src/school-signup/school-signup.spec.ts \
  src/school-signup/school-signup-persistence.spec.ts \
  src/school-signup/school-signup-trial.spec.ts \
  src/signup-safeguards/signup-budgets-progress.spec.ts \
  src/signup-safeguards/signup-continuation-reaper.spec.ts \
  src/signup-safeguards/signup-trial-postgres.spec.ts \
  src/tenancy-lifecycle/trial-lifecycle-state.spec.ts \
  src/tenancy-lifecycle/trial-lifecycle.service.spec.ts \
  src/tenancy-lifecycle/trial-lifecycle-storage.spec.ts \
  src/platform-pricing/platform-pricing.service.spec.ts \
  src/approver-grants/approver-grants.spec.ts \
  src/platform-payments/platform-payment-adapters.spec.ts \
  src/platform-payments/platform-payment-bindings.spec.ts \
  src/platform-payments/platform-payment-callback-boundary.spec.ts \
  src/platform-payments/platform-payment-postgres.spec.ts \
  src/platform-payments/platform-payment-separation.spec.ts \
  src/platform-payments/platform-payment-transport.spec.ts \
  src/platform-payments/platform-payment.service.spec.ts \
  src/signup-integration/signup-pre-school.spec.ts \
  src/signup-integration/signup-person-bff.http.spec.ts \
  src/signup-integration/signup-port-bindings.spec.ts \
  src/signup-integration/signup-school-handoff.spec.ts \
  src/school-standing/school-standing.spec.ts \
  src/export/export-read-only-standing.spec.ts \
  src/school-standing/read-only-write-census.spec.ts \
  src/school-standing/read-only-notices.spec.ts \
  src/queues/job-gate.standing.spec.ts \
  src/commercial-policies/commercial-policy.spec.ts \
  src/commercial-policies/commercial-policy-readers.spec.ts \
  src/school-standing/read-only-app-module.spec.ts \
  src/signup-integration/signup-approver-census.spec.ts \
  src/signup-integration/signup-safeguards.composition.spec.ts
[ $? -ne 0 ] && fail=1
pnpm --filter backend exec jest --config jest.repo-contract.config.js --maxWorkers=3 \
  --runTestsByPath src/school-signup/school-signup.persistence.repo-contract.test.ts
[ $? -ne 0 ] && fail=1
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
echo "     INV-SEC-143: machine-routes.http.spec.ts exercises the real AppModule global chain."
if [ ! -f backend/src/common/guards/machine-routes.http.spec.ts ]; then
  echo "FAIL: missing backend/src/common/guards/machine-routes.http.spec.ts (INV-SEC-143)"
  fail=1
fi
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
node_test_floor 'R122 verification wiring' scripts/r122-verification-wiring.test.mjs 58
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

hr; echo "[28b] ci-local-gates PASS receipt is fail-closed and bound to HEAD, tree and gate script."
echo "     INV-VERIFY-088: the receipt self-test runs here against a stub gates script, since the"
echo "     real gates cannot run inside themselves. Tier A consumes the real receipt via 'check'."
node_test_floor 'ci-local gates receipt fail-closed' scripts/ci-local-gates-receipt.test.mjs 8
[ $? -ne 0 ] && fail=1

hr; echo "[29] Portal CSP is singular, profile-driven, and not broadly widened (INV-SEC-002)."
node scripts/check-portal-csp.mjs --selftest && node scripts/check-portal-csp.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'self-host portal actual-input rejection regressions' \
  scripts/selfhost-portal-policy-inputs.test.mjs 27
[ $? -ne 0 ] && fail=1
node_test_floor 'portal CSP single layer and profile-driven target (INV-SEC-002)' \
  scripts/fr-010-portal-csp-single-layer.test.mjs 17
[ $? -ne 0 ] && fail=1
node_test_floor 'portal Vercel same-origin routing and header parity (INV-SEC-142)' \
  scripts/portal-vercel-routing.test.mjs 9
[ $? -ne 0 ] && fail=1

hr; echo "[30] Verification workflows are wired and fail closed."
python3 scripts/test-verification-workflow-guards.py --selftest
[ $? -ne 0 ] && fail=1
python3 scripts/test-verification-workflow-guards.py
[ $? -ne 0 ] && fail=1
python3 scripts/test-deploy-smoke-workflows.py --selftest && python3 scripts/test-deploy-smoke-workflows.py
[ $? -ne 0 ] && fail=1
node_test_floor 'G6.2 deploy smoke fixture' scripts/g62-deploy-smoke.test.mjs 1
[ $? -ne 0 ] && fail=1
python3 scripts/test-security-workflow-guards.py --selftest && python3 scripts/test-security-workflow-guards.py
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

hr; echo "[32] Portal full Chromium E2E executes against a fresh production build."
# INV-SEC-250/251: isolated real-browser navigation/custody proof needs no stack.
pnpm --filter @brightpath/portal exec playwright test \
  apps/portal/e2e/portal-session-custody.spec.ts \
  --config playwright.session.config.ts --workers=2 --fail-on-flaky-tests
[ $? -ne 0 ] && fail=1
# R106: the auth-bypass loop in apps/portal/e2e/security.spec.ts did
# `if (!response) continue` when the API was unreachable, so all four probes
# skipped their expect() and Playwright reported PASS — on the production
# deploy path. Retain that mutation-sensitive contract check, then run the
# complete default-discovery Chromium suite. API- and credential-backed probes are
# deliberately given no live service or secrets and may skip only with the
# verifier's exact NOT VERIFIED allocation. The PWA case likewise runs here
# but is NOT VERIFIED because gate [40] separately rebuilds with PWA enabled
# and requires its offline proof (INV-VERIFY-008). Security's 14 local passes
# and seven live-API skips remain identity-bound inside the full report.
node_test_floor 'portal security E2E assertion contract' \
  apps/portal/e2e/security-spec-assertions.check.ts 9
[ $? -ne 0 ] && fail=1
node_test_floor 'portal full E2E JSON report contract' \
  scripts/verify-portal-security-report.test.mjs 21
[ $? -ne 0 ] && fail=1

PORTAL_SECURITY_BUILD_OUT=$(env \
  CI=true \
  NODE_ENV=production \
  NO_COLOR=1 \
  FORCE_COLOR=0 \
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
  pnpm --filter @brightpath/portal build 2>&1 &&
  env -i PATH="$PATH" HOME="$HOME" NODE_OPTIONS=--max-old-space-size=8192 \
    pnpm --filter @brightpath/portal exec vite build \
      --config e2e/fixtures/selfhost-styles/vite.config.ts 2>&1)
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
SELF_MOCK_COUNTS=$(printf '%s\n' "$SELF_MOCK_TEST_OUT" | node scripts/lib/node-test-count.mjs --parse)
SELF_MOCK_PARSE=$?
read -r SELF_MOCK_TESTS SELF_MOCK_PASSES SELF_MOCK_FAILS _ <<SELF_MOCK_EOF
$SELF_MOCK_COUNTS
SELF_MOCK_EOF
SELF_MOCK_TESTS=${SELF_MOCK_TESTS:-0}
SELF_MOCK_PASSES=${SELF_MOCK_PASSES:-0}
SELF_MOCK_FAILS=${SELF_MOCK_FAILS:-0}
if [ "$SELF_MOCK_TEST_STATUS" -ne 0 ] || [ "$SELF_MOCK_PARSE" -ne 0 ] \
    || [ "$SELF_MOCK_TESTS" -lt 18 ] \
    || [ "$SELF_MOCK_PASSES" -ne "$SELF_MOCK_TESTS" ] || [ "$SELF_MOCK_FAILS" -ne 0 ]; then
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

# INV-MONEY-063 / SEC-045 and SEC-046: ledger-allocated invoice lifecycle and reads.
(cd backend && npx jest --runTestsByPath \
  src/finance/ledger-settled-invoice.SEC-045-046.http.spec.ts \
  src/finance/invoice-ledger-projection.SEC-045-046.pglite.spec.ts --maxWorkers=2)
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
# INV-VERIFY-062: tool proofs run even when the Flutter SDK is unavailable.
PYTHONPATH="$PWD/apps/flutter/tool" python_test_floor 'ADR-012 network driver and runner refusal proofs' 21 apps/flutter/tool/test_adr012_network_driver.py
[ $? -ne 0 ] && fail=1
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

hr; echo "[41] Spec-driven development: every rule is a clause, every gate"
node --test scripts/unsaved-input-spec-literal.test.mjs
[ $? -ne 0 ] && fail=1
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
# INV-SEC-257/259: the shipped native allowlist and source census stay joined.
node_test_floor 'Flutter release-call census proof' scripts/check-flutter-release-calls.test.mjs 8
[ $? -ne 0 ] && fail=1
node scripts/check-flutter-release-calls.mjs --check
[ $? -ne 0 ] && fail=1
node_test_floor 'BFF owner-decision env contract' scripts/check-bff-config-contract.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'masterpiece lifecycle hostile fixtures' scripts/check-masterpiece-lifecycle.test.mjs 34
[ $? -ne 0 ] && fail=1
node scripts/check-spec-traceability.mjs --selftest && node scripts/check-spec-traceability.mjs && \
  node scripts/check-masterpiece-lifecycle.mjs --selftest && node scripts/check-masterpiece-lifecycle.mjs && \
  node scripts/check-release-authority-readiness.mjs --selftest && \
  node scripts/check-release-authority-readiness.mjs && \
  python_test_floor 'blueprint reconciliation mutation proofs' 24 \
    scripts/masterpiece/test_blueprint_reconciliation.py && \
  python_test_floor 'detector execution contract proofs' 136 \
    scripts/masterpiece/test_detector_contract.py && \
  python3 scripts/masterpiece/build_blueprint_task_catalog.py --selftest && \
  python3 scripts/masterpiece/build_blueprint_task_catalog.py --root . --check && \
  python3 scripts/masterpiece/blueprint_reconciliation.py --root . --structure
[ $? -ne 0 ] && fail=1

node_test_floor 'G6.2 Blueprint fixtures' scripts/g62-blueprint.test.mjs 2
[ $? -ne 0 ] && fail=1

# INV-VERIFY-221 / 222 / 223 (tooling debts, 2026-12-18): a pinned-output tool never writes by default,
# every path the instruction files cite is tracked, and node TAP counts have one parser.
node_test_floor 'pinned reconciliation tool refuses an implicit write (INV-VERIFY-221)' scripts/reconcile-cli.test.mjs 9
[ $? -ne 0 ] && fail=1
node_test_floor 'CLAUDE.md and AGENTS.md cite only tracked paths (INV-VERIFY-222)' scripts/check-instruction-paths.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'one canonical node TAP count parser and its census (INV-VERIFY-223)' scripts/lib/node-test-count.test.mjs 7
[ $? -ne 0 ] && fail=1

# INV-VERIFY-003: totals are derived from row identities, not a handwritten aggregate.
python_test_floor 'V1 preflight totals reporting proofs' 8 docs/release/preflight_totals.py
[ $? -ne 0 ] && fail=1

# INV-VERIFY-174: the K14 subset reconciliation outputs the PROFILE-R2 receipt pins
# equal what reconcile.py derives from their current inputs (CHECK OK, no write).
node_test_floor 'K14 subset reconciliation outputs are fresh' scripts/k14-reconciliation-freshness.test.mjs 3
[ $? -ne 0 ] && fail=1

# INV-VERIFY-211: the FIRST_SCHOOL_PORTAL_V1 / PROFILE-R2 FULL_SCOPE count sentences equal the register-derived counts.
node_test_floor 'profile register count sentences match the register' scripts/profile-register-counts.test.mjs 4
[ $? -ne 0 ] && fail=1

# INV-VERIFY-212: the generated PROFILE-R2 per-ID traceability file equals what its inputs derive.
node_test_floor 'PROFILE-R2 per-ID traceability is generated and fresh' scripts/profile-r2-per-id-traceability.test.mjs 3
[ $? -ne 0 ] && fail=1

# INV-VERIFY-175 (preflight G1.5): no unmarked stale client-access / role-authority example in editable docs.
node_test_floor 'G1.5 stale-example checker and its refusals' scripts/g1-5-stale-examples.test.mjs 7
[ $? -ne 0 ] && fail=1

# INV-VERIFY-215: the V1 completion record agrees with the checklist, the evidence
# inventory, the dated row record and the per-row classification, and its V1
# first-school fact anchors hold at the checked head.
node_test_floor 'V1 preflight completion record agreement proofs' scripts/check-v1-preflight-completion.test.mjs 10 && \
  node scripts/check-v1-preflight-completion.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[42] DTO validation bounds fit the columns they ultimately write."
echo "     INV-CONTRACT-007: @Max, @MaxLength and bounded numeric regexes"
echo "     are useful only when the accepted value fits the destination; a"
echo "     database overflow turns an actionable field-level 400 into a 500."
echo "     The explicit binding ratchet fails closed when either end moves."
node scripts/check-dto-column-bounds.mjs --selftest && node scripts/check-dto-column-bounds.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[43] Shipped code may depend only on the applied database schema."
echo "     INV-CONTRACT-008 / INV-CONTRACT-031 / INV-VERIFY-011 / INV-VERIFY-023: literal/indirect RPC,"
echo "     raw-SQL custom-function/table, Prisma delegate/column references resolve against"
echo "     APPLIED DDL with qualifier-independent parsers. Pending test doubles"
echo "     are labelled as undeployed; every known blocker is ratcheted."
node scripts/check-applied-schema-deps.mjs --selftest && node scripts/check-applied-schema-deps.mjs
[ $? -ne 0 ] && fail=1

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

hr; echo "[45] Supabase edge writes must inspect the resolved error result."
echo "     INV-CONC-003: supabase-js resolves failed writes as { error }; it"
echo "     does not throw. The detector walks every deployable edge source,"
echo "     fails closed on a shrunken corpus, and is ratcheted at zero."
node scripts/scan-edge-unchecked-writes.mjs --selftest
[ $? -ne 0 ] && fail=1
node_test_floor 'edge unchecked-write detector proof' scripts/scan-edge-unchecked-writes.test.mjs 26
[ $? -ne 0 ] && fail=1
node scripts/scan-edge-unchecked-writes.mjs
[ $? -ne 0 ] && fail=1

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
node_test_floor 'masterpiece frozen-runner mutation proof' scripts/masterpiece/run-round.test.mjs 54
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

hr; echo "[51] Exhaustive pagers have a throwing materialisation ceiling."
echo "     INV-TRUTH-006: completing a capped read may not trade a wrong answer"
echo "     for an outage or a silent truncation. Every accumulating pager is"
echo "     classified, corpus-floored, mutation-proven, and ratcheted."
node scripts/scan-unbounded-materialization.mjs --selftest && node scripts/scan-unbounded-materialization.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[52] Supabase-js and nested Prisma reads use only applied schema."
echo "     INV-CONTRACT-008: gate [43] covers RPCs/top-level Prisma/raw SQL; this"
echo "     complementary resolver covers PostgREST chains and relation includes."
node scripts/scan-unapplied-schema-deps.mjs --selftest && node scripts/scan-unapplied-schema-deps.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[53] Published query filters survive the global validation pipe."
echo "     INV-CONTRACT-009: OpenAPI and @ApiQuery keys must be whitelisted by"
echo "     the complete query DTO, while genuinely unknown keys stay rejected."
node scripts/scan-query-contract-drift.mjs --selftest && node scripts/scan-query-contract-drift.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[54] Every client-input binding is runtime validated."
echo "     INV-SEC-008: emitted Nest metatypes, validating pipes, the global"
echo "     ValidationPipe, and OpenAPI request bodies must agree end to end."
echo "     INV-CONTRACT-038: a client scalar is validated by a DTO at the boundary;"
echo "     the gate sees the binding only, not the DTO rules: the controller and"
echo "     helpers specs run under npm test; the integration spec runs only in"
echo "     .github/workflows/backend-deploy.yml, not in this script."
node scripts/check-endpoint-dto-binding.mjs --selftest && node scripts/check-endpoint-dto-binding.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[55] Database schema and privilege changes execute only as migrations."
echo "     INV-CONTRACT-013: repository utilities cannot transmit arbitrary SQL"
echo "     or apply direct DDL outside the reviewed, ordered migration ledger."
node_test_floor 'migration-only DDL guard regression suite' scripts/check-migration-only-ddl.test.mjs 12
[ $? -ne 0 ] && fail=1
node scripts/check-migration-only-ddl.mjs --selftest && node scripts/check-migration-only-ddl.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[56] Structured success responses publish concrete OpenAPI schemas."
echo "     INV-CONTRACT-023: a generated client cannot consume description-only"
echo "     2xx metadata as the object, array, or page the server actually emits."
node_test_floor 'OpenAPI response-schema shrink-only maintenance path' \
  scripts/check-openapi-response-schemas.test.mjs 5
[ $? -ne 0 ] && fail=1
node scripts/check-openapi-response-schemas.mjs --selftest \
  && node scripts/check-openapi-response-schemas.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[57] Ratchet maintenance can only tighten reviewed debt."
echo "     INV-VERIFY-038: missing/malformed baselines, growth, identity swaps,"
echo "     cross-counter subsidies, stale concurrent writers, and equality writes"
echo "     all fail closed; every maintenance-capable script is registered."
node_test_floor 'shared shrink-only ratchet mutation proof' \
  scripts/shrink-only-ratchet.test.mjs 17
[ $? -ne 0 ] && fail=1
node_test_floor 'ratchet bootstrap proposal read-only proof' \
  scripts/ratchet-bootstrap-proposals.test.mjs 5
[ $? -ne 0 ] && fail=1
node scripts/check-ratchet-maintenance-policy.mjs --selftest \
  && node scripts/check-ratchet-maintenance-policy.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[59] Portal promises are awaited, handled, or voided."
echo "     INV-TRUTH-027: an unhandled rejection in apps/portal is a silent UI"
echo "     failure. no-floating-promises/no-misused-promises debt is a"
echo "     shrink-only fingerprint multiset; a fixed site cannot pay for a new one."
node scripts/portal-floating-promises-ratchet.mjs --selftest \
  && node scripts/portal-floating-promises-ratchet.mjs
[ $? -ne 0 ] && fail=1
hr; echo "[62] Every public table created by a migration enables RLS and a policy."
echo "     INV-TENANCY-010: replaying supabase/migrations in order, each public"
echo "     table needs ENABLE ROW LEVEL SECURITY, a CREATE POLICY, and a tenant_id"
echo "     column or a reasoned entry in the closed control-plane catalogue."
node_test_floor 'migration RLS lint mutation proof' scripts/check-migration-rls.test.mjs 71
[ $? -ne 0 ] && fail=1
node scripts/check-migration-rls.mjs --selftest && node scripts/check-migration-rls.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[63] The published API stays backward compatible with the released snapshot."
echo "     INV-CONTRACT-032: removed operations/2xx fields, new required inputs,"
echo "     narrowed enums and changed types are refused unless reviewed."
node scripts/check-openapi-breaking.mjs --selftest \
  && node scripts/check-openapi-breaking.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'OpenAPI breaking-change mutation proof' scripts/check-openapi-breaking.test.mjs 18
[ $? -ne 0 ] && fail=1

hr; echo "[64] No merge-conflict markers in tracked or working-tree text files."
echo "     INV-VERIFY-059: a start/separator/end marker triple fails the build."
node scripts/check-conflict-markers.mjs --selftest \
  && node scripts/check-conflict-markers.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'conflict-marker gate mutation proof' scripts/check-conflict-markers.test.mjs 11
[ $? -ne 0 ] && fail=1

hr; echo "[35] Every tree-walking gate asserts it scanned something."
# Enforced mechanically because fixing it by sweep failed three times: gates
# 1/2/4, then 3 + the backend ratchet, then 5/10/16 — each pass covered the
# reported instances rather than all of them. A find/grep over a missing tree
# returns nothing, and nothing found reads as nothing wrong.
node scripts/check-gate-floors.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-gate-floors.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[60] Migrations rebuild the schema from empty and match Prisma (INV-DATA-001)."
# INV-DATA-001: host-only proofs replay the committed chain, outside backend's mount.
node docs/evidence/signup-person-registration-persistence-20261222.mjs
[ $? -ne 0 ] && fail=1
node --import tsx backend/src/signup-safeguards/signup-chain-proof.mjs
[ $? -ne 0 ] && fail=1
node --import tsx backend/src/commercial-policies/commercial-policy-chain-proof.mjs
[ $? -ne 0 ] && fail=1
node --import tsx --test --test-concurrency=1 docs/evidence/trial-lifecycle-persistence-20261222.test.mjs
[ $? -ne 0 ] && fail=1
node --import tsx --test --test-concurrency=1 docs/evidence/platform-price-list-persistence.test.mjs
[ $? -ne 0 ] && fail=1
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
node_test_floor 'isolated PostgreSQL migration replay admission and result guards' scripts/migration-replay-postgres.test.mjs 9
[ $? -ne 0 ] && fail=1
# INV-DATA-001/012: run the real migration-class suite through its owning PG17
# runner, not bare node --test; unavailable Docker or any skipped case fails.
node_test_floor 'real PostgreSQL migration classes and populated recovery' scripts/migration-class.postgres.test.mjs 9
[ $? -ne 0 ] && fail=1
# Then the real replay. Needs a running Docker daemon + backend deps. A dead daemon
# exits 2 and FAILS the gate: an empty replay log must never read as green. Leaves
# the local stack stopped.
bash scripts/check-migration-replay.sh --selftest
[ $? -ne 0 ] && fail=1

hr; echo "[65] Runner placement and local-runner routing hold for every workflow."
echo "     INV-VERIFY-050: the runner-placement rule fails a workflow that"
echo "     walks zero jobs (floor 1), so an emptied workflow proves nothing."
echo "     INV-VERIFY-050: every non-privileged pull_request job routes through"
echo "     vars.BP_LINUX_RUNNER; hosted exemptions are a closed, reasoned list."
node_test_floor 'privileged runner-placement rule zero-job floor and local-runner routing' \
  scripts/privileged-runner-rule.test.mjs 54
[ $? -ne 0 ] && fail=1
node_test_floor 'non-root runner Chromium dependencies and workflow step class' \
  scripts/ci/install-playwright-chromium.test.mjs 16
[ $? -ne 0 ] && fail=1
echo "     INV-VERIFY-050: the runner image or the Local gates job provides every tool the"
echo "     gate preflight demands (derived by running the preflight), at the pinned versions."
node_test_floor 'runner image provides every preflight-demanded gate tool' \
  scripts/ci/runner-image-gate-tools.test.mjs 7
[ $? -ne 0 ] && fail=1
node_test_floor 'governance bootstrap source and required-context hostile cases' \
  scripts/check-governance-bootstrap-source.test.mjs 34
[ $? -ne 0 ] && fail=1
node_test_floor 'agent and runner permission inventory current with hostile declarations refused' \
  scripts/agent-runner-permissions.test.mjs 20
[ $? -ne 0 ] && fail=1
node scripts/check-governance-bootstrap-source.mjs --selftest
[ $? -ne 0 ] && fail=1
node scripts/check-governance-bootstrap-source.mjs
[ $? -ne 0 ] && fail=1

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
node_test_floor 'G2.2 retained build receipt' scripts/backend-build-receipt.test.mjs 27
[ $? -ne 0 ] && fail=1

hr; echo "[69] Migration versions are unique, names are YYYYMMDDHHMMSS_snake.sql, and new migrations sort after the merge base (INV-DATA-005)."
node_test_floor 'migration-order gate rules and fail-closed fixtures' \
  scripts/check-migration-order.test.mjs 20
[ $? -ne 0 ] && fail=1
mo_base=$(bash scripts/check-migration-order-ci.sh) || fail=1
node scripts/check-migration-order.mjs --selftest && node scripts/check-migration-order.mjs ${mo_base:+--base "$mo_base"}
[ $? -ne 0 ] && fail=1

hr; echo "[67] Every path a product declaration names resolves at HEAD (INV-VERIFY-083)."
echo "     A PR that deletes or renames a file must not leave a product task or"
echo "     boundary naming it: a stale declaration would be found later, far from"
echo "     the cause. Read paths must be tracked at HEAD; write paths need a HEAD"
echo "     parent directory. The working tree is never consulted."
python3 scripts/check-declared-paths-exist.py --selftest && python3 scripts/check-declared-paths-exist.py
[ $? -ne 0 ] && fail=1
python_test_floor 'declared-path gate mutation proofs' 17 scripts/masterpiece/test_declared_paths_exist.py
[ $? -ne 0 ] && fail=1

hr; echo "[68] Third-party source text never enters the repository's documents."
echo "     INV-STRUCT-011: external reference sources stay outside the tree."
echo "     BrightPath requirements use its own words, never the source"
echo "     statement, grep output, fenced source block or UI string at that line."
echo "     PR #343 carried ten such lines inside its evidence JSON while stating"
echo "     none existed. Hashed reference names fail in tracked text and paths."
echo "     Floor: MIN_FILES tracked Markdown files, or the scan fails."
node_test_floor 'third-party source-text detector mutation proof' \
  scripts/check-third-party-source-text.test.mjs 19
[ $? -ne 0 ] && fail=1
node scripts/check-third-party-source-text.mjs --selftest \
  && node scripts/check-third-party-source-text.mjs
[ $? -ne 0 ] && fail=1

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

# INV-VERIFY-161: prove the same-intent read-back crosses the HTTP cache and
# role evidence rejects success/changed state. The browser test is a LOCAL
# fixture transport proof; it must never be reported as staging authorization.
node_test_floor 'list A domain-intent replay transport and wiring' \
  apps/portal/e2e/enrolment-http-replay.check.ts 2
[ $? -ne 0 ] && fail=1
node_test_floor 'list A backend-refusal evidence and actual portal browser transport' \
  apps/portal/e2e/role-boundary-evidence.check.ts 3
[ $? -ne 0 ] && fail=1

hr; echo "[71] Self-host deploy tests run, and the set they run is non-empty (INV-VERIFY-086)."
SELFHOST_PORTAL_BUILD_OUT=$(env CI=true NODE_ENV=production NO_COLOR=1 FORCE_COLOR=0 \
  VITE_API_BASE_URL=http://127.0.0.1:1/api/v1 \
  VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbG...ting \
  VITE_SUPABASE_PROJECT_ID=test-project VITE_SENTRY_DSN= VITE_POSTHOG_KEY= \
  VITE_RECAPTCHA_SITE_PUBLIC_KEY= VITE_ENABLE_ANALYTICS=false VITE_ENABLE_PWA=false \
  VITE_ENV=production VITE_SANDBOX=1 pnpm --filter @brightpath/portal build 2>&1)
SELFHOST_PORTAL_BUILD_STATUS=$?
if [ "$SELFHOST_PORTAL_BUILD_STATUS" -ne 0 ]; then
  echo "FAIL: self-host portal production build (exit $SELFHOST_PORTAL_BUILD_STATUS)"
  printf '%s\n' "$SELFHOST_PORTAL_BUILD_OUT"
  fail=1
else
  # These policy trials have a separate Playwright config, not gate [32]'s
  # credential-free portal inventory. Neither lane may silently omit them.
  SELFHOST_BROWSER_REPORT=$(mktemp "${TMPDIR:-/tmp}/bp-job-selfhost-browser.XXXXXX")
  SELFHOST_BROWSER_OUT=$(env PLAYWRIGHT_JSON_OUTPUT_FILE="$SELFHOST_BROWSER_REPORT" \
    pnpm --filter @brightpath/portal exec playwright test \
      --config playwright.selfhost.config.ts --workers=2 --reporter=json --fail-on-flaky-tests 2>&1)
  SELFHOST_BROWSER_STATUS=$?
  SELFHOST_BROWSER_VERIFY_OUT=$(node --input-type=module - "$SELFHOST_BROWSER_REPORT" <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
assert.deepEqual(report.errors, []);
assert.equal(report.config.forbidOnly, true);
assert.equal(report.config.failOnFlakyTests, true);
assert.equal(report.stats.expected, 12);
for (const name of ['unexpected', 'flaky', 'skipped']) assert.equal(report.stats[name], 0);
const specs = [];
function walk(suite) {
  specs.push(...(suite.specs ?? []));
  for (const child of suite.suites ?? []) walk(child);
}
for (const suite of report.suites) walk(suite);
assert.equal(specs.length, 12);
for (const spec of specs) {
  assert.equal(spec.file, 'selfhost-headers.spec.ts');
  assert.equal(spec.ok, true);
  assert.equal(spec.tests.length, 1);
  const test = spec.tests[0];
  assert.equal(test.status, 'expected');
  assert.equal(test.expectedStatus, 'passed');
  assert.equal(test.results.length, 1);
  assert.equal(test.results[0].retry, 0);
  assert.equal(test.results[0].status, 'passed');
  assert.deepEqual(test.results[0].errors, []);
}
console.log('PASS: self-host browser policy trials (12/12 passed, no skips or retries)');
JS
  )
  SELFHOST_BROWSER_VERIFY_STATUS=$?
  rm -f -- "$SELFHOST_BROWSER_REPORT"
  if [ "$SELFHOST_BROWSER_STATUS" -ne 0 ] || [ "$SELFHOST_BROWSER_VERIFY_STATUS" -ne 0 ]; then
    echo "FAIL: self-host browser policy trials (Playwright exit $SELFHOST_BROWSER_STATUS, verifier exit $SELFHOST_BROWSER_VERIFY_STATUS)"
    printf '%s\n' "$SELFHOST_BROWSER_OUT" "$SELFHOST_BROWSER_VERIFY_OUT"
    fail=1
  else
    printf '%s\n' "$SELFHOST_BROWSER_VERIFY_OUT"
  fi
fi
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
    deploy/selfhost/tests/asymmetric-jwt.test.mjs) ;; # P5 signer and service-key contract, floor below
    deploy/selfhost/tests/public-jwks.test.mjs) ;; # P5b real public proxy and built verifier, floor below
    deploy/selfhost/tests/staging-release-root.test.mjs) ;; # INV-AUTHZ-045, floor below
    deploy/selfhost/tests/envoy-query-apikey.test.mjs) ;; # run by regression.sh (test_envoy_query_apikey_linear)
    deploy/selfhost/tests/synthetic-seed.test.mjs) ;; # run by regression.sh (test_synthetic_seed_contract)
    deploy/selfhost/tests/web-session-client.test.mjs) ;; # INV-SEC-217 rotation contract, floor below
    deploy/selfhost/tests/first-school-onboarding.test.mjs) ;; # INV-AUTHZ-170 setup ceremony, floor below
    deploy/selfhost/tests/seed-bound-invitation.test.mjs) ;; # INV-SEC-268 per-invitation wire binding, floor below
    deploy/selfhost/tests/seed-platform-grantee.test.mjs) ;; # INV-AUTHZ-174 tenant-less platform fixture, floor below
    deploy/selfhost/tests/list-a-capacity.test.mjs) ;; # INV-VERIFY-086 retained capacity and headroom, floor below
    deploy/selfhost/tests/fixture-client-contracts.test.mjs) ;; # INV-SEC-268 server-derived bound step-up for every fixture client, floor below
    deploy/selfhost/tests/setup-grant-contract.test.mjs) ;; # INV-AUTHZ-170 setup neutral; accept checks the grant-holder outcome, floor below
    deploy/selfhost/tests/release-authority-preflight.test.mjs) ;; # ADR-007 RELEASE-AUTH-AC-012, floor below
    deploy/selfhost/tests/backup-restore.test.mjs) ;; # P6 restore proof, disposable db container below
    deploy/selfhost/tests/restore-drill-prefix.test.mjs) ;; # INV-VERIFY-086 drill container stays in the caller's project, floor below
    deploy/selfhost/tests/edge-functions-profile.test.mjs) ;; # optional edge runtime profile, floor below
    deploy/selfhost/tests/image-pins.test.mjs) ;; # F02 immutable inputs and source-discovery regressions, floor below
    deploy/selfhost/tests/publication-driver.test.mjs) ;; # INV-SEC-265 served publication practice, floor below
    deploy/selfhost/tests/practice-school.test.mjs) ;; # INV-SEC-265 post-provision SCHOOL signing, floor below
    deploy/selfhost/tests/practice-password.test.mjs) ;; # INV-VERIFY-086 backend-policy-compliant practice passwords, floor below
    deploy/selfhost/tests/practice-runbook-commands.test.mjs) ;; # INV-VERIFY-086 runbook/README practice commands match their code, floor below
    deploy/selfhost/tests/first-school-smoke.test.mjs) ;; # INV-VERIFY-086 first-school runbook smoke client, floor below
    deploy/selfhost/tests/first-school-handoff.test.mjs) ;; # INV-VERIFY-086 step-14 TLS handoff and ledger, floor below
    deploy/selfhost/tests/custodian-run.test.mjs) ;; # INV-SEC-266 memory-only custodian, floor below
    deploy/selfhost/tests/file-bucket-bootstrap.test.mjs) ;; # INV-STORAGE-030, floor below
    deploy/selfhost/tests/provider-edge.test.mjs) ;; # INV-SEC-146, floor below
    deploy/selfhost/tests/provider-edge-budget.test.mjs) ;; # INV-SEC-123 SEC-122, floor below
    deploy/selfhost/tests/provider-session-logout.test.mjs) ;; # INV-SEC-146, floor below
    deploy/selfhost/tests/provider-account-limiter.test.mjs) ;; # INV-SEC-196, gate [98]
    *) echo "FAIL: $selfhost_f is not run by gate [71]; add it with its literal path."; fail=1 ;;
  esac
done
node_test_floor 'self-host crontab example contract' deploy/selfhost/tests/crontab-example.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'seed and journey clients adopt session rotation (INV-SEC-217)' deploy/selfhost/tests/web-session-client.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'first-school invitation setup ceremony (INV-AUTHZ-170, INV-AUTHZ-322)' deploy/selfhost/tests/first-school-onboarding.test.mjs 7
[ $? -ne 0 ] && fail=1
node_test_floor 'seed invitation step-up matches server (INV-SEC-268)' deploy/selfhost/tests/seed-bound-invitation.test.mjs 6
[ $? -ne 0 ] && fail=1
node_test_floor 'platform grantee is separate and tenant-less (INV-AUTHZ-174)' deploy/selfhost/tests/seed-platform-grantee.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'list-A retained capacity and headroom (INV-VERIFY-086)' deploy/selfhost/tests/list-a-capacity.test.mjs 10
[ $? -ne 0 ] && fail=1
node_test_floor 'fixture/seed/proof clients send every server-derived bound step-up (INV-SEC-268)' deploy/selfhost/tests/fixture-client-contracts.test.mjs 8
[ $? -ne 0 ] && fail=1
node_test_floor 'setup/complete neutral; portal always accepts, only ALREADY_ACCEPTED proceeds (INV-AUTHZ-170)' deploy/selfhost/tests/setup-grant-contract.test.mjs 6
[ $? -ne 0 ] && fail=1
node_test_floor 'self-host asymmetric signer and internal service-key verification (INV-SEC-104, P5)' deploy/selfhost/tests/asymmetric-jwt.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'self-host public JWKS, provider ES256 and built verifier (INV-SEC-026, INV-SEC-104, INV-SEC-146)' deploy/selfhost/tests/public-jwks.test.mjs 6
[ $? -ne 0 ] && fail=1
node_test_floor 'self-host backend env pass-through (INV-VERIFY-095)' deploy/selfhost/tests/backend-env-passthrough.test.mjs 10
[ $? -ne 0 ] && fail=1
node_test_floor 'staging release root generator (INV-AUTHZ-045)' deploy/selfhost/tests/staging-release-root.test.mjs 9
[ $? -ne 0 ] && fail=1
node_test_floor 'release-authority read-only preflight refuses without boot material (ADR-007 AC-012)' deploy/selfhost/tests/release-authority-preflight.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'optional edge runtime profile: off by default, internal network only, pinned, read-only' deploy/selfhost/tests/edge-functions-profile.test.mjs 6
[ $? -ne 0 ] && fail=1
node_test_floor 'self-host immutable image pins and source discovery' deploy/selfhost/tests/image-pins.test.mjs 10
[ $? -ne 0 ] && fail=1
node_test_floor 'served publication practice (INV-SEC-265)' deploy/selfhost/tests/publication-driver.test.mjs 17
[ $? -ne 0 ] && fail=1
node_test_floor 'post-provision SCHOOL profile signing through the practice school CLI (INV-SEC-265)' deploy/selfhost/tests/practice-school.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'practice generators satisfy backend password policy (INV-VERIFY-086)' deploy/selfhost/tests/practice-password.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'first-school runbook smoke client: exact refusals, readback, no secrets (INV-VERIFY-086)' deploy/selfhost/tests/first-school-smoke.test.mjs 16
[ $? -ne 0 ] && fail=1
node_test_floor 'first-school smoke handoff: stack CA, provisioned inputs, STEP14 ledger (INV-VERIFY-086)' deploy/selfhost/tests/first-school-handoff.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'restore drill container prefix stays inside the caller project (INV-VERIFY-086)' deploy/selfhost/tests/restore-drill-prefix.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'practice runbook and README commands match their code (INV-VERIFY-086)' deploy/selfhost/tests/practice-runbook-commands.test.mjs 9
[ $? -ne 0 ] && fail=1
node_test_floor 'memory-only practice custodian (INV-SEC-266)' deploy/selfhost/tests/custodian-run.test.mjs 15
[ $? -ne 0 ] && fail=1
# INV-VERIFY-086: practice providers and two-school driver never count a fake as served evidence.
node_test_floor 'practice Stripe simulator' deploy/selfhost/practice/simulators/stripe.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'practice M-Pesa simulator' deploy/selfhost/practice/simulators/mpesa.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'practice email capture' deploy/selfhost/practice/simulators/email.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'practice SMS sink' deploy/selfhost/practice/simulators/sms.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'practice simulator runtime custody' deploy/selfhost/practice/simulators/runtime.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'two-school practice journey' deploy/selfhost/practice/two-school/journey.test.mjs 31
[ $? -ne 0 ] && fail=1
node_test_floor 'joined signup persistence and simulator handoffs' deploy/selfhost/practice/signup-integration/journey.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'served practice signup runtime (INV-AUTHZ-553, INV-AUTHZ-554, INV-AUTHZ-561, INV-AUTHZ-562)' deploy/selfhost/practice/signup-integration/served-journey.test.mjs 11
[ $? -ne 0 ] && fail=1
node deploy/selfhost/practice/simulators/mutation-proof.mjs
[ $? -ne 0 ] && fail=1
node deploy/selfhost/practice/two-school/mutation-proof.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'runtime package-manager exclusion (INV-SEC-264)' scripts/runtime-toolchain.test.mjs 19
[ $? -ne 0 ] && fail=1
node_test_floor 'private bucket bootstrap and portable data preflight (INV-STORAGE-030, INV-STORAGE-050)' deploy/selfhost/tests/file-bucket-bootstrap.test.mjs 25
[ $? -ne 0 ] && fail=1
node scripts/run-file-bucket-bootstrap-proof.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'provider edge public routing, origin and provider settings (INV-SEC-146)' deploy/selfhost/tests/provider-edge.test.mjs 7
[ $? -ne 0 ] && fail=1
node_test_floor 'provider edge budget charges every scope or none (INV-SEC-123, SEC-122)' deploy/selfhost/tests/provider-edge-budget.test.mjs 6
[ $? -ne 0 ] && fail=1
node_test_floor 'provider-only logout and password policy (INV-SEC-146)' deploy/selfhost/tests/provider-session-logout.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'public proxy case-boundary census (INV-SEC-231)' scripts/selfhost-proxy-case.test.mjs 5
[ $? -ne 0 ] && fail=1
node_test_floor 'public proxy hostile HTTP and preservation (SEC-088, SEC-058, SEC-060, SEC-063)' scripts/selfhost-proxy-surface.test.mjs 4
[ $? -ne 0 ] && fail=1
node_test_floor 'bounded provider auth outside-in probe parser (INV-SEC-146)' scripts/probe-provider-auth.test.mjs 6
[ $? -ne 0 ] && fail=1
# The backup -> fresh-restore proof needs a database container and SKIPS without one; a skip is
# not an executed test (INV-VERIFY-086). The runner owns a disposable container of the pinned
# self-host db image and removes exactly that container. INV-STORAGE-050 also proves both Storage
# mount forms and named-volume xattrs. Floor 3, every test passing, none skipped.
selfhost_backup_out=$(bash scripts/run-selfhost-backup-restore-proof.sh deploy/selfhost/tests/backup-restore.test.mjs 2>&1)
selfhost_backup_status=$?
selfhost_backup_counts=$(printf '%s\n' "$selfhost_backup_out" | node scripts/lib/node-test-count.mjs --parse)
selfhost_backup_parse=$?
read -r selfhost_backup_tests selfhost_backup_pass selfhost_backup_fail _ <<SELFHOST_BACKUP_EOF
$selfhost_backup_counts
SELFHOST_BACKUP_EOF
selfhost_backup_tests=${selfhost_backup_tests:-0}; selfhost_backup_pass=${selfhost_backup_pass:-0}; selfhost_backup_fail=${selfhost_backup_fail:-0}
if [ "$selfhost_backup_status" -ne 0 ] || [ "$selfhost_backup_parse" -ne 0 ] || [ "$selfhost_backup_tests" -lt 3 ] \
    || [ "$selfhost_backup_pass" -ne "$selfhost_backup_tests" ] || [ "$selfhost_backup_fail" -ne 0 ]; then
  echo "FAIL: self-host backup/restore proof (exit $selfhost_backup_status, $selfhost_backup_pass/$selfhost_backup_tests, floor 3):"
  printf '%s\n' "$selfhost_backup_out"
  fail=1
else
  echo "PASS deploy/selfhost/tests/backup-restore.test.mjs ($selfhost_backup_pass/$selfhost_backup_tests, floor 3)"
fi
selfhost_out=$(bash deploy/selfhost/tests/regression.sh 2>&1)
selfhost_status=$?
selfhost_pass=$(printf '%s\n' "$selfhost_out" | grep -c '^PASS ')
if [ "$selfhost_status" -ne 0 ] || [ "$selfhost_pass" -lt 1 ] || printf '%s\n' "$selfhost_out" | grep -q '^FAIL '; then
  echo "FAIL: deploy/selfhost/tests/regression.sh (exit $selfhost_status, $selfhost_pass passed):"
  # Every failing test with its log first: a tail alone hid the failing test's name on 12-13 (18 of 57 results cut).
  printf '%s\n' "$selfhost_out" | grep -A12 '^FAIL '
  printf '%s\n' "$selfhost_out" | tail -n 40
  fail=1
else
  echo "PASS deploy/selfhost/tests/regression.sh ($selfhost_pass passed)"
fi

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
node_test_floor 'FR-023 reference queue privacy on PGlite' scripts/comm-dispatch-queue-privacy.pglite.test.mjs 2
[ $? -ne 0 ] && fail=1
node_test_floor 'history append-only mutation proof' scripts/fixtures/migration-review/FR-015.history-append-only.test.mjs 21
[ $? -ne 0 ] && fail=1

hr; echo "[74] A local green artifact is never labelled release-ready."
echo "     INV-VERIFY-092: guarded release labels need five verified receipts from a"
echo "     configured source; per-channel labels need a verified profile approval."
node_test_floor 'release label guard' scripts/check-release-label.US-14.6.test.mjs 12
[ $? -ne 0 ] && fail=1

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
  scripts/lb34-shared-nat-login-rush.test.mjs 36
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo domain-persistence--FR-016.decimal-string-contract' \
  scripts/cross-repo-contracts/domain-persistence--FR-016.decimal-string-contract.test.mjs 8
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo identity--identity-FR-023-FR-016-FR-013-records' \
  scripts/cross-repo-contracts/identity--identity-FR-023-FR-016-FR-013-records.test.mjs 12
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo institution-rules--institution-rules-sc-004' \
  scripts/cross-repo-contracts/institution-rules--institution-rules-sc-004.test.mjs 63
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
[ $? -ne 0 ] && fail=1
node_test_floor 'cross-repo auth--inv-sec-080-template' \
  scripts/cross-repo-contracts/auth--inv-sec-080-template.test.mjs 2
[ $? -ne 0 ] && fail=1

hr; echo "[84] Backend jest suites that read repository files run on the host (INV-VERIFY-010, INV-VERIFY-097)."
echo "     The canonical backend receipt mounts only backend/, so tests that read"
echo "     supabase/, docs/, apps/ or other files outside it live in"
echo "     *.repo-contract.test.ts (not collected there) and run here via"
echo "     jest.repo-contract.config.js, where a missing file throws."
echo "     INV-VERIFY-097: a spec that the canonical jest config collects must read"
echo "     nothing outside backend/; check-backend-jest-mount-scope.mjs resolves every"
echo "     __dirname/process.cwd() path a spec can compute and fails on an escape."
echo "     The floor equals the exact number of moved tests."
echo "     INV-VERIFY-097: vendored backend Jest inputs must match their canonical sources byte-for-byte."
node scripts/vendor-backend-jest-inputs.mjs --check
[ $? -ne 0 ] && fail=1
node_test_floor 'vendored backend Jest inputs freshness' scripts/vendor-backend-jest-inputs.test.mjs 2
[ $? -ne 0 ] && fail=1
# INV-DATA-034: ceremony-db-bounds.repo-contract.test.ts exercises production
# issuance against every migration, including the stale one-live-index mutation.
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
jest_repo_contract_floor 439
[ $? -ne 0 ] && fail=1

# INV-AUTHZ-130: Amendment 4 section 8 signed boot, restart attacks and HTTP sign-in proofs.
(cd backend && npx jest -c jest.repo-contract.config.js --runTestsByPath \
  src/release-authority/boot-baseline-v2.repo-contract.test.ts \
  src/release-authority/boot-baseline-sign-in.repo-contract.test.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# INV-AUTHZ-130/131: backend-only bootstrap coverage and catalogue-wide authority census.
(cd backend && npx jest --runTestsByPath \
  src/release-authority/boot-runtime-bootstrap.spec.ts \
  src/finance/finance-student-statement.ledger.spec.ts \
  src/common/tenancy/G3.3.first-half-operations.spec.ts \
  src/common/separation-of-duty.census.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# Forgotten-branch regressions: INV-TENANCY-061, INV-SEC-185 and preservation
# of the existing school-role, machine-credential and session boundaries.
# INV-SEC-185: the source census is separate from executable message proofs.
node scripts/check-emailed-link-inventory.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'emailed link inventory census' scripts/check-emailed-link-inventory.test.mjs 10
[ $? -ne 0 ] && fail=1
(cd backend && npx jest --runTestsByPath \
  src/files/files-management-scope.az-012.spec.ts \
  src/sync/sync-upsert-role-union.AZ-019.spec.ts \
  src/common/cron-route-census.spec.ts \
  src/common/guards/cron-machine-credential-separation.spec.ts \
  src/events/events-cron.controller.az053.spec.ts \
  src/files/files-cron.controller.az053.spec.ts \
  src/auth/bff-session-lifecycle.c18-attack.spec.ts \
  src/auth/supabase.strategy.account-state.spec.ts \
  src/users/users-deprovision.access-revocation.spec.ts \
  src/common/emailed-link-inventory.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# INV-SEC-216 / SEC-044, SEC-049, SEC-050: current replay authority and clean input refusals.
(cd backend && npx jest --runTestsByPath \
  src/files/usage/fr-006-file-attach.spec.ts \
  src/search/malformed-input.SEC-049.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1
(cd backend && npx jest -c jest.repo-contract.config.js --runTestsByPath \
  src/settings/admission-number.SEC-050.repo-contract.test.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# INV-SEC-217 / SEC-041: concurrent legacy and current backup-code claims.
# SEC-048 HTTP rotation and sibling proofs run in the existing gate [83]
# auth--bff-mfa.pglite contract (23 scenarios; no external provider or database).
(cd backend && npx jest --runTestsByPath \
  src/security/security.service.spec.ts \
  src/security/mfa-backup-code-hardening.spec.ts \
  src/auth-ceremonies/mfa-ceremony.controller.spec.ts \
  src/auth/web-ceremonies/bff-mfa-challenge.controller.spec.ts \
  src/auth/web-ceremonies/bff-mfa-custody.helper.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1
# Explicit runner binding for the traceability graph; gate [83] also asserts
# its complete scenario count through the registered cross-repo wrapper.
TS_NODE_PROJECT=backend/tsconfig.json TS_NODE_COMPILER_OPTIONS='{"module":"commonjs"}' \
  node backend/src/auth/web-ceremonies/bff-mfa.pglite-runner.cjs
[ $? -ne 0 ] && fail=1

# INV-TENANCY-089 / SEC-089: consent subject authority and shared-table kind.
(cd backend && npx jest --runTestsByPath \
  src/gdpr/gdpr-consents-scope.SEC-089.spec.ts \
  src/settings/tenant-settings-kind.SEC-089.spec.ts \
  src/students/child-consent-policy.controller.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# SEC-124 / INV-AUTHZ-174: PLATFORM eligibility is checked under a profile row
# lock; missing tenant-less mirror profiles refuse. Real PostgreSQL interleavings
# are registered in gate [17]'s run-r124-finance-postgres-regression.sh.
(cd backend && npx jest --runTestsByPath \
  src/auth/role-grants/platform-grant-race.SEC-124.spec.ts \
  src/auth/role-grants/release-owner-grant.helper.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# INV-TENANCY-081: school existence opacity, including no-effect previews.
(cd backend && npx jest --runTestsByPath \
  src/auth/authorization-snapshot.helper.spec.ts \
  src/auth/school-object-opacity.http.spec.ts \
  src/auth/named-school-opacity.SEC-069.http.spec.ts \
  src/auth/role-grant-boundaries.SEC-117.SEC-118.http.spec.ts \
  src/enrollments/learner-batch/learner-number-opacity.SEC-070.spec.ts \
  src/security/b60-review-session-alias-opacity.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# INV-CONC-067 / INV-STORAGE-031: registry-derived replay-safety and actual-byte
# admission proofs. Keep the existing aggregate floor; these focused invocations
# explicitly register the concurrency/idempotency and upload-content contracts.
(cd backend && npx jest -c jest.repo-contract.config.js --runTestsByPath \
  src/queues/job-handler-idempotency.repo-contract.test.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1
(cd backend && npx jest --runTestsByPath \
  src/files/upload-content-contract.spec.ts \
  src/files/lifecycle/upload-content-contract.spec.ts \
  src/files/files-proxy.controller.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

# INV-VERIFY-097: no jest-collected backend spec may resolve a path above
# backend/, where the canonical mount has nothing to read.
node_test_floor 'verbatim backend Jest mount inputs' scripts/vendor-backend-jest-inputs.test.mjs 2
[ $? -ne 0 ] && fail=1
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

hr; echo "[75] No secret-shaped variable carries a public build prefix (INV-SEC-065)."
echo "     INV-SEC-144: backend environment reads are documented in BOTH deployment inventories;"
echo "     every cron authenticates before work, and missing production cron auth is not healthy."
node_test_floor 'production environment census' scripts/check-production-env-census.test.mjs 10
[ $? -ne 0 ] && fail=1
node scripts/check-production-env-census.mjs
[ $? -ne 0 ] && fail=1
( cd backend && ./node_modules/.bin/jest --runTestsByPath \
  src/common/deployment-cron-readiness.spec.ts \
  src/common/deployment-cron-routes.spec.ts --maxWorkers=2 )
[ $? -ne 0 ] && fail=1
echo "     FR-007: VITE_, NEXT_PUBLIC_ and EXPO_PUBLIC_ values are compiled into"
echo "     browser bundles. Workflows, portal and marketing sources and the env"
echo "     examples are scanned with a floor per root; a missing root or example"
echo "     file is a removed target and fails."
node_test_floor 'FR-007 public-prefix scanner rules and per-root floors' \
  scripts/feature-80-fr-007-public-secret-prefix.test.mjs 7
[ $? -ne 0 ] && fail=1
node scripts/check-public-secret-prefix.mjs --selftest && node scripts/check-public-secret-prefix.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[76] Client builds with server-secret canaries leak no canary (INV-SEC-066)."
echo "     SEC-072 / INV-SEC-234: an unused public-prefixed input must not be serialized."
node_test_floor 'portal environment projection canary and syntax policy' \
  scripts/portal-env-projection-canary.test.mjs 14
[ $? -ne 0 ] && fail=1
node_test_floor 'portal environment projection SEC-109 patrol' \
  scripts/portal-env-projection-patrol-b76.test.mjs 7
[ $? -ne 0 ] && fail=1
node scripts/portal-env-projection-canary.mjs
[ $? -ne 0 ] && fail=1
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
node_test_floor 'INV-SEC-067 unzipper extract-to-disk APIs remain unreachable' \
  scripts/unzipper-reachability.test.mjs 1
[ $? -ne 0 ] && fail=1
node_test_floor 'INV-SEC-067 SEC-080/SEC-081 lockfile advisory floors hold (mysql2, domutils)' \
  scripts/dependency-advisory-floors.test.mjs 3
[ $? -ne 0 ] && fail=1
node_test_floor 'INV-SEC-067 dev-dependency audit step fails on a planted HIGH or CRITICAL' \
  scripts/workspace-dev-audit-gate.test.mjs 7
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
# BEGIN workspace dev-dependency audit (INV-SEC-067). The production audit
# above cannot see a dev-only advisory (vite 7.3.7 GHSA-p4f5-76q4-ffq7 reached
# CI first). This step audits ALL dependencies at HIGH, stricter than CI's
# security-audit job (`pnpm audit --audit-level=critical` in
# .github/workflows/ci-comprehensive.yml). Same checker, same fail-closed
# scanner-error rules.
echo "     The full workspace audit (development dependencies included) gates at HIGH."
SC_DEV_AUDIT_DIR=$(sc_scratch pnpm-audit-dev)
if [ -z "$SC_DEV_AUDIT_DIR" ]; then
  echo "FAIL: could not allocate the pnpm dev-dependency audit report directory."
  fail=1
else
  pnpm audit --json > "$SC_DEV_AUDIT_DIR/pnpm-audit.json" 2> "$SC_DEV_AUDIT_DIR/pnpm-audit.err"
  SC_DEV_AUDIT_STATUS=$?
  node scripts/check-supply-chain-exceptions.mjs \
    --pnpm-audit "$SC_DEV_AUDIT_DIR/pnpm-audit.json" --audit-status "$SC_DEV_AUDIT_STATUS" --threshold HIGH
  if [ $? -ne 0 ]; then
    echo "     pnpm audit (all dependencies) exit $SC_DEV_AUDIT_STATUS; last stderr lines:"
    tail -n 20 "$SC_DEV_AUDIT_DIR/pnpm-audit.err"
    echo "     Audit report kept for inspection: $SC_DEV_AUDIT_DIR"
    fail=1
  else
    rm -rf "$SC_DEV_AUDIT_DIR"
  fi
fi
# END workspace dev-dependency audit

hr; echo "[78] Security overrides agree between the root and backend manifests (INV-STRUCT-005)."
echo "     FR-021: package.json pnpm.overrides and backend/package.json overrides"
echo "     must pin the same specifier for every shared package. Each manifest must"
echo "     contribute overrides; an emptied block is a removed target, not agreement."
node_test_floor 'FR-021 cross-manifest override rules and manifest floors' \
  scripts/feature-80-fr-021-override-consistency.test.mjs 11
[ $? -ne 0 ] && fail=1
node scripts/check-override-consistency.mjs --selftest && node scripts/check-override-consistency.mjs
[ $? -ne 0 ] && fail=1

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

hr; echo "[80] Build provenance binds exact artifact digests to protected-branch source (INV-SEC-069)."
echo "     FR-013/FR-014: a rebuilt artifact with identical file names, a wrong-branch"
echo "     record and an unrecorded surface are rejected. record refuses a branch other"
echo "     than main/dev by design, so it runs in security.yml on main; locally the"
echo "     rule proofs below run, with a floor, for every supply-chain script."
node_test_floor 'Feature 80 supply-chain rule proofs (FR-007/010/011/012/013/021/022)' \
  scripts/feature-80-supply-chain.test.mjs 7
[ $? -ne 0 ] && fail=1

hr; echo "[81] Container and IaC scans prove a non-empty tracked population and fail closed (INV-SEC-071)."
echo "     FR-012/US-80.3: the pinned Trivy release (exact version, embedded checks)"
echo "     scans the tracked Dockerfiles; compose files"
echo "     and workflow YAML are scanned by the BP-IAC rules. A removed target, a zero"
echo "     population, a missing/empty report, a scanner error, an uncovered HIGH or"
echo "     an expired exception fails. A missing or wrong-version scanner FAILS; it is"
echo "     never read as a pass."
node_test_floor 'FR-012/US-80.3 container and IaC scan rules' \
  scripts/feature-80-fr-012-container-iac-scan.test.mjs 20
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
    # --skip-check-update alone still loads a previously downloaded bundle.
    # A fresh gate-owned cache forces the version-pinned embedded checks.
    trivy --cache-dir "$SC_TRIVY_DIR/cache" config --skip-check-update --quiet --format json \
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
node_test_floor 'grant-before-RLS replay mutation proof' \
  scripts/check-grant-before-rls.test.mjs 19
[ $? -ne 0 ] && fail=1
node scripts/check-grant-before-rls.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[86] A gate is proven able to fail before it is trusted."
echo "     INV-VERIFY-001: a checker's --selftest is the table of hostile cases that"
echo "     proves its detector fires. A gate that runs the checker without it, runs it"
echo "     only after the plain run, or masks its exit status has an enforcement"
echo "     branch nobody has ever seen. Six gates were in exactly that state (16, 30,"
echo "     35, 36, 37, 65) while gate [16]'s own comment claimed the scanner"
echo "     \"selftests itself before it certifies\"."
node_test_floor 'enforcement-removal ordering and inventory proof' scripts/checker-removal-wiring.test.mjs 45
[ $? -ne 0 ] && fail=1
node_test_floor 'agent tool configuration boundary proof' scripts/agent-tool-config.test.mjs 27
[ $? -ne 0 ] && fail=1
node scripts/check-gate-mutation-proofs.mjs --selftest \
  && node scripts/check-gate-mutation-proofs.mjs
[ $? -ne 0 ] && fail=1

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

# SEC-115/116: school-scoped profile disclosure and tenant-root override effects.
(cd backend && npx jest --runTestsByPath \
  src/finance/finance-user-organization.SEC-115.http.spec.ts \
  src/feature-flags/feature-flags-overrides.SEC-116.http.spec.ts --maxWorkers=2)
[ $? -ne 0 ] && fail=1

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
node_test_floor 'wire-contract checker hostile fixtures' scripts/check-wire-contract-roundtrip.test.mjs 41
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

hr; echo "[95] security.txt stays valid: a Contact, exactly one Expires field, at least 60 days ahead (INV-SEC-091)."
echo "     The file is hand-written (no generator), so nothing else stops the published"
echo "     vulnerability-disclosure contact from lapsing silently (RFC 9116 section 2.5.5)."
node scripts/check-security-txt-expiry.mjs --selftest && node scripts/check-security-txt-expiry.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'security.txt expiry floor of 60 days (INV-SEC-091)' \
  scripts/check-security-txt-expiry.test.mjs 8
[ $? -ne 0 ] && fail=1

hr; echo "[96] No export cell can start a spreadsheet formula: every CSV/XLSX producer imports the guard (INV-SEC-111)."
echo "     Source scan of backend/src, apps/portal/src and apps/flutter/lib; an unguarded producer is"
echo "     admitted only by the shrink-only scripts/export-formula-guard-exceptions.json with a reason."
node scripts/check-export-formula-guard.mjs
[ $? -ne 0 ] && fail=1
node_test_floor 'export formula guard scan (INV-SEC-111)' \
  scripts/check-export-formula-guard.test.mjs 15
[ $? -ne 0 ] && fail=1

hr; echo "[97] Only reviewed root entries may be tracked (INV-VERIFY-158)."
node_test_floor 'repository root layout mutation proof' scripts/check-repo-root-layout.test.mjs 8
[ $? -ne 0 ] && fail=1
node scripts/check-repo-root-layout.mjs
[ $? -ne 0 ] && fail=1

hr; echo "[98] Server-side provider limiter keys are principal-bound (INV-SEC-196)."
_pk_out=$(cd backend && npx jest --runTestsByPath \
  src/auth/provider-internal-transport.helper.spec.ts \
  src/auth/bff-web-session.runtime.spec.ts --maxWorkers=2 --silent 2>&1)
_pk_status=$?
_pk_total=$(printf '%s\n' "$_pk_out" | sed -n 's/^Tests:.* \([0-9][0-9]*\) total.*/\1/p' | tail -1)
_pk_pass=$(printf '%s\n' "$_pk_out" | sed -n 's/^Tests:.* \([0-9][0-9]*\) passed.*/\1/p' | tail -1)
_pk_total=${_pk_total:-0}; _pk_pass=${_pk_pass:-0}
if [ "$_pk_status" -ne 0 ] || [ "$_pk_total" -lt 15 ] || [ "$_pk_pass" -ne "$_pk_total" ]; then
  echo "FAIL: provider principal transport (exit $_pk_status, $_pk_pass/$_pk_total, floor 15):"
  printf '%s\n' "$_pk_out"
  fail=1
else
  echo "PASS: provider principal transport ($_pk_pass/$_pk_total, floor 15)"
fi
node_test_floor 'real provider per-account limiter isolation (INV-SEC-196)' \
  deploy/selfhost/tests/provider-account-limiter.test.mjs 1
[ $? -ne 0 ] && fail=1

hr; echo "[99] Every outbound call and crypto use is in the committed inventory (INV-SEC-230)."
echo "     A new outbound call site, a new crypto use or an unreviewed weak shape fails until"
echo "     scripts/security-inventories.mjs --write regenerates docs/security/inventories/."
node_test_floor 'egress and crypto inventories' scripts/security-inventories.test.mjs 21
[ $? -ne 0 ] && fail=1
node scripts/security-inventories.mjs --check
[ $? -ne 0 ] && fail=1

hr; echo "[100] The G5.5 and G3.3 census pins equal the measured values; a pin moves only by name (INV-VERIFY-240)."
echo "     Measured in jest over the compiled AppModule graph, so backend dependencies must be installed."
node_test_floor 'census pin writer refusals' scripts/census-pins.test.mjs 14
[ $? -ne 0 ] && fail=1
node scripts/census-pins.mjs --check
[ $? -ne 0 ] && fail=1

hr
if [ "$fail" -ne 0 ]; then echo "GATES: FAILED"; exit 1; else echo "GATES: ALL PASS"; fi
