"""Supplementary process-cold profile launches and package-only memory counters.

No taps, sign-in, settings, cache purge or other package is touched. am start -W
is Activity launch latency, NOT an attendance-roster/usable-screen endpoint.
"""
import json
import math
from pathlib import Path
import re
import shlex
import statistics
import subprocess
import time

HERE = Path(__file__).resolve().parent
ADB = ['adb', '-s', 'DRGGAM2872506159']
PKG = 'school.brightpath.brightpath'


def adb(*args):
    command = ADB + list(args)
    print('QUERY: ' + shlex.join(command), flush=True)
    result = subprocess.run(command, capture_output=True, text=True, timeout=30)
    print(result.stdout.rstrip() or '(empty)', flush=True)
    if result.stderr:
        print(result.stderr.rstrip(), flush=True)
    print('QUERY_EXIT_CODE: ' + str(result.returncode), flush=True)
    return result


def main():
    rows = []
    for number in range(1, 11):
        print(f'PROFILE_PROCESS_COLD_RUN: {number}', flush=True)
        assert adb('shell', 'am', 'force-stop', PKG).returncode == 0
        launch = adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity')
        assert launch.returncode == 0 and 'Status: ok' in launch.stdout
        total = re.search(r'(?m)^TotalTime:\s*(\d+)', launch.stdout)
        assert total is not None
        process = adb('shell', 'pidof', PKG)
        assert process.returncode == 0 and process.stdout.strip().isdigit()
        process_id = process.stdout.strip()
        # A bounded observation window; the kernel's VmHWM is a per-process RSS
        # high-water counter, unlike a sampled PSS maximum.
        time.sleep(5)
        status = adb('shell', 'cat', f'/proc/{process_id}/status')
        hwm = re.search(r'(?m)^VmHWM:\s*(\d+)\s*kB', status.stdout)
        memory = adb('shell', 'dumpsys', 'meminfo', process_id)
        assert memory.returncode == 0
        pss = re.search(r'(?m)^\s*TOTAL PSS:\s*(\d+)', memory.stdout)
        row = dict(run=number, pid=int(process_id), activity_total_ms=int(total[1]),
                   process_rss_high_water_kib=int(hwm[1]) if hwm else None,
                   sampled_pss_kib=int(pss[1]) if pss else None,
                   post_launch_window_seconds=5)
        rows.append(row)
        print('PROFILE_SAMPLE: ' + json.dumps(row, sort_keys=True), flush=True)
    latencies = sorted(row['activity_total_ms'] for row in rows)
    hwms = [row['process_rss_high_water_kib'] for row in rows if row['process_rss_high_water_kib'] is not None]
    psss = [row['sampled_pss_kib'] for row in rows if row['sampled_pss_kib'] is not None]
    summary = dict(
        endpoint='Android Activity launch via am start -W; not usable-screen time',
        artifact_mode='profile', runs=len(rows),
        activity_total_median_ms=statistics.median(latencies),
        activity_total_p95_nearest_rank_ms=latencies[math.ceil(0.95 * len(latencies)) - 1],
        max_process_rss_high_water_kib=max(hwms) if hwms else None,
        max_sampled_pss_kib=max(psss) if psss else None,
        window='one process-cold launch plus 5 seconds, repeated 10 times; OS/file caches retained',
        network='USB reverse tcp:19443 to local staging; no adverse-network throttle',
        first_real_sign_in_to_usable_screen='NOT MEASURED',
        fifty_learner_attendance_mark_and_submit='NOT MEASURED',
        threshold_pass=False,
        samples=rows,
    )
    output = HERE / 'r6-profile-measurements.json'
    assert not output.exists(), 'refuse to overwrite performance evidence'
    output.write_text(json.dumps(summary, indent=2) + '\n')
    for key, value in summary.items():
        if key != 'samples':
            print(f'PROFILE_MEASUREMENT: {key}={value}', flush=True)
    assert adb('shell', 'am', 'force-stop', PKG).returncode == 0


if __name__ == '__main__':
    main()
