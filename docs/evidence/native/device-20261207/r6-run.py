"""Sequential, bounded command capture for the authorized Nokia evidence lane."""
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[4]
EVIDENCE = Path(__file__).resolve().parent


def redact(text):
    text = re.sub(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*', '[JWT REDACTED]', text)
    text = re.sub(r'(The Dart VM service is listening on https?://[^/\s]+/)[^/\s]+/', r'\1[LOCAL VM SERVICE AUTH REDACTED]/', text)
    return re.sub(r'bpdevrt[A-Za-z0-9_.:-]*', '[SYNTHETIC REFRESH REDACTED]', text)


def run(label, cwd, timeout, args):
    path = EVIDENCE / (label + '.txt')
    if path.exists():
        raise RuntimeError('refusing to overwrite evidence: ' + str(path))
    env = dict(os.environ, FLUTTER_SUPPRESS_ANALYTICS='true', DART_SUPPRESS_ANALYTICS='true')
    env['GRADLE_OPTS'] = env.get('GRADLE_OPTS', '') + ' -Dorg.gradle.workers.max=3 -Dorg.gradle.parallel=false -Dorg.gradle.jvmargs=-Xmx2G'
    command = shlex.join(args)
    if args[0].startswith('/Users/milto/development/flutter-3.44.2/bin/'):
        command = 'FLUTTER_SUPPRESS_ANALYTICS=true ' + command
    started = time.monotonic()
    print('COMMAND: ' + command, flush=True)
    print('CWD: ' + str(cwd), flush=True)
    proc = subprocess.Popen(args, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    print(f'OWNED_PID: {proc.pid}', flush=True)
    timed_out = False
    try:
        raw = proc.communicate(timeout=timeout)[0]
    except subprocess.TimeoutExpired:
        timed_out = True
        proc.terminate()
        try:
            raw = proc.communicate(timeout=15)[0]
        except subprocess.TimeoutExpired:
            proc.kill()
            raw = proc.communicate(timeout=15)[0]
    output = redact(raw.decode('utf-8', errors='replace'))
    rc = 124 if timed_out else proc.returncode
    result = f'RESULT: {label} exit_code={rc} timed_out={str(timed_out).lower()}'
    path.write_text(f'COMMAND: {command}\nCWD: {cwd}\nOWNED_PID: {proc.pid}\n' + output + '\n' + result + '\n')
    print(output, flush=True)
    print(result, flush=True)
    record = dict(label=label, command=command, cwd=str(cwd), pid=proc.pid, exit_code=rc,
                  timed_out=timed_out, seconds=round(time.monotonic()-started, 3), output_file=path.name)
    with (EVIDENCE / 'r6-commands.jsonl').open('a') as stream:
        stream.write(json.dumps(record) + '\n')
    return rc


if __name__ == '__main__':
    label, directory, seconds, *args = sys.argv[1:]
    sys.exit(run(label, ROOT / directory, int(seconds), args))