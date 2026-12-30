"""Source-bound evidence validation, not a Flutter or on-device test."""
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[4]
EV = Path(__file__).resolve().parent
REPORT = ROOT / 'docs/evidence/native/device-android-nokia-6-1-plus-20261207.md'
START = 'c18557b0d612f29086aba26739811227e3410fd9'
BASE = '744c0648c6eae4f773729a9765290713aed15eec'
LOCK = 'apps/flutter/pubspec.lock'


def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def normal(text):
    return ' '.join(text.split())


def payload(label):
    text = (EV / (label + '.txt')).read_text()
    return text.split('\n', 3)[3].rsplit('\nRESULT:', 1)[0].strip()


def row_objects(obj):
    if isinstance(obj, dict):
        yield obj
        for value in obj.values():
            yield from row_objects(value)
    elif isinstance(obj, list):
        for value in obj:
            yield from row_objects(value)


def blocks(text):
    text = text.split('packages:\n', 1)[1].split('sdks:\n', 1)[0]
    return dict(re.findall(r'(?ms)^  (\w+):\n(.*?)(?=^  \w+:|\Z)', text))


def main():
    commands = [json.loads(line) for line in (EV / 'r5-commands.jsonl').read_text().splitlines()]
    labels = {record['label']: record for record in commands}
    assert len(commands) == len(labels)
    expected = {
        '00-source': 0, '01-device-facts': 1, '02-initial-package': 0,
        '03-initial-reverse': 0, '04-sdk': 0, '05-device-state': 0,
        '06-product-base': 1, '10-generate-sdk': 0, '11-sdk-tracked-scope': 0,
        '12-generate-app': 0, '13-stop-owned-generator': 1,
        '14-tracked-generator-diff': 1, '90-final-device-state': 0,
        '91-final-package': 0, '92-final-reverse': 0, '93-tracked-status': 0,
    }
    for suffix, rc in expected.items():
        label = 'r5-' + suffix
        record = labels[label]
        text = (EV / record['output_file']).read_text()
        assert text.startswith('COMMAND: ' + record['command'] + '\nCWD: ' + record['cwd'] + '\n')
        assert f'OWNED_PID: {record["pid"]}\n' in text
        assert record['exit_code'] == rc and record['timed_out'] is False
        assert f'RESULT: {label} exit_code={rc} timed_out=false' in text
    for record in commands:
        cmd = record['command']
        if cmd.startswith('adb '):
            assert cmd.startswith('adb -s DRGGAM2872506159 ')
            assert ' uninstall ' not in cmd and ' install ' not in cmd
            assert ' reverse ' not in cmd or cmd.endswith(' reverse --list')
        if 'development/flutter' in cmd:
            assert '/Users/milto/development/flutter-3.44.2/bin/' in cmd
            assert 'FLUTTER_SUPPRESS_ANALYTICS=true ' in cmd
            assert cmd.endswith('dart run build_runner build') or cmd.endswith('flutter --version')
        assert not re.search(r'\bflutter (test|build|run|install)\b', cmd)
    print('COMMANDS: retained raw outputs match command/cwd/PID/exit records; no Flutter build/test/install command ran.')

    sdk = labels['r5-10-generate-sdk']
    app = labels['r5-12-generate-app']
    for record, directory in ((sdk, 'packages/dart-sdk'), (app, 'apps/flutter')):
        assert record['cwd'] == str(ROOT / directory)
        assert record['command'] == 'FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build'
        assert 'Built with build_runner/aot' in payload(record['label'])
        assert "Failed to resolve symbol 'kDartIsolateSnapshotData'" not in payload(record['label'])
    assert 'wrote 2783 outputs.' in payload(app['label'])
    assert 'kill: 42380: No such process' in payload('r5-13-stop-owned-generator')
    assert app['pid'] == 42380
    print('GENERATION: SDK and app canonical generators both exited 0; tracked lockfile drift triggers mandatory stop.')

    old_lock = git('show', START + ':' + LOCK)
    new_lock = (ROOT / LOCK).read_text()
    before, after = blocks(old_lock), blocks(new_lock)
    expected_versions = {
        'intl': ('0.20.3', '0.20.2'), 'matcher': ('0.12.20', '0.12.19'),
        'meta': ('1.19.0', '1.18.0'), 'test': ('1.31.1', '1.31.0'),
        'test_api': ('0.7.12', '0.7.11'), 'test_core': ('0.6.18', '0.6.17'),
        'vector_math': ('2.4.4', '2.2.0'),
    }
    assert before.keys() == after.keys()
    assert {name for name in before if before[name] != after[name]} == set(expected_versions)
    for name, (old, new) in expected_versions.items():
        assert f'version: "{old}"' in before[name]
        assert f'version: "{new}"' in after[name]
        strip_fields = lambda block: re.sub(r'(?m)^\s+(sha256|version):.*\n', '', block)
        assert strip_fields(before[name]) == strip_fields(after[name])
        print(f'LOCK_DRIFT: {name} {old} -> {new}')
    assert (EV / 'r5-pubspec-lock.diff').read_text() == git('diff', START, '--', LOCK)
    assert set(git('diff', '--name-only', START, '--', 'apps/flutter', 'packages/dart-sdk', 'backend/openapi.json').splitlines()) == {LOCK}
    assert LOCK not in git('diff', '--cached', '--name-only').splitlines()
    print('BLOCKER: tracked apps/flutter/pubspec.lock changed during app generation; retained diff matches exactly and lockfile is unstaged.')

    report = REPORT.read_text()
    current, historical = report.split('## Historical round-4 take-2 report (superseded execution narrative)\n\n', 1)
    original = git('show', START + ':' + str(REPORT.relative_to(ROOT)))
    assert historical == original.split('# Nokia 6.1 Plus Android device evidence — 2026-12-07\n\n', 1)[1]
    inventory = json.loads((EV / 'r5-leg-results.json').read_text())
    assert inventory['observed_head'] == START and inventory['base_commit'] == BASE
    assert inventory['generation_attempts_this_session'] == 2
    assert inventory['builds_run'] == inventory['device_tests_run'] == inventory['phone_mutations'] == 0
    expected_ids = ({f'ADR-012 D{n}' for n in range(1, 8)}
                    | {f'ADR-011 device {n}' for n in range(9, 16)}
                    | {f'Flow {name}_flow_test.dart' for name in ('attendance', 'grade_entry', 'offline_sync')}
                    | {'G5.4', 'G5.6', 'G5.7', 'Native TLS lab', 'Native target/security matrix'})
    legs = inventory['legs']
    assert len(legs) == len(expected_ids) == 22
    assert {leg['id'] for leg in legs} == expected_ids
    adr12 = (ROOT / 'docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md').read_text()
    adr11 = (ROOT / 'docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md').read_text()
    rows = json.loads((ROOT / 'docs/evidence/preflight-v1-rows-20261130.json').read_text())
    rows_by_id = {obj['id']: obj for obj in row_objects(rows) if obj.get('id') in ('G5.4', 'G5.6', 'G5.7')}
    for leg in legs:
        assert leg['status'] == 'NOT RUN' and leg['can_run_now'] is False
        assert leg['command'] is None and leg['exit_code'] is None
        assert '| ' + leg['id'] + ' |' in current
        assert normal(leg['closing_rule']) in normal(report)
        assert leg['act_needed'] and leg['source'] and leg['can_run_within_current_limits']
        assert leg['raw_output'] == ['r5-12-generate-app.txt', 'r5-14-tracked-generator-diff.txt']
        if leg['id'].startswith('ADR-012 '):
            key = leg['id'].split()[-1]
            row = next(line for line in adr12.splitlines() if line.startswith(f'| {key} |'))
            assert normal(row.split('|', 3)[3].rsplit('|', 1)[0]) == normal(leg['closing_rule'])
        elif leg['id'].startswith('ADR-011 '):
            number = leg['id'].split()[-1]
            match = re.search(rf'(?ms)^{number}\. (.*?)(?=^\d+\. |\nThese records)', adr11)
            assert match is not None and normal(match.group(1)) == normal(leg['closing_rule'])
        elif leg['id'] in rows_by_id:
            assert leg['closing_rule'] == rows_by_id[leg['id']]['to_close']
    print('INVENTORY: 22 legs remain NOT RUN; ADR/preflight closing rules match current sources; prior report preserved verbatim.')

    facts = payload('r5-01-device-facts')
    assert 'Nokia 6.1 Plus\n10\n29\narm64-v8a\nsdm660\nqcom' in facts
    assert 'MemTotal:        5870700 kB' in facts
    assert len(re.findall(r'(?m)^processor\s*:', facts)) == 8
    assert 'Qualcomm Technologies, Inc SDM636' in facts
    assert '46242008' in facts and facts.endswith('false\nfalse')
    assert payload('r5-05-device-state') == payload('r5-90-final-device-state') == 'device'
    for suffix in ('02-initial-package', '03-initial-reverse', '91-final-package', '92-final-reverse'):
        assert payload('r5-' + suffix) == ''
    print('DEVICE: Nokia 6.1 Plus, Android 10/API 29, 5870700 kB RAM; actual obtained-key security level NOT MEASURED.')
    print('CLEANUP: final serial state device; BrightPath package list empty; adb reverse list empty (each exit 0).')
    changed = set(git('diff', '--name-only', START).splitlines())
    changed.update(git('ls-files', '--others', '--exclude-standard').splitlines())
    assert all(path.startswith('docs/evidence/') or path == LOCK for path in changed)
    git('diff', '--check', START)
    print('SCOPE: evidence paths plus the reported uncommitted generator-written pubspec.lock; no other tracked product drift.')
    print('REPORT: docs/evidence/native/device-android-nokia-6-1-plus-20261207.md')
    print('VALIDATION: evidence consistency PASS; no device-leg PASS or performance measurement claimed.')


if __name__ == '__main__':
    main()
