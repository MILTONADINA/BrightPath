"""Bounded, sequential evidence runner. No credentials accepted or printed."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[4]
EVIDENCE = Path(__file__).resolve().parent
FLUTTER = '/Users/milto/development/flutter-3.44.2/bin/flutter'
DART = '/Users/milto/development/flutter-3.44.2/bin/dart'
SERIAL = 'DRGGAM2872506159'
PKG = 'school.brightpath.brightpath'
DEFINES = [
    '--dart-define=SUPABASE_URL=https://bp-staging-b.localhost:19443',
    '--dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key',
    '--dart-define=API_BASE_URL=https://bp-staging-b.localhost:19443/api/v1',
]


def redact(text):
    text = re.sub(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*', '[JWT REDACTED]', text)
    text = re.sub(r'bpdevrt[A-Za-z0-9_.:-]*', '[SYNTHETIC REFRESH REDACTED]', text)
    return text


def run(label, args, cwd=ROOT, timeout=600):
    start = time.monotonic()
    env = dict(os.environ, FLUTTER_SUPPRESS_ANALYTICS='true', DART_SUPPRESS_ANALYTICS='true')
    # Bound Gradle workers; do not change the shared Gradle configuration.
    env['GRADLE_OPTS'] = env.get('GRADLE_OPTS', '') + ' -Dorg.gradle.workers.max=3 -Dorg.gradle.parallel=false'
    command = 'FLUTTER_SUPPRESS_ANALYTICS=true ' if args[0] in (FLUTTER, DART) else ''
    command += __import__('shlex').join(args)
    print('COMMAND: ' + command, flush=True)
    proc = subprocess.Popen(args, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    print(f'OWNED_PID: {proc.pid}', flush=True)
    timed_out = False
    try:
        raw = proc.communicate(timeout=timeout)[0]
    except subprocess.TimeoutExpired:
        timed_out = True
        # Only this runner's recorded direct child is signalled.
        proc.terminate()
        try:
            raw = proc.communicate(timeout=15)[0]
        except subprocess.TimeoutExpired:
            proc.kill()
            raw = proc.communicate(timeout=15)[0]
    output = redact(raw.decode('utf-8', errors='replace'))
    rc = 124 if timed_out else proc.returncode
    result = f'RESULT: {label} exit_code={rc} timed_out={str(timed_out).lower()}'
    text = f'COMMAND: {command}\nCWD: {cwd}\nOWNED_PID: {proc.pid}\n' + output + '\n' + result + '\n'
    path = EVIDENCE / (label + '.txt')
    if path.exists():
        raise RuntimeError(f'refusing to overwrite evidence: {path}')
    path.write_text(text)
    print(output, flush=True)
    print(result, flush=True)
    record = {'label': label, 'command': command, 'cwd': str(cwd), 'pid': proc.pid,
              'exit_code': rc, 'timed_out': timed_out, 'seconds': round(time.monotonic()-start, 3),
              'output_file': path.name}
    with (EVIDENCE / 'r2-commands.jsonl').open('a') as stream:
        stream.write(json.dumps(record) + '\n')
    return rc


def main():
    action = sys.argv[1]
    if action == 'generate':
        rc = run('r2-10-generate-sdk', [DART, 'run', 'build_runner', 'build'], ROOT/'packages/dart-sdk')
        if rc == 0:
            rc = run('r2-11-generate-app', [DART, 'run', 'build_runner', 'build'], ROOT/'apps/flutter')
    elif action == 'phase':
        phase = sys.argv[2]
        rc = run('r2-phase-' + phase, [FLUTTER, 'test', 'integration_test/adr012_device_custody_test.dart',
                 '-d', SERIAL, '--no-uninstall', '--concurrency=1', '--reporter=expanded',
                 '--dart-define=BP_ADR012_PHASE=' + phase,
                 '--dart-define=BP_ADR012_SDK=29', '--dart-define=BP_ADR012_STRONGBOX=0', *DEFINES],
                 ROOT/'apps/flutter')
    elif action == 'flow':
        flow = sys.argv[2]
        rc = run('r2-flow-' + flow, [FLUTTER, 'test', f'integration_test/{flow}_flow_test.dart',
                 '-d', SERIAL, '--concurrency=1', '--reporter=expanded', *DEFINES], ROOT/'apps/flutter')
    elif action == 'profile':
        rc = run('r2-profile-build', [FLUTTER, 'build', 'apk', '--profile', '--target-platform=android-arm64',
                 *DEFINES], ROOT/'apps/flutter')
    else:
        raise ValueError(action)
    sys.exit(rc)


if __name__ == '__main__':
    main()
