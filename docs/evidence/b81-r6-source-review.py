"""Read-only source-bound comparison; no target request or credential access."""
import json
import re
import subprocess
from pathlib import Path

base = subprocess.check_output(['git', 'merge-base', 'origin/dev', 'HEAD'], text=True).strip()
head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
print(f'B81_R6_CANDIDATE head={head} base={base}')

def before(path):
    return subprocess.check_output(['git', 'show', f'{base}:{path}'], text=True)

for path in ['backend/release-catalogue-unmapped.baseline', 'scripts/tenancy-invariants-baseline.json']:
    old = before(path)
    new = Path(path).read_text()
    old_entries = json.loads(old)['entries'] if path.endswith('.json') else old.splitlines()
    new_entries = json.loads(new)['entries'] if path.endswith('.json') else new.splitlines()
    added = set(new_entries) - set(old_entries)
    assert not added, (path, added)
    print(f'B81_R6_BASELINE path={path} before={len(old_entries)} after={len(new_entries)} new_debt=0')

path = 'scripts/ci-local-gates.sh'
def floors(text):
    calls = {}
    for line in text.replace('\\\n', ' ').splitlines():
        match = re.search(r"node_test_floor\s+'[^']+'\s+(\S+)\s+(\d+)\s*$", line)
        if match:
            calls[match[1]] = int(match[2])
    return calls
old, new = floors(before(path)), floors(Path(path).read_text())
assert not set(old) - set(new)
assert all(new[name] >= floor for name, floor in old.items())
print(f'B81_R6_GATE_FLOORS compared={len(old)} lowered=0 removed=0 tightened={sum(new[name] > floor for name, floor in old.items())}')

journey = Path('apps/portal/e2e/list-a-learners.spec.ts').read_text()
helper = Path('apps/portal/e2e/list-a-role-backend.ts').read_text()
seed = Path('deploy/selfhost/seed/platform-grantee.sql').read_text()
assert 'expectPlatformGrantBackendDenied(page, teacherPage, PLATFORM_GRANTEE)' in journey
assert '() => recipientCapabilities(observer)' in helper
assert 'this principal never signs in' in seed
assert 'synthetic.platform-grantee@example.org' in seed
catalogue = json.loads(Path('backend/operation-catalogue.json').read_text())
rows = catalogue if isinstance(catalogue, list) else next(value for value in catalogue.values() if isinstance(value, list) and value and isinstance(value[0], dict) and 'path' in value[0])
for path in ['/api/v1/me/capabilities', '/api/v1/access/role-grants/platform']:
    row = next(row for row in rows if row['path'] == path)
    print(f'B81_R6_CATALOGUE method={row["method"]} path={path} source={row["source"]}')
print('B81_R6_FINDING target=PLATFORM_GRANTEE observer=teacherPage subject_match=not-established live_bodies=not-collected')

layout = 'docs/architecture/REPO_LAYOUT.md'
assert before(layout) == Path(layout).read_text()
old_tools = subprocess.check_output(['git', 'rev-parse', f'{base}:tools'], text=True).strip()
new_tools = subprocess.check_output(['git', 'rev-parse', 'HEAD:tools'], text=True).strip()
assert old_tools == new_tools
print(f'B81_R6_DEV_RED gate=97 tools_tree={old_tools} layout_unchanged=true')
