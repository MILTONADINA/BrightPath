"""Run selected local-gate sections with original bodies and bounded workers."""
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = (ROOT / 'scripts/ci-local-gates.sh').read_text()
HEADERS = list(re.finditer(r'^hr; echo "\[([^\]]+)\]', SOURCE, re.M))
HELPERS = '\n'.join([
    SOURCE[SOURCE.index('require_files() {'):SOURCE.index('\n# The v3 manifest')],
    SOURCE[SOURCE.index('node_test_floor() {'):SOURCE.index('\nhr; echo "[1]')],
    SOURCE[SOURCE.index('python_test_floor() {'):SOURCE.index('\nhr; echo "[18]')],
])
PREFIX = 'set -uo pipefail\nexport PYTHONDONTWRITEBYTECODE=1\nfail=0\nhr(){ printf "%s\\n" "----"; }\n'
ENV = dict(os.environ, NODE_OPTIONS='--max-old-space-size=8192', JEST_MAX_WORKERS='2')
failed = False
for label in sys.argv[1:]:
    if label == '98':
        raise SystemExit('Gate 98 is not certified by this defensive-only harness.')
    index = next(i for i, match in enumerate(HEADERS) if match[1] == label)
    end = HEADERS[index + 1].start() if index + 1 < len(HEADERS) else SOURCE.index('\nhr\n', HEADERS[index].end())
    body = SOURCE[HEADERS[index].start():end]
    if label == '84':
        body = body[:body.index('\n# Feature 80 supply-chain gates')]
        body = body.replace('jest.repo-contract.config.js --silent', 'jest.repo-contract.config.js --maxWorkers=2 --silent')
    log = ROOT / f'docs/evidence/verify-918-r6-gate-{label}.log'
    with log.open('w') as output:
        result = subprocess.run(['bash', '-c', PREFIX + HELPERS + '\n' + body + '\nexit "$fail"\n'], cwd=ROOT, env=ENV, stdout=output, stderr=subprocess.STDOUT)
    print(f'GATE [{label}] exit={result.returncode} log={log.relative_to(ROOT)}', flush=True)
    failed = failed or result.returncode != 0
    for line in log.read_text().splitlines():
        if line.startswith(('PASS', 'FAIL', 'Tests:', 'Test Suites:', 'spec traceability:', 'Blueprint reconciliation')):
            print(f'[{label}] {line}', flush=True)
raise SystemExit(1 if failed else 0)
