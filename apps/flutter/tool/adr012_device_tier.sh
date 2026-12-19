#!/usr/bin/env bash
# ADR-012 device tier host runner (D1-D6) for one Android device.
#
#   bash apps/flutter/tool/adr012_device_tier.sh <adb-serial> <evidence-dir> <d1|d2|d3|d4|d5|d6|all|phase:NAME>
#
# Runs integration_test/adr012_device_custody_test.dart one phase per process
# and performs the OS-level steps between phases (force-stop, PIN set/clear,
# uninstall, root pull, logcat and crash scans). Synthetic tokens only: every
# synthetic refresh token starts with "bpdevrt"; access tokens are JWT-shaped.
# The scans print counts and paths, never values. No request leaves the device
# (the provider and backend are in-process fakes); every configured origin is
# the local staging name. Nothing here touches a hosted service.
#
# BP_STAGING_ORIGIN (required for device phases, no default): the local staging
# origin the build defines point at, as scheme://host:port, for example
# BP_STAGING_ORIGIN=https://<staging-host>:<port>. adr012_network_driver.py
# validate-origin admits loopback/.localhost origins only; anything else exits 2
# before the evidence folder is created or adb is invoked.
#
# Root steps (D1 independent file scan, D5) need a rootable build: an emulator
# "Google APIs" image or a rooted phone. On a stock phone they are skipped and
# reported as SKIPPED, never as passed.
set -uo pipefail

HERE="$(cd "$(dirname "$0")/.." && pwd)"
# Network legs consume stdin only. No adb, install, trust or hosted-service
# side effect occurs in these modes; the driver admits local origins only.
case "${1:-}" in
  d5-revoke) shift; exec python3 "$HERE/tool/adr012_network_driver.py" d5-revoke "$@" ;;
  d7-audit) shift; exec python3 "$HERE/tool/adr012_network_driver.py" d7-audit "$@" ;;
esac

if [ -z "${BP_STAGING_ORIGIN:-}" ]; then
  echo "adr012_device_tier: BP_STAGING_ORIGIN is not set; export the local staging origin (scheme://host:port). There is no default host." >&2
  exit 2
fi
# One origin decision for every runner (the driver also re-checks it per
# phase), before the evidence folder or adb is touched.
if ! python3 "$HERE/tool/adr012_network_driver.py" validate-origin >/dev/null; then
  echo "adr012_device_tier: BP_STAGING_ORIGIN refused; only a loopback/.localhost origin is admitted." >&2
  exit 2
fi
SERIAL="${1:?adb serial}"
EV="${2:?evidence dir}"
WHAT="${3:?d1|d2|d3|d4|d5|d6|all}"
PKG="school.brightpath.brightpath"
mkdir -p "$EV"
EV="$(cd "$EV" && pwd)"
SUMMARY="$EV/SUMMARY.txt"
ADB=(adb -s "$SERIAL")
EXTRA_DEFINES=()
JWT_RE='eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*'

note() { echo "$*" | tee -a "$SUMMARY"; }

# Phases whose result was not the expected one. The run exits non-zero if any is recorded.
FAILED_PHASES=""

phase() {
  local name="$1" log="$EV/phase-$1.log" phase_rc
  python3 "$HERE/tool/adr012_network_driver.py" phase "$SERIAL" "$name" "$log" \
    ${EXTRA_DEFINES[@]+"${EXTRA_DEFINES[@]}"} \
    --timeout "${BP_ADR012_PHASE_TIMEOUT_SECONDS:-900}" | tee -a "$SUMMARY"
  phase_rc=$?
  note "phase $name rc=$phase_rc :: $(grep -E 'All tests passed|Some tests failed|tests? failed|Error|Lost connection' "$log" | tail -1)"
  grep -h 'ADR012-DEVICE' "$log" | sed 's/^/  /' | tee -a "$SUMMARY"
  [ "$phase_rc" -eq 0 ] || FAILED_PHASES="$FAILED_PHASES $name(rc=$phase_rc)"
  return "$phase_rc"
}

kill_app() { "${ADB[@]}" shell am force-stop "$PKG"; note "host: am force-stop $PKG (process kill)"; }

# Root comes one of two ways: adbd itself runs as root (emulator images), or a
# rooted phone answers `su` (Magisk) while adbd stays the shell user.
ROOT_MODE=""
rooted() {
  "${ADB[@]}" root >/dev/null 2>&1; sleep 2; "${ADB[@]}" wait-for-device
  if [ "$("${ADB[@]}" shell id -u | tr -d '\r')" = "0" ]; then ROOT_MODE=adbd
  elif [ "$("${ADB[@]}" shell "su -c 'id -u'" 2>/dev/null | tr -d '\r')" = "0" ]; then ROOT_MODE=su
  else ROOT_MODE=""; fi
  [ -n "$ROOT_MODE" ]
}
# as_root <command without single quotes>: binary-safe stdout, run as root.
as_root() {
  if [ "$ROOT_MODE" = "su" ]; then "${ADB[@]}" exec-out "su -c '$1'"; else "${ADB[@]}" exec-out "sh -c '$1'"; fi
}

host_scan() {
  local label="$1" dir
  dir="$EV/pull-$1-$(date +%H%M%S)"
  "${ADB[@]}" logcat -d >"$EV/logcat-$label.txt" 2>&1
  note "host scan $label: logcat jwt_shaped=$(grep -Eoc "$JWT_RE" "$EV/logcat-$label.txt") synthetic_refresh=$(grep -c bpdevrt "$EV/logcat-$label.txt")"
  "${ADB[@]}" shell dumpsys dropbox --print >"$EV/dropbox-$label.txt" 2>&1
  note "host scan $label: dropbox(crash/anr) jwt_shaped=$(grep -Eoc "$JWT_RE" "$EV/dropbox-$label.txt") synthetic_refresh=$(grep -c bpdevrt "$EV/dropbox-$label.txt")"
  if rooted; then
    mkdir -p "$dir"
    as_root "tar -C /data/data -cf - $PKG" 2>/dev/null | tar -xf - -C "$dir" 2>/dev/null
    as_root "cat /data/tombstones/* 2>/dev/null" >"$EV/tombstones-$label.txt"
    note "host scan $label: root via $ROOT_MODE"
    # app_flutter/flutter_assets/ is the debug (JIT) Dart kernel: program code
    # holding source literals, not stored data; absent in profile/release.
    local hits fis
    hits=$(grep -rlaE "$JWT_RE|bpdevrt" "$dir" | grep -v '/app_flutter/flutter_assets/' | sed "s|^$dir||")
    fis=$(printf '%s\n' "$hits" | grep -c '/no_backup/PersistedInstallation')
    note "host scan $label: root pull files=$(find "$dir" -type f | wc -l | tr -d ' ') credential_hit_files=$(printf '%s' "$hits" | grep -c .) of_which_firebase_installation=$fis tombstone_hits=$(grep -Eac "$JWT_RE|bpdevrt" "$EV/tombstones-$label.txt") (debug kernel asset excluded)"
    printf '%s\n' "$hits" | grep . | sed 's|^|  hit: |' | tee -a "$SUMMARY"
  else
    note "host scan $label: root pull SKIPPED (device not rootable)"
  fi
}

profile() {
  note "device: $SERIAL sdk=$("${ADB[@]}" shell getprop ro.build.version.sdk | tr -d '\r') release=$("${ADB[@]}" shell getprop ro.build.version.release | tr -d '\r') model=$("${ADB[@]}" shell getprop ro.product.model | tr -d '\r') abi=$("${ADB[@]}" shell getprop ro.product.cpu.abi | tr -d '\r') $("${ADB[@]}" shell grep MemTotal /proc/meminfo | tr -s ' ' | tr -d '\r') cores=$("${ADB[@]}" shell nproc | tr -d '\r') strongbox_feature=$("${ADB[@]}" shell pm list features | grep -c strongbox_keystore)"
}

fresh() { "${ADB[@]}" uninstall "$PKG" >/dev/null 2>&1; note "host: adb uninstall $PKG (fresh install follows)"; "${ADB[@]}" logcat -c; }

d1() {
  note "== D1 no token outside the one entry"
  fresh
  phase d1-login; host_scan d1-after-login-refresh-sync
  kill_app
  phase d1-restart; host_scan d1-after-restart-refresh
  kill_app
  phase d1-logout; host_scan d1-after-logout
}

d2() {
  note "== D2 key events fail closed"
  fresh
  # Acceptance needs both the exact pre-kill marker and a non-zero driver
  # result. A compile failure, clean exit or host deadline is never the kill.
  phase d2-rotate-kill || return "$?"
  phase d2-after-kill
  if [ "${BP_ADR012_LOCK_STEPS:-0}" = "1" ]; then
    # Only on a device with NO screen lock of its own (an emulator): these
    # commands set and clear a throwaway PIN.
    "${ADB[@]}" shell locksettings set-pin 1357 >/dev/null && note "host: screen lock PIN set"
    phase d2-verify
    "${ADB[@]}" shell locksettings clear --old 1357 >/dev/null && note "host: screen lock removed"
    phase d2-verify
    "${ADB[@]}" shell locksettings set-pin 1357 >/dev/null && note "host: screen lock PIN re-added"
    phase d2-verify
    "${ADB[@]}" shell locksettings clear --old 1357 >/dev/null && note "host: screen lock removed (cleanup)"
  else
    note "host: PIN steps skipped (set BP_ADR012_LOCK_STEPS=1 only on a lock-free device; on a phone change the lock by hand and run phase:d2-verify after each change)"
    phase d2-verify
  fi
}

d3() {
  note "== D3 nothing travels (uninstall/reinstall, backup eligibility)"
  fresh
  phase d1-login
  note "host: allowBackup flag count: $("${ADB[@]}" shell dumpsys package "$PKG" | grep -c 'ALLOW_BACKUP') (0 means backup disallowed)"
  note "host: bmgr backupnow: $("${ADB[@]}" shell bmgr backupnow "$PKG" 2>&1 | tr '\n' ' ' | tr -d '\r')"
  "${ADB[@]}" uninstall "$PKG" >/dev/null 2>&1 && note "host: adb uninstall $PKG (data kept? no: -k not used)"
  phase d3-after-reinstall
}

d4() {
  # No root and no lock change: KeyInfo is read by the app through public
  # Keystore APIs. The phase passes only when the level and the persistence
  # outcome agree with owner decision O4.
  note "== D4 hardware-backed key (KeyInfo security level, O4 rule)"
  fresh
  local sdk sb
  sdk=$("${ADB[@]}" shell getprop ro.build.version.sdk | tr -d '\r')
  sb=$("${ADB[@]}" shell pm list features | grep -c strongbox_keystore)
  EXTRA_DEFINES=(BP_ADR012_SDK="$sdk" BP_ADR012_STRONGBOX="$sb")
  phase d4
  EXTRA_DEFINES=()
}

d5() {
  note "== D5 extraction leg (rooted device)"
  fresh
  phase d1-login
  if rooted; then
    local x="$EV/d5-FlutterSecureStorage.xml"
    as_root "cat /data/data/$PKG/shared_prefs/FlutterSecureStorage.xml" >"$x"
    note "host(root via $ROOT_MODE):FlutterSecureStorage.xml bytes=$(wc -c <"$x" | tr -d ' ') plaintext_refresh=$(grep -c bpdevrt "$x") jwt_shaped=$(grep -Eoc "$JWT_RE" "$x") (ciphertext at rest)"
  else
    note "host: root SKIPPED (device not rootable)"
  fi
  phase d5-extract
  note "D5 revocation leg NOT RUN by synthetic extraction: pipe an extracted LOCAL Auth session to this runner's d5-revoke --auth-origin <loopback-origin> mode; never use the in-process fake token as provider evidence"
}

d6() {
  note "== D6 shared phone"
  fresh
  phase d6-a-offline; kill_app
  phase d6-b-signin; kill_app
  phase d6-a-again
}

note "---- run $(date '+%Y-%m-%d %H:%M:%S %Z') commit $(git -C "$HERE" rev-parse --short HEAD) what=$WHAT"
profile
case "$WHAT" in
  d1) d1 ;; d2) d2 ;; d3) d3 ;; d4) d4 ;; d5) d5 ;; d6) d6 ;;
  all) d1; d2; d3; d4; d5; d6 ;;
  phase:*) phase "${WHAT#phase:}" ;;
  *) echo "unknown: $WHAT" >&2; exit 2 ;;
esac
note "---- end $(date '+%Y-%m-%d %H:%M:%S %Z')"
# A failed phase must fail the run: a caller reads the exit status, not the summary.
if [ -n "$FAILED_PHASES" ]; then
  note "FAILED phases:$FAILED_PHASES"
  exit 1
fi
