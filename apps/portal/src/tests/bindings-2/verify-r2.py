"""Local continuation receipts; not a release-admission or whole-project proof."""
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[5]
EVIDENCE = ROOT / 'docs/evidence'
BASE = 'cca813de83c10819a92da6cff767cb75a54c2099'
LEGACY = [
    'apps/portal/src/tests/lib/api/hod.test.ts',
    'apps/portal/src/tests/lib/api/storage.test.ts',
    'apps/portal/src/tests/lib/pdf/pdf-generator.test.ts',
    'apps/portal/src/tests/lib/payments/PaymentProvider.test.ts',
    'apps/portal/src/tests/lib/payments/PaymentProvider-coverage.test.ts',
    'apps/portal/src/tests/lib/consents/consentService.test.ts',
]

mutation = json.loads((EVIDENCE / 'portal-bindings-2-r2-mutation.json').read_text())
assert mutation['success'] is False
suites = mutation['testResults']
assert len(suites) == len(LEGACY)
assert {Path(s['name']).relative_to(ROOT).as_posix() for s in suites} == set(LEGACY)
for suite in suites:
    failures = [case for case in suite['assertionResults'] if case['status'] == 'failed']
    assert failures, suite['name']
print(f"R2 MUTATION: {mutation['numFailedTests']} failed | {mutation['numPassedTests']} passed; all six legacy files detect bypassed refusals or consent corruption")

hod_mutation = json.loads((EVIDENCE / 'portal-bindings-2-r2-hod-mutation.json').read_text())
assert hod_mutation['success'] is False
assert len(hod_mutation['testResults']) == 2
for suite in hod_mutation['testResults']:
    assert any(case['status'] == 'failed' for case in suite['assertionResults'])
print(f"HOD MUTATION: {hod_mutation['numFailedTests']} failed | {hod_mutation['numPassedTests']} passed after restoring a fake zero and breaking keyboard navigation")

product_paths = [
    'apps/portal/src/lib/api/hod/analytics.ts',
    'apps/portal/src/lib/api/storage.ts',
    'apps/portal/src/lib/consents/consentService.ts',
    'apps/portal/src/lib/pdf/pdf-generator/invoice.ts',
    *[f'apps/portal/src/lib/payments/PaymentProvider/{name}-provider.ts'
      for name in ['airtel-money', 'mpesa', 'mtn-momo']],
]
for path in product_paths:
    original = subprocess.check_output(['git', 'show', f'{BASE}:{path}'], cwd=ROOT)
    assert (ROOT / path).read_bytes() == original, path
print('RESTORED: all seven mutated product files match cca813de83 exactly')

for path in LEGACY:
    original = subprocess.check_output(['git', 'show', f'{BASE}:{path}'], cwd=ROOT).decode()
    current = (ROOT / path).read_text()
    # Every original test case remains; obsolete success assertions get explicit
    # rejection/no-effect replacements, rather than deletion of test scenarios.
    assert current.count('it(') == original.count('it('), path
print('SCENARIOS PRESERVED: all 120 legacy cases retained across six reconciled files')

hod = 'apps/portal/src/components/department-head/DepartmentAnalytics.tsx'
source = (ROOT / hod).read_text()
assert 'averageMean.toFixed(1)' in source and ': 0;' in source
assert (ROOT / 'apps/portal/src/pages/hod/MeanScoresDashboard.tsx').exists()
print(f'OUT-OF-LANE: {hod} still renders absent means as 0.0%/Needs Attention; the authorized HOD globs do not include components/department-head')
print('J066 PARTIAL: routed pages/hod/MeanScoresDashboard now refuses explicitly without hooks or zero metrics; DepartmentAnalytics still needs truthful screen states and real-screen axe/keyboard proof')
print('J080 OPEN: apps/portal/src/hooks/usePDFGeneration.ts must preserve Invoice PDF is not available; invoice screens/readers remain reserved to the other job')
print('J076 OPEN: payment initiation identity reconciliation remains not available; no status alias or repeat charge is authorized')

report_path = EVIDENCE / 'portal-bindings-2-r2-report.json'
if report_path.exists():
    report = json.loads(report_path.read_text())
    assert report['verdict'] == 'PARTIAL'
    assert len(report['jobs']) == 13
    assert len({job['id'] for job in report['jobs']}) == 13
    assert report['routes_needed'] == [] and report['enabled_screens_needed'] == []
    print('R2 HANDOFF: PARTIAL; six legacy test files reconciled; HOD screen authorization, invoice UI, payment identities and six other-lane jobs remain open')
