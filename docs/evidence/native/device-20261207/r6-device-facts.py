"""Read only the designated phone's public device facts; no root probes."""
import shlex
import subprocess

ADB = ['adb', '-s', 'DRGGAM2872506159']
queries = [
    ['get-state'],
    *[['shell', 'getprop', name] for name in [
        'ro.product.model', 'ro.build.version.release', 'ro.build.version.sdk',
        'ro.product.cpu.abi', 'ro.board.platform', 'ro.hardware',
        'ro.hardware.keystore', 'ro.hardware.gatekeeper', 'ro.boot.strongbox',
    ]],
    ['shell', 'free', '-k'],
    ['shell', 'nproc'],
    ['shell', 'cat', '/proc/cpuinfo'],
    ['shell', 'df', '-k', '/data'],
    ['shell', 'pm', 'has-feature', 'android.hardware.strongbox_keystore'],
    ['shell', 'pm', 'has-feature', 'android.hardware.hardware_keystore'],
]
failed = []
for args in queries:
    print('QUERY: ' + shlex.join(ADB + args), flush=True)
    result = subprocess.run(ADB + args, capture_output=True, text=True, timeout=30)
    print(result.stdout.strip() or '(empty)', flush=True)
    if result.stderr:
        print(result.stderr.strip(), flush=True)
    print('QUERY_EXIT_CODE: ' + str(result.returncode), flush=True)
    if result.returncode and not (args[:3] == ['shell', 'pm', 'has-feature'] and result.stdout.strip() == 'false'):
        failed.append(args)
print('DEVICE_FACTS_CAPTURE: ' + ('complete' if not failed else 'incomplete'), flush=True)
raise SystemExit(bool(failed))
