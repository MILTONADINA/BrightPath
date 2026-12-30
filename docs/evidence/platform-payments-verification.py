#!/usr/bin/env python3
"""Read-only local evidence checks; no provider, database, environment or deploy I/O."""
import argparse
import hashlib
import json
import re
import subprocess
from datetime import datetime
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--coverage', type=Path, required=True)
args = parser.parse_args()
repo = Path(__file__).resolve().parents[2]
module = repo / 'backend/src/platform-payments'
base = '1ff0723bee12fe2018575c43b481437c44340848'
coverage = json.loads(args.coverage.read_text())
production = [p for p in module.glob('*.ts') if not p.name.endswith(('.spec.ts', '.spec-helper.ts'))]
expected_runtime = {str(p) for p in production if p.name != 'platform-payment-contract.ts'}
assert set(coverage) == expected_runtime, 'coverage omitted or substituted a runtime source file'
assert len(production) >= 6, 'missing production inputs'
missing = []
for filename, item in coverage.items():
    for identifier, count in item['s'].items():
        if not count:
            missing.append(f"{filename}:{item['statementMap'][identifier]['start']['line']}")
    for identifier, count in item['f'].items():
        if not count:
            missing.append(f"{filename}:{item['fnMap'][identifier]['loc']['start']['line']}")
assert not missing, missing
print('PASS uncovered changed production statements/functions: []')

exports = re.compile(r'export\s+(?:declare\s+)?(?:class|interface|type|function|const|enum)\s+(\w+)')
platform_symbols = set().union(*(set(exports.findall(p.read_text())) for p in production))
fee_paths = [
    'backend/src/finance/finance-gateway-stripe.service.ts',
    'backend/src/finance/finance-gateway-payments.service.ts',
    'backend/src/financial/financial-mpesa.service.ts',
]
fee_symbols = set().union(*(set(exports.findall((repo / p).read_text())) for p in fee_paths))
shared = sorted(platform_symbols & fee_symbols)
assert not shared, shared
print('PASS platform/fee shared exported domain symbols: [] (source boundary only)')

prior = subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', base, 'backend/src/platform-payments'], cwd=repo, text=True)
assert not prior, 'baseline unexpectedly contains the new module'
print(f'BASE COVERAGE: N/A; platform-payments absent at {base}; no comparable base test module')

reserved = '20261222136'
probe = reserved + '000'
try:
    datetime(int(probe[:4]), int(probe[4:6]), int(probe[6:8]), int(probe[8:10]), int(probe[10:12]), int(probe[12:14]))
except ValueError as error:
    print(f'BLOCKED migration prefix {reserved}: {error}')
else:
    raise AssertionError('reserved prefix unexpectedly admitted a valid timestamp')

mutations = ['stripe-raw-integrity', 'stripe-captured-amount', 'mpesa-confirmed-amount', 'school-scope', 'practice-only-boundary', 'paid-monotonicity', 'replay-conflict', 'unsigned-hint-not-evidence', 'contradiction-quarantine']
print('MUTATION BEHAVIOURS RECORDED:', len(mutations), '(command-log evidence, not exhaustive guard coverage)')
hash_input = b''.join(p.name.encode() + b'\0' + p.read_bytes() for p in sorted(module.glob('*.ts')))
print('PLATFORM_SOURCE_SHA256:', hashlib.sha256(hash_input).hexdigest())
print('OUT-OF-LANE: supabase/migrations/<valid timestamp>; backend/src/app.module.ts; integration-owned HTTP/catalogue/activation bindings.')
print('HANDOFF PARTIAL: durable journal/database proofs, real initiation/custody bindings, provider confirmation binding, HTTP/module/activation wiring and full credential separation remain unbuilt')
