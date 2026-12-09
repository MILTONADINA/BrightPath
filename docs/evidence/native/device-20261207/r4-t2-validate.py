"""Validate this take's evidence only; never a Flutter/device-test proof."""
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[4]
EV = Path(__file__).resolve().parent
PREFIX = 'r4-t2'
REPORT = ROOT / 'docs/evidence/native/device-android-nokia-6-1-plus-20261207.md'
BASE = '744c0648c6eae4f773729a9765290713aed15eec'
START = '00d4c1c4ebffb2ccbd3ff60fa53a3c62873c8127'
ERROR = "error: device 'DRGGAM2872506159' not found"


def git(*args):
    return subprocess.run(
        ['git', *args], cwd=ROOT, capture_output=True, text=True, check=True,
    ).stdout


def normal(text):
    return ' '.join(text.split())


def row_objects(obj):
    if isinstance(obj, dict):
        yield obj
        for value in obj.values():
            yield from row_objects(value)
    elif isinstance(obj, list):
        for value in obj:
            yield from row_objects(value)


def main():
    commands = json.loads((EV / (PREFIX + '-commands.json')).read_text())
    inventory = json.loads((EV / (PREFIX + '-leg-results.json')).read_text())
    report = REPORT.read_text()
    current, historical = report.split(
        '## Historical round-4 report (superseded execution narrative)\n', 1,
    )
    original = git('show', START + ':' + str(REPORT.relative_to(ROOT)))
    assert historical == original.split('## Current continuation: round 4\n', 1)[1]
    print('HISTORY: prior report preserved verbatim below the superseded heading.')

    expected_suffixes = {
        '00-source': 0, '01-device-facts': 1, '02-device-state-retry': 1,
        '03-sdk': 0, '11-product-scope': 0, '90-final-device-state': 1,
    }
    assert set(commands) == {PREFIX + '-' + suffix for suffix in expected_suffixes}
    for suffix, expected_rc in expected_suffixes.items():
        label = PREFIX + '-' + suffix
        record = commands[label]
        log = (EV / (label + '.txt')).read_text()
        assert record['exit_code'] == expected_rc, label
        assert record['cwd'] == str(ROOT), label
        assert 'COMMAND: ' + record['command'] in log, label
        assert 'CWD: ' + record['cwd'] in log, label
        assert record['output'] in log, label
        assert f'RESULT: {label} exit_code={expected_rc}' in log, label
        if expected_rc == 1:
            assert ERROR in record['output'], label
        if 'adb ' in record['command']:
            assert 'adb -s DRGGAM2872506159 ' in record['command']
    assert commands[PREFIX + '-02-device-state-retry']['command'] == 'adb -s DRGGAM2872506159 get-state'
    assert commands[PREFIX + '-90-final-device-state']['command'] == 'adb -s DRGGAM2872506159 get-state'
    assert commands[PREFIX + '-03-sdk']['command'] == 'FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter --version'
    print('DEVICE: initial query, direct retry and final query report the designated serial not found (exit 1).')
    print('BLOCKER: ' + ERROR)

    expected_ids = (
        {f'ADR-012 D{n}' for n in range(1, 8)}
        | {f'ADR-011 device {n}' for n in range(9, 16)}
        | {f'Flow {name}_flow_test.dart' for name in ('attendance', 'grade_entry', 'offline_sync')}
        | {'G5.4', 'G5.6', 'G5.7', 'Native TLS lab', 'Native target/security matrix'}
    )
    legs = inventory['legs']
    assert len(legs) == len(expected_ids) == 22
    assert {leg['id'] for leg in legs} == expected_ids
    adr12 = (ROOT / 'docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md').read_text()
    adr11 = (ROOT / 'docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md').read_text()
    rows = json.loads((ROOT / 'docs/evidence/preflight-v1-rows-20261130.json').read_text())
    rows_by_id = {
        obj['id']: obj for obj in row_objects(rows)
        if obj.get('id') in ('G5.4', 'G5.6', 'G5.7')
    }
    for leg in legs:
        assert leg['status'] == 'NOT RUN' and leg['can_run_now'] is False
        assert leg['command'] is None and leg['exit_code'] is None
        assert leg['act_needed'] and leg['source'] and leg['can_run_within_current_limits']
        assert '(currently blocked by exit 250)' not in leg['can_run_within_current_limits']
        assert '| ' + leg['id'] + ' |' in current
        assert normal(leg['closing_rule']) in normal(report)
        for filename in leg['raw_output']:
            assert filename in {PREFIX + '-01-device-facts.txt', PREFIX + '-02-device-state-retry.txt'}
            assert (EV / filename).is_file()
        if leg['id'].startswith('ADR-012 '):
            device_id = leg['id'].split()[-1]
            row = next(line for line in adr12.splitlines() if line.startswith(f'| {device_id} |'))
            rule = row.split('|', 3)[3].rsplit('|', 1)[0].strip()
            assert normal(rule) == normal(leg['closing_rule']), leg['id']
        elif leg['id'].startswith('ADR-011 '):
            number = leg['id'].split()[-1]
            match = re.search(rf'(?ms)^{number}\. (.*?)(?=^\d+\. |\nThese records)', adr11)
            assert match is not None, leg['id']
            assert normal(match.group(1)) == normal(leg['closing_rule']), leg['id']
        elif leg['id'] in rows_by_id:
            assert rows_by_id[leg['id']]['to_close'] == leg['closing_rule']
    print('INVENTORY: 22 legs are NOT RUN; closing rules and remaining acts retained; no device-leg PASS.')
    print('RULES: ADR-012 D1-D7, ADR-011 device 9-15 and G5.4/G5.6/G5.7 match current sources.')

    assert inventory['observed_head'] == START
    assert inventory['base_commit'] == BASE
    assert inventory['generation_attempts_this_session'] == 0
    assert inventory['builds_run'] == inventory['device_tests_run'] == inventory['phone_mutations'] == 0
    assert 'Neither\ncanonical generator was run in this take' in current
    assert 'Current package and mapping state could not be read' in current
    print('EXECUTION: no generation, build, install, device test or performance measurement ran in this take.')
    print('CLEANUP: no phone mutation made in this take; current package/mapping state unavailable, not verified clean.')

    git('diff', '--exit-code', BASE, '--', 'apps/flutter', 'packages/dart-sdk', 'backend/openapi.json')
    changed = set(git('diff', '--name-only', START).splitlines())
    changed.update(git('ls-files', '--others', '--exclude-standard').splitlines())
    assert changed and all(path.startswith('docs/evidence/') for path in changed)
    git('diff', '--check', START)
    print('SCOPE: only docs/evidence paths changed; tracked Flutter/SDK/OpenAPI unchanged from product base.')
    print('REPORT: docs/evidence/native/device-android-nokia-6-1-plus-20261207.md')
    print('VALIDATION: evidence consistency PASS; not a Flutter/device-test PASS.')


if __name__ == '__main__':
    main()
