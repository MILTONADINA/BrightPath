"""Read-only candidate comparison. Counts are source facts, not gate receipts."""
import json
import re
import subprocess
from pathlib import Path


def git(*args):
    return subprocess.check_output(['git', *args], text=True)


base = git('merge-base', 'origin/dev', 'HEAD').strip()
head = git('rev-parse', 'HEAD').strip()
print(f'B81_R8_CANDIDATE head={head} base={base}')
files = git('diff', '--name-only', 'origin/dev...HEAD').splitlines()
print(f'B81_R8_DIFF changed_files={len(files)} dev_commits_missing={git("rev-list", "--count", "HEAD..origin/dev").strip()}')
for path in ['backend/release-catalogue-unmapped.baseline', 'scripts/tenancy-invariants-baseline.json']:
    before = git('show', f'{base}:{path}')
    after = Path(path).read_text()
    old = json.loads(before)['entries'] if path.endswith('.json') else before.splitlines()
    new = json.loads(after)['entries'] if path.endswith('.json') else after.splitlines()
    added = set(new) - set(old)
    assert not added, (path, added)
    print(f'B81_R8_BASELINE path={path} before={len(old)} after={len(new)} new_debt={len(added)}')


def floors(text):
    result = {}
    for line in text.replace('\\\n', ' ').splitlines():
        match = re.search(r"node_test_floor\s+'[^']+'\s+(\S+)\s+(\d+)\s*$", line)
        if match:
            result[match[1]] = int(match[2])
    return result


path = 'scripts/ci-local-gates.sh'
old = floors(git('show', f'{base}:{path}'))
new = floors(Path(path).read_text())
removed = set(old) - set(new)
lowered = [name for name, value in old.items() if name in new and new[name] < value]
assert not removed and not lowered
print(f'B81_R8_GATE_FLOORS compared={len(old)} lowered={len(lowered)} removed={len(removed)} tightened={sum(new[name] > value for name, value in old.items())}')

catalogue = json.loads(Path('backend/operation-catalogue.json').read_text())
for path in ['/api/v1/me/capabilities', '/api/v1/access/role-grants/platform']:
    row = next(row for row in catalogue['operations'] if row['path'] == path)
    print(f'B81_R8_CATALOGUE method={row["method"]} path={path} source={row["source"]}')
journey = Path('apps/portal/e2e/list-a-learners.spec.ts').read_text()
helper = Path('apps/portal/e2e/list-a-role-backend.ts').read_text()
seed = Path('deploy/selfhost/seed/platform-grantee.sql').read_text()
assert 'expectPlatformGrantBackendDenied(page, teacherPage, PLATFORM_GRANTEE)' in journey
assert '() => recipientCapabilities(observer)' in helper
assert 'this principal never signs in' in seed
assert "'5e1f000d-0000-4000-8000-00000000000b'" in seed
print('B81_R8_FINDING exact_grantee_observation=missing observer=teacherPage target=PLATFORM_GRANTEE route=/api/v1/me/capabilities self_read=true')
print('B81_R8_REVIEW_LIMIT parsed_literal_floors_and_two_debt_sets_only=true exhaustive_semantic_review=false')
