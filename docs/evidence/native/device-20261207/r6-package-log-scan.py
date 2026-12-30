"""Package-UID-only log scan. No global logcat or crash-dropbox read."""
from pathlib import Path
import re
import shlex
import subprocess

HERE = Path(__file__).resolve().parent
ADB = ['adb', '-s', 'DRGGAM2872506159']
PKG = 'school.brightpath.brightpath'


def main():
    command = ADB + ['shell', 'pm', 'list', 'packages', '-U', PKG]
    print('QUERY: ' + shlex.join(command), flush=True)
    result = subprocess.run(command, capture_output=True, text=True, timeout=30)
    print(result.stdout.strip(), flush=True)
    print('QUERY_EXIT_CODE: ' + str(result.returncode), flush=True)
    match = re.fullmatch(r'package:' + re.escape(PKG) + r' uid:(\d+)', result.stdout.strip())
    assert result.returncode == 0 and match is not None, 'exact package UID unavailable'
    uid = match[1]
    command = ADB + ['logcat', '-d', '--uid=' + uid, '-v', 'threadtime']
    print('QUERY: ' + shlex.join(command), flush=True)
    result = subprocess.run(command, capture_output=True, text=True, timeout=30)
    print('QUERY_EXIT_CODE: ' + str(result.returncode), flush=True)
    if result.returncode:
        print(result.stderr.strip(), flush=True)
        raise RuntimeError('package-UID filter failed; do not fall back to global logs')
    jwt = r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*'
    refresh = r'bpdevrt[A-Za-z0-9_.:-]*'
    jwt_count = len(re.findall(jwt, result.stdout))
    refresh_count = len(re.findall(refresh, result.stdout))
    safe = re.sub(jwt, '[JWT REDACTED]', result.stdout)
    safe = re.sub(refresh, '[SYNTHETIC REFRESH REDACTED]', safe)
    file = HERE / 'r6-d1-package-uid-logcat.txt'
    assert not file.exists(), 'refuse to overwrite package log evidence'
    file.write_text('COMMAND: ' + shlex.join(command) + '\nREDACTION: JWT and synthetic refresh values only\n' + safe)
    print(f'PACKAGE_LOG_SCAN: uid={uid} lines={len(result.stdout.splitlines())} jwt_shaped={jwt_count} synthetic_refresh={refresh_count}', flush=True)
    print('PACKAGE_LOG_FILE: ' + file.name, flush=True)
    assert jwt_count == refresh_count == 0, 'credential-shaped bytes in package log'


if __name__ == '__main__':
    main()
