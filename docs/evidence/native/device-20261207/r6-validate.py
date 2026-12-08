"""Validate fresh Nokia evidence consistency; not a product/release gate."""
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[4]
EV = Path(__file__).resolve().parent
REPORT = ROOT / 'docs/evidence/native/device-android-nokia-6-1-plus-20261207.md'
START = '914aaf734293da2f971747509cf1919c72cf6dba'


def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def normal(text):
    return ' '.join(text.split())


def objects(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from objects(child)
    elif isinstance(value, list):
        for child in value:
            yield from objects(child)


def main():
    commands = [json.loads(line) for line in (EV / 'r6-commands.jsonl').read_text().splitlines()]
    by_label = {row['label']: row for row in commands}
    assert len(commands) == len(by_label)
    payloads = {}
    for row in commands:
        text = (EV / row['output_file']).read_text()
        assert text.startswith('COMMAND: ' + row['command'] + '\nCWD: ' + row['cwd'] + '\n')
        assert 'OWNED_PID: ' + str(row['pid']) + '\n' in text
        footer = f'RESULT: {row["label"]} exit_code={row["exit_code"]} timed_out={str(row["timed_out"]).lower()}'
        assert footer in text
        assert not re.search(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*', text)
        if 'The Dart VM service is listening on ' in text:
            assert '[LOCAL VM SERVICE AUTH REDACTED]/' in text
        payloads[row['label']] = text.split('\n', 3)[3].rsplit('\nRESULT:', 1)[0].strip()
        if row['command'].startswith('adb '):
            assert row['command'].startswith('adb -s DRGGAM2872506159 ')
        if '/bin/flutter ' in row['command']:
            assert row['command'].startswith('FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter ')
            if ' flutter test ' in row['command'].replace('/bin/flutter ', ' flutter '):
                assert '-d DRGGAM2872506159' in row['command']
    print(f'COMMANDS: {len(commands)} raw logs match exact command/cwd/PID/exit records; no credential-shaped JWT printed.')
    archive = json.loads((EV / 'r6-output-whitespace-originals.json').read_text())
    assert len(archive['files']) == 27
    notice = 'NORMALIZATION: trailing horizontal whitespace removed; exact pre-normalization bytes are archived in r6-output-whitespace-originals.json.\n'
    for name, record in archive['files'].items():
        assert name.startswith('r6-') and name.endswith('.txt')
        raw = base64.b64decode(record['base64'], validate=True)
        assert hashlib.sha256(raw).hexdigest() == record['sha256']
        original = raw.decode('utf-8')
        trimmed = re.sub(r'[ \t]+(?=\r?$)', '', original, flags=re.MULTILINE)
        header = trimmed.split('\n', 3)
        expected = '\n'.join(header[:3]) + '\n' + notice + header[3]
        assert (EV / name).read_text() == expected
        assert not re.search(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*', original)
    print('OUTPUT FORMAT: 27 normalized text captures exactly reconstruct from the SHA-256-checked pre-normalization archive; values and exit records preserved.')
    for name in ['r6-10-generate-sdk', 'r6-12-generate-app']:
        assert by_label[name]['exit_code'] == 0 and not by_label[name]['timed_out']
        assert 'Built with build_runner/aot' in payloads[name]
    assert by_label['r6-13-generators-tracked-scope']['exit_code'] == 0
    assert not git('diff', '--name-only', START, '--', 'apps/flutter', 'packages/dart-sdk').strip()
    print('GENERATION: both pinned canonical generators exited 0; no tracked Flutter/SDK drift.')

    report = REPORT.read_text()
    prefix, historical = report.split('## Historical round-5 report (superseded execution narrative)\n\n', 1)
    old_report = git('show', START + ':' + str(REPORT.relative_to(ROOT)))
    assert historical == old_report.split('# Nokia 6.1 Plus Android device evidence — 2026-12-07\n\n', 1)[1]
    inventory = json.loads((EV / 'r6-leg-results.json').read_text())
    assert inventory['observed_head'] == START
    expected = ({f'ADR-012 D{n}' for n in range(1, 8)}
                | {f'ADR-011 device {n}' for n in range(9, 16)}
                | {f'Flow {n}_flow_test.dart' for n in ['attendance', 'grade_entry', 'offline_sync']}
                | {'G5.4', 'G5.6', 'G5.7', 'Native TLS lab', 'Native target/security matrix'})
    assert len(inventory['legs']) == len(expected) == 22
    assert {row['id'] for row in inventory['legs']} == expected
    adr12 = (ROOT / 'docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md').read_text()
    adr11 = (ROOT / 'docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md').read_text()
    preflight = json.loads((ROOT / 'docs/evidence/preflight-v1-rows-20261130.json').read_text())
    rows = {row['id']: row for row in objects(preflight) if row.get('id') in ['G5.4', 'G5.6', 'G5.7']}
    for leg in inventory['legs']:
        assert leg['status'] in ['PASS', 'FAIL', 'NOT RUN']
        assert leg['act_needed'] and leg['source']
        assert normal(leg['closing_rule']) in normal(prefix)
        if leg['id'].startswith('ADR-012 '):
            key = leg['id'].split()[-1]
            rule = next(line for line in adr12.splitlines() if line.startswith(f'| {key} |')).split('|', 3)[3].rsplit('|', 1)[0]
            assert normal(rule) == normal(leg['closing_rule'])
        elif leg['id'].startswith('ADR-011 '):
            n = leg['id'].split()[-1]
            match = re.search(rf'(?ms)^{n}\. (.*?)(?=^\d+\. |\nThese records)', adr11)
            assert match is not None and normal(match[1]) == normal(leg['closing_rule'])
        elif leg['id'] in rows:
            assert leg['closing_rule'] == rows[leg['id']]['to_close']
        for execution in leg['executions']:
            record = by_label[execution['label']]
            assert execution['command'] == record['command']
            assert execution['exit_code'] == record['exit_code']
            assert execution['raw_output'] == record['output_file']
            if execution['status'] == 'PASS':
                assert record['exit_code'] == 0 and not record['timed_out']
                if '/bin/flutter test ' in record['command']:
                    assert 'All tests passed!' in payloads[record['label']]
        if leg['status'] == 'PASS':
            assert leg['executions'] and all(x['status'] == 'PASS' for x in leg['executions'])
    print('INVENTORY: 22 source-bound closing rules and per-command dispositions checked; historical report preserved.')
    d4 = payloads['r6-21-d4']
    assert by_label['r6-21-d4']['exit_code'] == 0
    assert 'security_level=secure_hardware_unspecified sdk=29 strongbox_feature=0 persisted_refresh=true proxy_key=false refusal=none' in d4
    print('D4 SUBSET: exit 0; real KeyInfo reports secure_hardware_unspecified, not an invented StrongBox/TEE classification.')
    for label in ['r6-30-d1-d1-login', 'r6-30-d1-d1-restart', 'r6-30-d1-d1-logout',
                  'r6-60-d5-d1-login', 'r6-60-d5-d5-extract',
                  'r6-50-d6-d6-a-offline', 'r6-50-d6-d6-b-signin', 'r6-50-d6-d6-a-again',
                  'r6-70-d2-d2-after-kill', 'r6-70-d2-d2-verify']:
        assert by_label[label]['exit_code'] == 0 and not by_label[label]['timed_out']
        assert 'All tests passed!' in payloads[label]
    assert by_label['r6-70-d2-d2-rotate-kill']['exit_code'] == 79
    assert 'provider rotated; SIGKILL before persist' in payloads['r6-70-d2-d2-rotate-kill']
    print('CUSTODY SUBSETS: D1 login/restart/logout, D5 same-UID, D6 A/B/A and D2 recovery exited 0; intentional D2 kill exited 79, not PASS.')
    for label in ['r6-40-attendance-flow', 'r6-41-grade_entry-flow', 'r6-42-offline_sync-flow']:
        assert by_label[label]['exit_code'] == 124 and by_label[label]['timed_out']
        assert 'No tests ran.' in payloads[label]
    print('FLOWS: attendance, grade_entry and offline_sync each exceeded the 600-second bound; exit 124; No tests ran.')
    for label in ['r6-50-d6-d6-a-again', 'r6-70-d2-d2-after-kill']:
        assert 'o10_delivered=false' in payloads[label]
    assert 'a_rows_kept=1' in payloads['r6-50-d6-d6-a-again']
    assert 'retained=1' in payloads['r6-70-d2-d2-after-kill']
    print('FINDING: D2 and D6 retain one synthetic A intent but report o10_delivered=false; full delivery closing rules are not satisfied.')
    store_leg = next(leg for leg in inventory['legs'] if leg['id'] == 'ADR-011 device 9')
    rejected = next(item for item in store_leg['executions'] if item['label'] == 'r6-76-debug-store')
    assert rejected['status'] == 'FAIL' and rejected['exit_code'] == 0
    assert 'both 66-byte sidecars are cat error messages' in payloads['r6-76a-reject-sidecar-capture']
    assert 'run-as: exec failed for test: Permission denied' in payloads['r6-76c-store-probe-exit']
    assert by_label['r6-76f-debug-store']['exit_code'] == 0
    assert 'bytes=176128 sqlite_header=false' in payloads['r6-76f-debug-store']
    assert 'file is not a database (26)' in payloads['r6-76f-debug-store']
    assert 'STORE_INSPECTION: inspected=1 unavailable=2' in payloads['r6-76f-debug-store']
    print('STORE: rejected error-text sidecars; corrected size-checked probe inspects one encrypted debug database, with two absent sidecars; not full ADR-011 closure.')
    performance = EV / 'r6-profile-measurements.json'
    if performance.exists():
        measurements = json.loads(performance.read_text())
        assert measurements['runs'] == len(measurements['samples']) == 10
        assert measurements['threshold_pass'] is False
        assert measurements['first_real_sign_in_to_usable_screen'] == 'NOT MEASURED'
        assert measurements['fifty_learner_attendance_mark_and_submit'] == 'NOT MEASURED'
        print('PROFILE: ' + json.dumps({key: measurements[key] for key in ['runs', 'activity_total_median_ms', 'activity_total_p95_nearest_rank_ms', 'max_process_rss_high_water_kib', 'max_sampled_pss_kib']}, sort_keys=True))
        print('PERFORMANCE LIMIT: Activity launch is not usable-screen time; no real sign-in/50-learner measurement or adverse-network/threshold PASS.')
    observations = json.loads((EV / 'r6-profile-observations.json').read_text())
    assert observations['status'] == 'PARTIAL' and observations['threshold_pass'] is False
    assert observations['launch_retry']['wait_time_ms'] == 82148
    assert observations['launch_retry']['total_time_ms'] is None
    assert 'LaunchState: UNKNOWN (-1)' in payloads['r6-85-profile-launch-retry']
    assert 'WaitTime: 82148' in payloads['r6-85-profile-launch-retry']
    assert 'TotalTime:' not in payloads['r6-85-profile-launch-retry']
    assert observations['max_observed_process_rss_high_water_kib'] == 184696
    assert re.search(r'(?m)^VmHWM:\s*184696 kB', payloads['r6-86-profile-final-status'])
    assert observations['pss_snapshots_kib'] == [107220, 124815]
    assert observations['dns_error_log_line'] in payloads['r6-85-profile-logcat']
    assert "Failed host lookup: 'bp-staging-b.localhost'" in observations['dns_error_log_line']
    assert 'tcp:19443 tcp:19443' in payloads['r6-85-reverse-readback']
    print('PROFILE OBSERVATION: kernel RSS high-water 184696 kB; Activity WaitTime 82148 ms with UNKNOWN launch state and no TotalTime; not usable-screen latency.')
    print("NETWORK BLOCKER: app reports Failed host lookup: 'bp-staging-b.localhost'; no TLS override, real sign-in/50-learner result, adverse-network or budget PASS.")
    assert payloads['r6-90-final-device-state'] == 'device'
    assert payloads['r6-91-final-package'] == ''
    assert payloads['r6-92-final-reverse'] == ''
    for label in ['r6-90-final-device-state', 'r6-91-final-package', 'r6-92-final-reverse']:
        assert by_label[label]['exit_code'] == 0
    assert payloads['r6-90-final-device-state-t2'] == 'device'
    assert payloads['r6-91-final-package-t2'] == ''
    assert payloads['r6-92-final-reverse-t2'] == ''
    for label in ['r6-90-final-device-state-t2', 'r6-91-final-package-t2', 'r6-92-final-reverse-t2']:
        assert by_label[label]['exit_code'] == 0
    print('CLEANUP: final serial state device; BrightPath package list empty; adb reverse list empty (each exit 0).')
    changes = set(git('diff', '--name-only', START).splitlines())
    changes.update(git('ls-files', '--others', '--exclude-standard').splitlines())
    assert all(path.startswith('docs/evidence/') for path in changes)
    git('diff', '--check', START)
    print('SCOPE: evidence-only changes; no tracked product, generated-source, lockfile or threshold change.')
    print('REPORT: docs/evidence/native/device-android-nokia-6-1-plus-20261207.md')
    print('VALIDATION: evidence consistency PASS; not release approval or full ADR/roadmap closure.')


if __name__ == '__main__':
    main()
