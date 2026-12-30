"""Run individually selected local-gate sections without running the full mirror."""
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = (ROOT / 'scripts/ci-local-gates.sh').read_text()
HELPERS = SOURCE[SOURCE.index('node_test_floor() {'):SOURCE.index('\nhr; echo "[1]')]
PREFIX = 'set -uo pipefail\nexport PYTHONDONTWRITEBYTECODE=1\nfail=0\nhr(){ printf "----\\n"; }\n'
# printf's leading dash is avoided, retaining only a cosmetic separator.
PREFIX = PREFIX.replace('printf "----\\n"', 'printf "%s\\n" "----"')
SECTIONS = list(re.finditer(r'^hr; echo "\[(\d+)\]', SOURCE, re.M))
ENV = dict(os.environ, NODE_OPTIONS='--max-old-space-size=8192', JEST_MAX_WORKERS='2')
selected = [int(arg) for arg in sys.argv[1:]] or [84, 85, 87, 88, 86, 89, 90, 91, 92, 93, 94, 95, 96, 97, 99]
failed = False
for number in selected:
    index = next(i for i, match in enumerate(SECTIONS) if int(match[1]) == number)
    end = SECTIONS[index + 1].start() if index + 1 < len(SECTIONS) else SOURCE.index('\nhr\n', SECTIONS[index].end())
    body = SOURCE[SECTIONS[index].start():end]
    if number == 84:
        body = body[:body.index('\n# Feature 80 supply-chain gates')]
        body = body.replace('jest.repo-contract.config.js --silent', 'jest.repo-contract.config.js --maxWorkers=2 --silent')
    log = ROOT / f'docs/evidence/verify-918-r5-gate-{number}.log'
    with log.open('w') as output:
        result = subprocess.run(['bash', '-c', PREFIX + HELPERS + '\n' + body + '\nexit "$fail"\n'], cwd=ROOT, env=ENV, stdout=output, stderr=subprocess.STDOUT)
    print(f'GATE [{number}] exit={result.returncode} log={log.relative_to(ROOT)}', flush=True)
    failed = failed or result.returncode != 0
    for line in log.read_text().splitlines():
        if line.startswith(('PASS', 'FAIL', 'Error:', 'Tests:', 'Test Suites:')):
            print(f'[{number}] {line}', flush=True)
raise SystemExit(1 if failed else 0)
