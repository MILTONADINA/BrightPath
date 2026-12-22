"""Read-only local J066 source receipt, reconciled in r5; not a release gate."""
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[5]


def normalize(path):
    return re.sub(r'\{[^}]+\}|:[^/]+', ':param', path)


operation = ('GET', '/api/v1/hod/department/:param/analytics/mean-scores')
openapi = json.loads((ROOT / 'backend/openapi.json').read_text())
catalogue = json.loads((ROOT / 'backend/operation-catalogue.json').read_text())
published = {(method.upper(), normalize(path)) for path, methods in openapi['paths'].items()
             for method in methods if method in {'get', 'post', 'patch', 'put', 'delete'}}
catalogued = {(item['method'], normalize(item['path'])) for item in catalogue['operations']}
assert operation not in published and operation not in catalogued
controller = (ROOT / 'backend/src/hod/hod-analytics.controller.ts').read_text()
assert "@Get('department/:id/analytics/coverage')" in controller
assert 'mean-scores' not in controller
print('J066 VERIFIED: mean-scores absent from OpenAPI/catalogue; HodAnalyticsController:66 is coverage, not mean-scores')

component = 'apps/portal/src/components/department-head/DepartmentAnalytics.tsx'
source = (ROOT / component).read_text()
assert '<AlertTitle>Not available</AlertTitle>' in source
assert 'to="/hod/dashboard"' in source
assert all(word not in source for word in ['useQuery', 'useAuth', 'fetchDepartment', 'recharts', 'toFixed'])
assert 'not a measured zero or an empty cohort' in source
assert len(source.splitlines()) <= 300
print('J066 SCREEN: explicit unavailable state; no analytics/auth hooks, fabricated metrics, charts or dead retry; dashboard return retained')

legacy = 'apps/portal/src/tests/components/department-head/DepartmentAnalytics.test.tsx'
legacy_source = (ROOT / legacy).read_text()
assert '<MemoryRouter><DepartmentAnalytics /></MemoryRouter>' in legacy_source
assert "screen.queryByText('55.0%')).not.toBeInTheDocument()" in legacy_source
assert "screen.queryByText('No department assigned')).not.toBeInTheDocument()" in legacy_source
assert "screen.findByRole('alert')).toHaveTextContent('Not available')" in legacy_source
assert all('expect(h.' + name + ').not.toHaveBeenCalled()' in legacy_source
           for name in ['fetchDepartment', 'fetchMeans', 'fetchCoverage', 'fetchCourses'])
print('J066 LEGACY RECONCILED: router fixture; unavailable/no-department distinction; no fabricated metrics or department reads')

changed = subprocess.check_output(['git', 'diff', '--name-only', 'eb848801f1'], cwd=ROOT, text=True).splitlines()
assert component in changed
assert all(path in {component, legacy} or path.startswith('apps/portal/src/tests/bindings-2/')
           or path.startswith('docs/evidence/portal-bindings-2-') for path in changed), changed
assert subprocess.check_output(['git', 'branch', '--show-current'], cwd=ROOT, text=True).strip() == 'feature/portal-bindings-2-20261222'
print('SCOPE: predecessors preserved; r4 DepartmentAnalytics source plus r5 legacy reconciliation and in-lane tests/receipts')
print('LIMITS: no invoice screens/readers/usePDFGeneration edits; no backend operation or release activation; no whole-project typecheck/build claim')
