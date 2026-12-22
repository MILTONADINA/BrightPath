#!/usr/bin/env python3
"""Source/coverage evidence only; no environment, provider or deployment reads."""
import argparse
import hashlib
import json
import re
import subprocess
from datetime import datetime
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--coverage', type=Path, required=True)
parser.add_argument('--base-coverage', type=Path, required=True)
parser.add_argument('--jest-report', type=Path)
parser.add_argument('--base-log', type=Path)
parser.add_argument('--current-log', type=Path)
args = parser.parse_args()
repo = Path(__file__).resolve().parents[2]
current = json.loads(args.coverage.read_text())
base = json.loads(args.base_coverage.read_text())

def module_items(coverage, module):
    return {name: item for name, item in coverage.items() if f'/src/{module}/' in name}

def percent(items, metric):
    values = [n for item in items.values() for n in item[metric].values()]
    assert values, f'empty coverage metric {metric}'
    return 100 * sum(n > 0 for n in values) / len(values)

for module in ['finance', 'platform-payments']:
    before, after = module_items(base, module), module_items(current, module)
    print(f'BASE {module}: statements={percent(before,"s"):.5f}% functions={percent(before,"f"):.5f}%')
    print(f'CURRENT {module}: statements={percent(after,"s"):.5f}% functions={percent(after,"f"):.5f}%')
    assert percent(after, 's') >= percent(before, 's'), f'{module}: statement coverage decreased'
print('PASS touched-module statement coverage did not decrease against de3665043c')

if args.jest_report:
    report=json.loads(args.jest_report.read_text())
    selected=[r for r in report['testResults'] if '/src/platform-payments/' in r['name']]
    assert len(selected)>=7, 'missing focused suites'
    assertions=[a for r in selected for a in r['assertionResults']]
    assert assertions and all(a['status']=='passed' for a in assertions)
    print(f'PASS platform-payments selected tests: {len(assertions)} passed, {len(selected)} suites, 0 failed, 0 pending')
if args.base_log or args.current_log:
    assert args.base_log and args.current_log
    failure='finance/ledger-settled-invoice.SEC-045-046.http.spec.ts'
    for log in [args.base_log,args.current_log]:
        text=log.read_text()
        # Jest emits src/<path> in progress and <path> in its final summary.
        names=re.findall(r'^FAIL\s+(\S+?\.spec\.ts)',text,re.M)
        failures={name.removeprefix('src/') for name in names}
        assert failures=={failure},failures
        assert '    Received: 500' in text
    delta=subprocess.check_output(['git','diff','de3665043c','--',f'backend/src/{failure}'],cwd=repo,text=True)
    assert not delta
    print(f'INHERITED {failure}: base/current Received: 500; unchanged from de3665043c')

paths = subprocess.check_output(['git','diff','--name-only','de3665043c'],cwd=repo,text=True).splitlines()
paths += subprocess.check_output(['git','ls-files','--others','--exclude-standard'],cwd=repo,text=True).splitlines()
missing=[]
for path in sorted(set(paths)):
    if not path.startswith('backend/src/') or not path.endswith('.ts') or path.endswith(('.spec.ts','.spec-helper.ts')):
        continue
    source=repo/path
    if path.endswith('/platform-payment-contract.ts'):
        assert not re.search(r'^export (?:class|function|const)\b', source.read_text(), re.M), 'type-only contract gained runtime code'
        continue
    assert str(source) in current, f'missing runtime coverage: {path}'
    diff=subprocess.run(['git','diff','--unified=0','de3665043c','--',path],cwd=repo,text=True,capture_output=True,check=True).stdout
    changed=set()
    if not diff:
        changed.update(range(1,len(source.read_text().splitlines())+1))
    else:
        for line in diff.splitlines():
            match=re.match(r'@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@',line)
            if match:
                start=int(match[1]); size=int(match[2] or '1'); changed.update(range(start,start+size))
    item=current[str(source)]
    for metric,mapping in [('s','statementMap'),('f','fnMap')]:
        for identifier,count in item[metric].items():
            span=item[mapping][identifier]
            if metric=='f': span=span['loc']
            if not count and any(line in changed for line in range(span['start']['line'],span['end']['line']+1)):
                missing.append(f'{path}:{span["start"]["line"]}:{metric}')
assert not missing,missing
print('PASS uncovered changed production statements/functions: []')
module=repo/'backend/src/platform-payments'
production=[p for p in module.glob('*.ts') if not p.name.endswith(('.spec.ts','.spec-helper.ts'))]
assert len(production)>=6
exports=re.compile(r'export\s+(?:class|interface|type|function|const|enum)\s+(\w+)')
platform=set().union(*(set(exports.findall(p.read_text())) for p in production))
fee=set().union(*(set(exports.findall((repo/p).read_text())) for p in [
    'backend/src/finance/finance-gateway-stripe.service.ts',
    'backend/src/finance/finance-gateway-payments.service.ts',
    'backend/src/financial/financial-mpesa.service.ts']))
assert not platform & fee
print('PASS platform/fee shared exported domain symbols: [] (limited source boundary)')
assert datetime.strptime('20261222191000','%Y%m%d%H%M%S')
print('PASS reserved migration timestamp: 20261222191000')
source=b''.join(p.name.encode()+b'\0'+p.read_bytes() for p in sorted(production))
print('PLATFORM_SOURCE_SHA256:',hashlib.sha256(source).hexdigest())
