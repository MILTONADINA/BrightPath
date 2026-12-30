"""Permitted app-only subsets, sequential; no root/settings/backup/global logs.

D4 is run separately first. This driver never weakens a test assertion and
never treats an exit-zero harness subset as closure of a larger ADR rule.
"""
import importlib.util
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('capture', HERE / 'r6-run.py')
assert spec is not None and spec.loader is not None
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)
ROOT = capture.ROOT
APP = ROOT / 'apps/flutter'
FLUTTER = '/Users/milto/development/flutter-3.44.2/bin/flutter'
ADB = ['adb', '-s', 'DRGGAM2872506159']
PKG = 'school.brightpath.brightpath'
DEFINES = [
    '--dart-define=SUPABASE_URL=https://bp-staging-b.localhost:19443',
    '--dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key',
    '--dart-define=API_BASE_URL=https://bp-staging-b.localhost:19443/api/v1',
]


def host(label, *args):
    rc = capture.run(label, ROOT, 60, ADB + list(args))
    if rc:
        raise RuntimeError(f'blocked by phone command {label}, exit {rc}')


def phase(label, name):
    return capture.run(label, APP, 600, [
        FLUTTER, 'test', 'integration_test/adr012_device_custody_test.dart',
        '-d', 'DRGGAM2872506159', '--reporter=expanded', '--no-uninstall',
        '--dart-define=BP_ADR012_PHASE=' + name,
    ] + DEFINES)


def group(label, names, expected_kill=False):
    host(label + '-fresh', 'uninstall', PKG)
    for index, name in enumerate(names):
        rc = phase(label + '-' + name, name)
        if name == 'd2-rotate-kill' and expected_kill:
            text = (HERE / (label + '-' + name + '.txt')).read_text()
            if rc in (0, 124) or 'provider rotated; SIGKILL before persist' not in text:
                print('DEPENDENT_PHASES_NOT_RUN: D2 kill-window prerequisite not observed', flush=True)
                return
        elif rc:
            print(f'DEPENDENT_PHASES_NOT_RUN: {label} stops after {name}, exit {rc}', flush=True)
            host(label + '-failed-stop', 'shell', 'am', 'force-stop', PKG)
            return
        if index < len(names) - 1:
            host(label + '-' + name + '-stop', 'shell', 'am', 'force-stop', PKG)


def main():
    group('r6-30-d1', ['d1-login', 'd1-restart', 'd1-logout'])
    for number, name in enumerate(['attendance', 'grade_entry', 'offline_sync'], 40):
        label = f'r6-{number}-{name}-flow'
        rc = capture.run(label, APP, 600, [
            FLUTTER, 'test', f'integration_test/{name}_flow_test.dart',
            '-d', 'DRGGAM2872506159', '--reporter=expanded', '--no-uninstall',
        ] + DEFINES)
        print(f'FLOW_COMMAND_EXIT: {name} {rc}', flush=True)
        host(label + '-stop', 'shell', 'am', 'force-stop', PKG)
    group('r6-50-d6', ['d6-a-offline', 'd6-b-signin', 'd6-a-again'])
    group('r6-60-d5', ['d1-login', 'd5-extract'])
    group('r6-70-d2', ['d2-rotate-kill', 'd2-after-kill', 'd2-verify'], expected_kill=True)
    print('DEVICE_SUBSET_DRIVER: finished; consult each raw exit and full closing rule', flush=True)


if __name__ == '__main__':
    main()
