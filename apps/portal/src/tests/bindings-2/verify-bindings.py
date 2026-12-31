"""Read-only, local snapshot reconciliation; not runtime/release admission proof."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[5]
CATALOGUE = json.loads((ROOT / 'backend/operation-catalogue.json').read_text())
OPENAPI = json.loads((ROOT / 'backend/openapi.json').read_text())
RELEASE = (ROOT / 'backend/src/release-catalogue/release-catalogue.entries.ts').read_text()


def normalize(path):
    return re.sub(r'\{[^}]+\}|:[^/]+', ':param', path)


catalogued = {(op['method'], normalize(op['path'])) for op in CATALOGUE['operations']}
published = {(method.upper(), normalize(path)) for path, methods in OPENAPI['paths'].items()
             for method in methods if method in {'get', 'post', 'patch', 'put', 'delete'}}
missing = {
    'J057': ('GET', '/api/v1/tvet/competency-rule-versions/:param'),
    'J059': ('GET', '/api/v1/tvet/accommodations'),
    'J061': ('GET', '/api/v1/analytics/risk/scores'),
    'J063': ('GET', '/api/v1/communication/capabilities'),
    'J066': ('GET', '/api/v1/hod/department/:param/analytics/mean-scores'),
    'J068': ('POST', '/api/v1/platform/custom-reports/:param/run'),
    'J070': ('GET', '/api/v1/storage/list'),
    'J072': ('PATCH', '/api/v1/university/course-registrations/:param/grade'),
    'J074': ('POST', '/api/v1/consents/bulk-check'),
    'J076': ('GET', '/api/v1/payments/status/:param'),
    'J078': ('GET', '/api/v1/reports/transcript-data/:param'),
    'J080': ('GET', '/api/v1/reports/invoice-data/:param'),
    'J082': ('GET', '/api/v1/staff/:param/employment-transitions/current'),
}
for job, binding in missing.items():
    assert binding not in catalogued and binding not in published, (job, binding)
    print(f'{job}: legacy binding absent from OpenAPI and operation catalogue: {binding[0]} {binding[1]}')

for method, path in [
    ('POST', '/api/v1/consents/batch-check'),
    ('GET', '/api/v1/payments/by-reference/:reference'),
    ('GET', '/api/v1/finance/mpesa/status/:checkoutRequestId'),
]:
    binding = (method, normalize(path))
    assert binding in catalogued and binding in published, binding
    print(f'EXISTING: {method} {path} catalogued and published; typed release literal present={path in RELEASE}')

print('SURVEY PASS: 13 legacy bindings absent; 3 existing alternatives verified; no release activation claimed')

mutation = ROOT / 'docs/evidence/portal-bindings-2-mutation.json'
if mutation.exists():
    result = json.loads(mutation.read_text())
    assert result['success'] is False and result['numFailedTests'] > 0
    for suite in result['testResults']:
        failed = sum(test['status'] == 'failed' for test in suite['assertionResults'])
        assert failed > 0, suite['name']
    print(f"MUTATION: bypassed guards produced {result['numFailedTests']} failed and "
          f"{result['numPassedTests']} passed tests")

report_path = ROOT / 'docs/evidence/portal-bindings-2-report.json'
if report_path.exists():
    report = json.loads(report_path.read_text())
    assert report['verdict'] == 'PARTIAL'
    assert {job['id'] for job in report['jobs']} == set(missing)
    assert len(report['jobs']) == len(missing)
    remaining = [job['id'] for job in report['jobs'] if not job['implemented']]
    legacy_tests = [item for item in report['follow_ups']
                    if item['path'].startswith('apps/portal/src/tests/lib/')]
    assert len(legacy_tests) == 6
    print('HANDOFF: PARTIAL; other-lane jobs=' + ','.join(remaining))
    print(f'OUT-OF-LANE: DepartmentAnalytics.tsx, usePDFGeneration.ts and {len(legacy_tests)} legacy test files require reconciliation; details in docs/evidence/portal-bindings-2-report.json')
