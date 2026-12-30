"""Debug-only, same-package encrypted-store inspection; never read a key."""
from pathlib import Path
import shlex
import subprocess

ROOT = Path(__file__).resolve().parents[4]
ADB = ['adb', '-s', 'DRGGAM2872506159']
PKG = 'school.brightpath.brightpath'
DEST = ROOT / 'apps/flutter/build/r6-store-inspection-v3'


def main():
    DEST.mkdir(parents=True, exist_ok=False)
    inspected = 0
    missing = 0
    for suffix in ['', '-wal', '-shm']:
        relative = 'app_flutter/brightpath.sqlite' + suffix
        remote = 'run-as ' + PKG + ' /system/bin/sh -c ' + shlex.quote('test -f ' + relative)
        exists_command = ADB + ['shell', remote]
        print('QUERY: ' + shlex.join(exists_command), flush=True)
        exists = subprocess.run(exists_command, capture_output=True, text=True, timeout=30)
        print('QUERY_EXIT_CODE: ' + str(exists.returncode), flush=True)
        if exists.stderr:
            print(exists.stderr.strip(), flush=True)
        assert not exists.stderr.strip(), 'existence probe errored; do not classify the file as absent'
        if exists.returncode == 1:
            print('STORE_FILE: ' + relative + ' NOT INSPECTED (absent)', flush=True)
            missing += 1
            continue
        assert exists.returncode == 0, 'remote existence check failed'
        stat_command = ADB + ['shell', 'run-as', PKG, 'stat', '-c', '%s', relative]
        print('QUERY: ' + shlex.join(stat_command), flush=True)
        metadata = subprocess.run(stat_command, capture_output=True, text=True, timeout=30)
        print(metadata.stdout.strip(), flush=True)
        print('QUERY_EXIT_CODE: ' + str(metadata.returncode), flush=True)
        assert metadata.returncode == 0 and metadata.stdout.strip().isdigit()
        expected_size = int(metadata.stdout.strip())
        assert expected_size >= 16, 'file too short for a database-header observation'
        command = ADB + ['exec-out', 'run-as', PKG, 'cat', relative]
        print('QUERY: ' + shlex.join(command), flush=True)
        result = subprocess.run(command, capture_output=True, timeout=30)
        print('QUERY_EXIT_CODE: ' + str(result.returncode), flush=True)
        if result.returncode:
            print(result.stderr.decode(errors='replace').strip(), flush=True)
            print('STORE_FILE: ' + relative + ' NOT INSPECTED', flush=True)
            missing += 1
            continue
        assert len(result.stdout) == expected_size, 'exec-out payload does not match remote file size'
        assert not result.stdout.startswith(b'cat:'), 'exec-out returned an error message, not file bytes'
        file = DEST / ('brightpath.sqlite' + suffix)
        file.write_bytes(result.stdout)
        plaintext = result.stdout.startswith(b'SQLite format 3\x00')
        print(f'STORE_FILE: {relative} bytes={len(result.stdout)} sqlite_header={str(plaintext).lower()}', flush=True)
        command = ['sqlite3', '-readonly', str(file), 'SELECT count(*) FROM sqlite_master;']
        print('QUERY: ' + shlex.join(command), flush=True)
        query = subprocess.run(command, capture_output=True, text=True, timeout=30)
        print(query.stdout.strip() or '(empty stdout)', flush=True)
        print(query.stderr.strip() or '(empty stderr)', flush=True)
        print('QUERY_EXIT_CODE: ' + str(query.returncode), flush=True)
        assert not plaintext and query.returncode != 0, 'unencrypted database or readable without key'
        inspected += 1
    print(f'STORE_INSPECTION: inspected={inspected} unavailable={missing}; debug subset only, not ADR-011 device 9 closure', flush=True)
    assert inspected > 0, 'no database file was inspected'


if __name__ == '__main__':
    main()
