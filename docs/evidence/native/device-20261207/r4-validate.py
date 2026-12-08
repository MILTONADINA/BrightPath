"""Read-only consistency check; this is not a Flutter/device-test runner."""
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[4]
EV = Path(__file__).resolve().parent
REPORT = ROOT / 'docs/evidence/native/device-android-nokia-6-1-plus-20261207.md'
BASE = '744c0648c6eae4f773729a9765290713aed15eec'
ERROR = "../../runtime/bin/snapshot_utils.cc: 269: error: Failed to resolve symbol 'kDartIsolateSnapshotData'"


def git(*args):
    result = subprocess.run(
        ['git', *args], cwd=ROOT, capture_output=True, text=True, check=True,
    )
    return result.stdout


def normal(text):
    return ' '.join(text.split())


def main():
    inventory = json.loads((EV / 'r4-leg-results.json').read_text())
    commands = json.loads((EV / 'r4-commands.json').read_text())
    report = REPORT.read_text()
    current_report = report.split('## Historical round-1 report', 1)[0]
    legs = inventory['legs']
    expected = (
        {f'ADR-012 D{n}' for n in range(1, 8)}
        | {f'ADR-011 device {n}' for n in range(9, 16)}
        | {f'Flow {f}_flow_test.dart' for f in ('attendance', 'grade_entry', 'offline_sync')}
        | {'G5.4', 'G5.6', 'G5.7', 'Native TLS lab', 'Native target/security matrix'}
    )
    assert {leg['id'] for leg in legs} == expected
    assert len(legs) == len(expected) == 22
    for leg in legs:
        assert leg['status'] == 'NOT RUN'
        assert leg['command'] is None and leg['exit_code'] is None
        assert leg['closing_rule'] and leg['source'] and leg['act_needed']
        assert 'authorization' not in leg['act_needed'].lower() or 'generation authorization' not in leg['act_needed'].lower()
        assert 'Permit SDK generation' not in leg['act_needed']
        assert f"| {leg['id']} |" in current_report
        assert normal(leg['closing_rule']) in normal(report)
        for name in leg['raw_output']:
            assert (EV / name).is_file()
    print('EVIDENCE: 22 leg records checked; all NOT RUN; zero device-leg PASS claims.')

    adr12_path = ROOT / 'docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md'
    adr11_path = ROOT / 'docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md'
    adr12 = adr12_path.read_text()
    adr11 = adr11_path.read_text()
    rows_path = ROOT / 'docs/evidence/preflight-v1-rows-20261130.json'
    rows = json.loads(rows_path.read_text())

    def row_objects(obj):
        if isinstance(obj, dict):
            yield obj
            for value in obj.values():
                yield from row_objects(value)
        elif isinstance(obj, list):
            for value in obj:
                yield from row_objects(value)

    rows_by_id = {
        obj['id']: obj for obj in row_objects(rows)
        if obj.get('id') in ('G5.4', 'G5.6', 'G5.7')
    }
    for leg in legs:
        if leg['id'].startswith('ADR-012 '):
            device_id = leg['id'].split()[-1]
            line = next(line for line in adr12.splitlines() if line.startswith(f'| {device_id} |'))
            rule = line.split('|', 3)[3].rsplit('|', 1)[0].strip()
            assert normal(rule) == normal(leg['closing_rule']), leg['id']
        elif leg['id'].startswith('ADR-011 '):
            number = leg['id'].split()[-1]
            match = re.search(
                rf'(?ms)^{number}\. (.*?)(?=^\d+\. |\nThese records)', adr11,
            )
            assert match is not None, leg['id']
            assert normal(match.group(1)) == normal(leg['closing_rule']), leg['id']
        elif leg['id'] in rows_by_id:
            assert rows_by_id[leg['id']]['to_close'] == leg['closing_rule']
    print('EVIDENCE: ADR-012 D1-D7, ADR-011 device 9-15 and G5.4/G5.6/G5.7 closing rules match current source.')

    generation = commands['r4-10-generate-sdk']
    assert generation['command'] == 'FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build'
    assert generation['cwd'] == str(ROOT / 'packages/dart-sdk')
    assert generation['exit_code'] == 250
    assert ERROR in generation['output']
    for label, command in commands.items():
        log = (EV / (label + '.txt')).read_text()
        assert 'COMMAND: ' + command['command'] in log
        assert f"RESULT: {label} exit_code={command['exit_code']}" in log
        assert command['exit_code'] == (250 if label == 'r4-10-generate-sdk' else 0)
    assert inventory['builds_run'] == inventory['device_tests_run'] == inventory['phone_mutations'] == 0
    assert inventory['generation_attempts_this_session'] == 1
    print('EXECUTION: canonical SDK generation exit=250; app generation/build/install/device tests NOT RUN.')
    print('BLOCKER: ' + ERROR)

    assert commands['r4-90-final-device-state']['output'].strip() == 'device'
    assert commands['r4-91-final-package']['output'].strip() == ''
    assert commands['r4-92-final-reverse']['output'].strip() == ''
    print('CLEANUP: phone connected; BrightPath package absent; adb reverse mappings absent.')

    historical = [json.loads(line) for line in (EV / 'r2-commands.jsonl').read_text().splitlines()]
    for record in historical:
        log = (EV / record['output_file']).read_text()
        assert 'COMMAND: ' + record['command'] in log
        assert f"RESULT: {record['label']} exit_code={record['exit_code']} timed_out={str(record['timed_out']).lower()}" in log
    print(f'EVIDENCE: {len(historical)} interrupted-run command records retain matching raw outputs; not counted as fresh tests.')

    git('diff', '--exit-code', BASE, '--', 'apps/flutter', 'packages/dart-sdk', 'backend/openapi.json')
    paths = set(git('diff', '--name-only', 'HEAD').splitlines())
    paths.update(git('ls-files', '--others', '--exclude-standard').splitlines())
    assert paths and all(path.startswith('docs/evidence/') for path in paths)
    git('diff', '--check')
    print('SCOPE: only docs/evidence paths changed; tracked Flutter/SDK/OpenAPI unchanged from product base.')
    for path in (adr12_path, adr11_path, rows_path):
        print(f'SOURCE_SHA256: {path.relative_to(ROOT)} {hashlib.sha256(path.read_bytes()).hexdigest()}')
    print('VALIDATION: evidence consistency PASS; not a Flutter or on-device test PASS.')


if __name__ == '__main__':
    main()
