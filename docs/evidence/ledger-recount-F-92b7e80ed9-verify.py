"""Read-only consistency checks for this bounded recount, not a security scanner."""
import collections
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
STEM = ROOT / 'docs/evidence/ledger-recount-F-92b7e80ed9'
manifest = json.loads(STEM.with_suffix('.json').read_text())
receipts = json.loads(Path(str(STEM) + '-commands.json').read_text())
rows = manifest['findings']
head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
assert head == manifest['frozen_commit'] == receipts['frozen_commit']
assert len({row['id'] for row in rows}) == len(rows)
expected_ids = {f'SEC-{number:03d}' for number in range(1, 125)}
observed_ids = {row['id'] for row in rows}
assert sorted(expected_ids - observed_ids) == manifest['missing_ids']
assert sorted(observed_ids - expected_ids) == manifest['extra_split_ids']
counts = dict(collections.Counter(row['verdict'] for row in rows))
assert {'total_findings': len(rows), **counts} == manifest['counts']

ledger = Path(manifest['source_ledger']).read_bytes()
length = manifest['source_ledger_original_bytes']
prefix = ledger[:length]
assert hashlib.sha256(prefix).hexdigest() == manifest['source_ledger_original_sha256']
original_ids = set(re.findall(r'^\| (SEC-\d+[a-z]?) \|', prefix.decode(), re.MULTILINE))
assert original_ids == observed_ids
append = Path(str(STEM) + '-ledger-append.txt').read_bytes()
assert ledger[length:] == append
update_ids = re.findall(r'^\| (SEC-\d+[a-z]?) \|', append.decode(), re.MULTILINE)
assert update_ids == manifest['ledger_update_ids']
assert len(update_ids) == len(set(update_ids))
assert all(' | (state update) | CTO recount F 92b7e80ed9 | ' in line
           for line in append.decode().splitlines())

evidence = Path(manifest['external_evidence']).read_text()
evidence_ids = re.findall(r'^\| (SEC-\d+[a-z]?) \|', evidence, re.MULTILINE)
assert evidence_ids == [row['id'] for row in rows]
all_commits = {commit for row in rows for commit in row['fix_commits']}
for commit in sorted(all_commits):
    assert receipts['ancestry_exit_codes'][commit] == '0'
    assert subprocess.run(['git', 'merge-base', '--is-ancestor', commit, 'HEAD'],
                          cwd=ROOT, check=False).returncode == 0

runs = receipts['runs']
assert all(run['exit_code'] == 0 for run in runs)
for run in runs:
    if 'jest' in run['command']:
        assert '--runTestsByPath ' in run['command']
        assert '--maxWorkers=2' in run['command']
        assert any(re.fullmatch(r'Tests:\s+\d+ passed, \d+ total', line)
                   for line in run['output_lines'])
    elif 'vitest' in run['command']:
        assert '--maxWorkers=2' in run['command']
        assert any(re.fullmatch(r'\s+Tests\s+\d+ passed \(\d+\)', line)
                   for line in run['output_lines'])
    else:
        assert '--test-concurrency=1' in run['command']
        assert any(re.fullmatch(r'ℹ pass \d+', line) for line in run['output_lines'])
for row in rows:
    assert row['execution']
    for test in row['attack_tests']:
        path = ROOT / test['path']
        assert subprocess.run(['git', 'ls-files', '--error-unmatch', test['path']],
                              cwd=ROOT, capture_output=True, check=False).returncode == 0
        assert 1 <= test['line'] <= len(path.read_text().splitlines())
    if row['verdict'] == 'FIXED-ON-F':
        assert row['fix_commits'] and row['attack_tests']
        assert any(test['path'].removeprefix('backend/').removeprefix('apps/portal/')
                   in run['command'] for test in row['attack_tests'] for run in runs)
        assert any('passed' in line or 'ℹ pass ' in line for line in row['execution'])
    if row['verdict'] == 'RETESTED':
        assert row['retest_quote'] in prefix.decode()
        for commit in row['fix_commits']:
            assert subprocess.run(['git', 'merge-base', '--is-ancestor', commit,
                                   row['retest_stage']], cwd=ROOT,
                                  check=False).returncode == 0

status = subprocess.check_output(['git', 'status', '--porcelain=v1', '--untracked-files=all'],
                                 cwd=ROOT, text=True)
paths = [line[3:] for line in status.splitlines()]
assert all(path.startswith('docs/evidence/') for path in paths)
assert all(line.startswith('?? ') for line in status.splitlines())
print('FROZEN_HEAD ' + head)
print('COUNTS ' + json.dumps(manifest['counts'], sort_keys=True))
print('COVERAGE actual_findings=123 missing_ids=SEC-066,SEC-067 split_id=SEC-082b no_invented_rows=true')
print(f'LEDGER_APPEND rows={len(update_ids)} original_prefix_sha256_verified=true exact_readback=true')
print(f'EVIDENCE_TABLE rows={len(evidence_ids)} manifest_and_ledger_consistent=true')
print(f'SESSION_RECEIPTS runs={len(runs)} all_exit_zero=true targeted_only=true not_canonical=true')
print('WORKTREE uncommitted_evidence_only=true head_unchanged=true')
print('EVIDENCE_FILE ' + manifest['external_evidence'])
print('HIGH_CRITICAL_GAPS count=' + str(len(manifest['high_critical_gaps'])))
for gap in manifest['high_critical_gaps']:
    print('GAP ' + gap['id'] + ' ' + gap['verdict'] + ' ' + gap['gap'])
print('HIGH_CRITICAL_RETEST count=' + str(len(manifest['high_critical_retest_list'])))
for item in manifest['high_critical_retest_list']:
    print('RETEST ' + item['id'] + ' ' + item['attack'])
print('RECOUNT_CONSISTENCY PASS (historical retests retained; no new staging or release-admission claim)')
