#!/usr/bin/env python3
"""R4 diagnostic evidence only: coverage and lane validation; no provider access."""
import argparse
import fnmatch
import json
import re
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--base-coverage', type=Path, required=True)
parser.add_argument('--coverage', type=Path, required=True)
args = parser.parse_args()
repo = Path(__file__).resolve().parents[2]
base_ref = 'c67f0121a1'

def git(*arguments):
    return subprocess.check_output(['git', *arguments], cwd=repo, text=True)

def module(path):
    data = json.loads(path.read_text())
    result = {name: item for name, item in data.items() if '/src/platform-payments/' in name}
    assert result, 'empty module coverage'
    return result

before, after = module(args.base_coverage), module(args.coverage)
for label, coverage in [('BASE', before), ('CURRENT', after)]:
    statements = [n for item in coverage.values() for n in item['s'].values()]
    functions = [n for item in coverage.values() for n in item['f'].values()]
    percentage = 100 * sum(n > 0 for n in statements) / len(statements)
    print(f'{label} platform-payments: statements={percentage:.5f}% ({sum(n > 0 for n in statements)}/{len(statements)}); functions={sum(n > 0 for n in functions)}/{len(functions)}')
assert all(n > 0 for item in after.values() for n in item['s'].values())
assert all(n > 0 for item in after.values() for n in item['f'].values())
print('PASS R4 uncovered changed production statements/functions: []; module statements remain 100%')
paths = sorted(set(git('diff', '--name-only', base_ref).splitlines() + git('ls-files', '--others', '--exclude-standard').splitlines()))
lanes = ['backend/src/platform-payments/*', 'backend/src/finance/subscription-*', 'backend/src/subscriptions/*', 'backend/prisma/schema.prisma', 'docs/evidence/platform-payments-*', 'supabase/migrations/20261222203*']
assert paths and all(any(fnmatch.fnmatch(path, lane) for lane in lanes) for path in paths), paths
for path in paths:
    if path.startswith('backend/src/') and path.endswith('.ts') and not path.endswith(('.spec.ts', '.spec-helper.ts', '/platform-payment-contract.ts')):
        assert str(repo / path) in after, f'missing runtime coverage: {path}'
    if path.startswith('supabase/migrations/'):
        assert not git('ls-tree', base_ref, '--', path), 'existing migration edited'
        assert re.fullmatch(r'20261222203\d{3}_[a-z0-9_]+\.sql', Path(path).name), path
print(f'PASS R4 lane check: {len(paths)} changed paths, all authorized; existing migrations unchanged')
assert git('branch', '--show-current').strip() == 'feature/platform-payments-20261222'
print('PASS R4 branch: feature/platform-payments-20261222')
document = (repo / 'docs/evidence/platform-payments-20261222.md').read_text()
section = document.split('## R4 continuation —', 1)[1]
report = json.loads(re.findall(r'```json\n([\s\S]*?)\n```', section)[-1])
assert set(report) == {'verdict', 'commits', 'built', 'not_built', 'ports', 'catalogue_entries_needed', 'module_registration_needed', 'migrations', 'follow_ups'}
assert report['verdict'] == 'PARTIAL' and report['not_built']
assert report['migrations'] == ['supabase/migrations/20261222203000_platform_payment_callback_receipts.sql']
print('R4 HANDOFF: PARTIAL; independent M-Pesa financial confirmation NOT BUILT; ports, catalogue, module, migrations and follow-ups recorded in docs/evidence/platform-payments-20261222.md')
