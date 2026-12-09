"""Remaining permitted supplementary evidence, followed by scoped cleanup."""
import importlib.util
from pathlib import Path
import subprocess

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


def run(label, args, cwd=ROOT, seconds=60):
    return capture.run(label, cwd, seconds, args)


def test(label, file, extras=()):
    return run(label, [FLUTTER, 'test', 'integration_test/' + file,
                      '-d', 'DRGGAM2872506159', '--reporter=expanded', '--no-uninstall',
                      *extras, *DEFINES], APP, 600)


def main():
    reverse_added = False
    try:
        rc = run('r6-75-d3-fresh', ADB + ['uninstall', PKG])
        if rc:
            raise RuntimeError('D3 prerequisite uninstall failed; see r6-75-d3-fresh.txt')
        seed = test('r6-75-d3-seed', 'adr012_device_custody_test.dart', ['--dart-define=BP_ADR012_PHASE=d1-login'])
        if seed == 0:
            run('r6-76-debug-store', ['python3', str(HERE / 'r6-store-inspect.py')], seconds=180)
            rc = run('r6-75-d3-uninstall', ADB + ['uninstall', PKG])
            if rc:
                raise RuntimeError('D3 uninstall failed; see r6-75-d3-uninstall.txt')
            run('r6-75-d3-uninstall-readback', ADB + ['shell', 'pm', 'list', 'packages', PKG])
            test('r6-75-d3-reinstall', 'adr012_device_custody_test.dart', ['--dart-define=BP_ADR012_PHASE=d3-after-reinstall'])
        else:
            print('D3_STORE_DEPENDENT_STEPS: NOT RUN; d1-login seed failed', flush=True)
        test('r6-77-native-tls', 'native_transport_trust_test.dart')
        test('r6-78-native-target', 'native_target_artifact_matrix_test.dart')
        rc = run('r6-80-build-profile', [FLUTTER, 'build', 'apk', '--profile',
                                       '--target-platform=android-arm64', *DEFINES], APP, 1500)
        if rc:
            raise RuntimeError('Profile build blocked; see exact output in r6-80-build-profile.txt')
        apk = APP / 'build/app/outputs/flutter-apk/app-profile.apk'
        assert run('r6-81-profile-sha256', ['shasum', '-a', '256', str(apk)]) == 0
        # The prior package was installed only by this checkout's test commands.
        assert run('r6-82-profile-fresh', ADB + ['uninstall', PKG]) == 0
        assert run('r6-82-profile-install', ADB + ['install', '-r', str(apk)], seconds=180) == 0
        assert run('r6-82-profile-readback', ADB + ['shell', 'pm', 'path', PKG]) == 0
        assert run('r6-83-reverse-add', ADB + ['reverse', 'tcp:19443', 'tcp:19443']) == 0
        reverse_added = True
        assert run('r6-83-reverse-readback', ADB + ['reverse', '--list']) == 0
        run('r6-84-profile-measurements', ['python3', str(HERE / 'r6-profile-measure.py')], seconds=600)
    finally:
        # Do not clear global logs, alter settings, touch another app, or remove
        # mappings not created by this driver. Read back the exact scoped state.
        package = subprocess.run(ADB + ['shell', 'pm', 'list', 'packages', PKG], capture_output=True, text=True, timeout=30)
        if package.returncode == 0 and ('package:' + PKG) in package.stdout:
            run('r6-89-uninstall', ADB + ['uninstall', PKG])
        if reverse_added:
            run('r6-89-reverse-remove', ADB + ['reverse', '--remove', 'tcp:19443'])
        run('r6-90-final-device-state', ADB + ['get-state'])
        run('r6-91-final-package', ADB + ['shell', 'pm', 'list', 'packages', PKG])
        run('r6-92-final-reverse', ADB + ['reverse', '--list'])
    print('SUPPLEMENTARY_DRIVER: finished; no full release/device rule inferred from subsets', flush=True)


if __name__ == '__main__':
    main()
