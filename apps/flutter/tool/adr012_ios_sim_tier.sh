#!/usr/bin/env bash
# ADR-012 device tier host runner (D1, D2, D3, D5, D6) for one iOS Simulator.
# The iOS Simulator counterpart of adr012_device_tier.sh (Android).
#
#   bash apps/flutter/tool/adr012_ios_sim_tier.sh <simulator-udid> <evidence-dir> <d1|d2|d3|d4|d5|d6|all|phase:NAME>
#
# Runs integration_test/adr012_device_custody_test.dart one phase per process
# and performs the host steps between phases with `xcrun simctl` (terminate,
# uninstall, get_app_container) plus host scans of the app's data container,
# the simulator system log, host crash reports and the simulator keychain
# database. Synthetic tokens only: every synthetic refresh token starts with
# "bpdevrt"; access tokens are JWT-shaped. The scans print counts and paths,
# never values. No request leaves the simulator (the provider and backend are
# in-process fakes); the configured origin is the local staging origin as
# admitted and normalized by adr012_network_driver.py validate-origin.
#
# BP_STAGING_ORIGIN (required, no default): the local staging origin the build
# defines point at, as scheme://host:port with no path, for example
# BP_STAGING_ORIGIN=https://<staging-host>:<port>. The runner refuses (exit 2,
# before creating the evidence folder or invoking any tool) when it is unset
# or not a loopback/.localhost origin; a hard-coded host went stale when a
# staging stack was retired.
#
# A Simulator is not a phone: no Secure Enclave, no hardware-backed Keychain,
# no passcode, no locked-device data protection. Every result of this runner
# is a Simulator result only (see docs/evidence/native/adr-012-ios-simulator-*.md).
# D4 (Android KeyInfo probe) does not apply on iOS; `d4` runs the phase only
# to show the iOS answer `not_applicable`.
set -uo pipefail

UDID="${1:?simulator udid}"
EV="${2:?evidence dir}"
WHAT="${3:?d1|d2|d3|d4|d5|d6|all}"
BUNDLE="school.brightpath.brightpath"
APP_PROCESS="Runner"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
if [ -z "${BP_STAGING_ORIGIN:-}" ]; then
  echo "adr012_ios_sim_tier: BP_STAGING_ORIGIN is not set; export the local staging origin (scheme://host:port). There is no default host." >&2
  exit 2
fi
# One origin decision for every runner (adr012_network_driver.py), before any
# side effect; only its normalized output reaches the build defines.
if ! ORIGIN="$(python3 "$HERE/tool/adr012_network_driver.py" validate-origin)"; then
  echo "adr012_ios_sim_tier: BP_STAGING_ORIGIN refused; only a loopback/.localhost origin is admitted." >&2
  exit 2
fi
mkdir -p "$EV"
SUMMARY="$EV/SUMMARY.txt"
SIMCTL=(xcrun simctl)
DEVICE_DIR="$HOME/Library/Developer/CoreSimulator/Devices/$UDID"
KEYCHAIN_DIR="$DEVICE_DIR/data/Library/Keychains"
CRASH_DIR="$HOME/Library/Logs/DiagnosticReports"
JWT_RE='eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*'
RUN_MARK="$EV/.run-start"
: >"$RUN_MARK"

note() { echo "$*" | tee -a "$SUMMARY"; }

# Phases whose result was not the expected one. The run exits non-zero if any is recorded.
FAILED_PHASES=""

phase() {
  local name="$1" log="$EV/phase-$1.log" rc
  (cd "$HERE" && FLUTTER_SUPPRESS_ANALYTICS=true flutter test \
    integration_test/adr012_device_custody_test.dart -d "$UDID" --no-uninstall \
    --dart-define=BP_ADR012_PHASE="$name" \
    --dart-define=SUPABASE_URL="$ORIGIN" \
    --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key \
    --dart-define=API_BASE_URL="$ORIGIN/api/v1") >"$log" 2>&1
  rc=$?
  note "phase $name rc=$rc :: $(grep -E 'All tests passed|Some tests failed|tests? failed|Error|Lost connection' "$log" | tail -1)"
  grep -h 'ADR012-DEVICE' "$log" | sed 's/^.*ADR012-DEVICE/  ADR012-DEVICE/' | tee -a "$SUMMARY"
  [ "$rc" -eq 0 ] || FAILED_PHASES="$FAILED_PHASES $name(rc=$rc)"
  return $rc
}

kill_app() {
  "${SIMCTL[@]}" terminate "$UDID" "$BUNDLE" >/dev/null 2>&1
  note "host: simctl terminate $BUNDLE (process kill)"
}

# D2 rotate-kill: the phase announces the window between rotate and persist
# (iosHostKillMarker in the helper) and waits there; the host kills the app
# inside that window with `simctl terminate`. Only the recorded flutter PID
# started here is ever waited on or stopped.
phase_host_kill() {
  local name="$1" log="$EV/phase-$1.log" rc fpid killed=no
  (cd "$HERE" && exec env FLUTTER_SUPPRESS_ANALYTICS=true flutter test \
    integration_test/adr012_device_custody_test.dart -d "$UDID" --no-uninstall \
    --dart-define=BP_ADR012_PHASE="$name" \
    --dart-define=SUPABASE_URL="$ORIGIN" \
    --dart-define=SUPABASE_ANON_KEY=device-tier-no-provider-key \
    --dart-define=API_BASE_URL="$ORIGIN/api/v1") >"$log" 2>&1 &
  fpid=$!
  for _ in $(seq 1 600); do
    if grep -q 'host kill before persist' "$log" 2>/dev/null; then
      "${SIMCTL[@]}" terminate "$UDID" "$BUNDLE" >/dev/null 2>&1 && killed=yes
      break
    fi
    kill -0 "$fpid" 2>/dev/null || break
    sleep 1
  done
  note "host: simctl terminate $BUNDLE inside the rotate-persist window: $killed"
  for _ in $(seq 1 120); do kill -0 "$fpid" 2>/dev/null || break; sleep 1; done
  if kill -0 "$fpid" 2>/dev/null; then
    kill "$fpid"; note "host: flutter test (pid $fpid, started here) did not exit 120 s after the kill; stopped"
  fi
  wait "$fpid"; rc=$?
  note "phase $name rc=$rc :: $(grep -E 'All tests passed|Some tests failed|tests? failed|Error|Lost connection|Application finished|exited' "$log" | tail -1)"
  grep -h 'ADR012-DEVICE' "$log" | sed 's/^.*ADR012-DEVICE/  ADR012-DEVICE/' | tee -a "$SUMMARY"
  return $rc
}

# Count files under $1 holding a JWT-shaped value or the synthetic refresh
# prefix; print the relative paths of hits (never the values).
scan_tree() {
  local dir="$1" label="$2" hits
  hits=$(grep -rlaE "$JWT_RE|bpdevrt" "$dir" 2>/dev/null | sed "s|^$dir||")
  note "host scan $label: files=$(find "$dir" -type f | wc -l | tr -d ' ') credential_hit_files=$(printf '%s' "$hits" | grep -c .)"
  printf '%s\n' "$hits" | grep . | sed 's|^|  hit: |' | tee -a "$SUMMARY"
}

# The simulator keychain is one SQLite database for the whole simulated
# device, on the host. Copied (db, -wal, -shm) before reading so the running
# securityd is never disturbed. Counts only.
keychain_scan() {
  local label="$1" dir="$EV/keychain-$1" db
  mkdir -p "$dir"
  cp "$KEYCHAIN_DIR"/keychain-2-debug.db* "$dir/" 2>/dev/null
  db="$dir/keychain-2-debug.db"
  if [ ! -f "$db" ]; then note "host scan $label: simulator keychain db NOT FOUND under $KEYCHAIN_DIR"; return; fi
  local rows pdmn
  rows=$(sqlite3 "$db" "select count(*) from genp where agrp like '%$BUNDLE%';" 2>&1)
  pdmn=$(sqlite3 "$db" "select group_concat(p, ',') from (select distinct pdmn as p from genp where agrp like '%$BUNDLE%');" 2>&1)
  note "host scan $label: keychain db=Library/Keychains/keychain-2-debug.db app_genp_items=$rows accessibility_pdmn=[${pdmn}] plaintext_refresh_files=$(grep -la bpdevrt "$dir"/* | wc -l | tr -d ' ') jwt_shaped_files=$(grep -laE "$JWT_RE" "$dir"/* | wc -l | tr -d ' ')"
}

host_scan() {
  local label="$1" container
  container=$("${SIMCTL[@]}" get_app_container "$UDID" "$BUNDLE" data 2>/dev/null)
  if [ -n "$container" ] && [ -d "$container" ]; then
    note "host scan $label: data container (host path, plain directory) found"
    scan_tree "$container" "$label: data container"
  else
    note "host scan $label: data container NOT FOUND (app not installed)"
  fi
  "${SIMCTL[@]}" spawn "$UDID" log show --last 10m --style compact \
    --predicate "process == \"$APP_PROCESS\"" >"$EV/oslog-$label.txt" 2>&1
  note "host scan $label: simulator log lines=$(wc -l <"$EV/oslog-$label.txt" | tr -d ' ') jwt_shaped=$(grep -Eoc "$JWT_RE" "$EV/oslog-$label.txt") synthetic_refresh=$(grep -c bpdevrt "$EV/oslog-$label.txt")"
  local crashes
  crashes=$(find "$CRASH_DIR" -type f -newer "$RUN_MARK" -name "${APP_PROCESS}*" 2>/dev/null)
  note "host scan $label: crash reports since run start=$(printf '%s' "$crashes" | grep -c .) with_credential=$( [ -n "$crashes" ] && printf '%s\n' "$crashes" | tr '\n' '\0' | xargs -0 grep -laE "$JWT_RE|bpdevrt" | wc -l | tr -d ' ' || echo 0)"
  keychain_scan "$label"
}

profile() {
  note "simulator: $UDID $("${SIMCTL[@]}" list devices | grep "$UDID" | sed 's/^ *//') runtime=$(plutil -extract runtime raw "$DEVICE_DIR/device.plist" 2>/dev/null) $(xcodebuild -version | tr '\n' ' ') host=$(sw_vers -productVersion) $(uname -m)"
}

fresh() {
  "${SIMCTL[@]}" terminate "$UDID" "$BUNDLE" >/dev/null 2>&1
  "${SIMCTL[@]}" uninstall "$UDID" "$BUNDLE" >/dev/null 2>&1
  note "host: simctl uninstall $BUNDLE (fresh install follows)"
}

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
  note "== D2 kill between rotate and persist"
  fresh
  # The one phase that must NOT end cleanly: the host kills the app mid-rotation. A zero status means the
  # kill never interrupted it, so the D2 premise failed.
  if phase_host_kill d2-rotate-kill; then FAILED_PHASES="$FAILED_PHASES d2-rotate-kill(ended-cleanly-without-the-kill)"; fi
  note "host: expected non-zero rc above (the host killed the app between rotate and persist)"
  kill_app
  phase d2-after-kill
  kill_app
  note "host: passcode steps NOT RUN (a Simulator has no device passcode)"
  phase d2-verify
}

d3() {
  note "== D3 uninstall and reinstall (T5: Keychain items can survive an uninstall)"
  fresh
  phase d1-login
  kill_app
  keychain_scan d3-before-uninstall
  "${SIMCTL[@]}" uninstall "$UDID" "$BUNDLE" && note "host: simctl uninstall $BUNDLE (data container removed)"
  note "host: data container after uninstall: $("${SIMCTL[@]}" get_app_container "$UDID" "$BUNDLE" data >/dev/null 2>&1 && echo present || echo absent)"
  keychain_scan d3-after-uninstall
  note "host: encrypted backup restore and device-to-device transfer NOT RUN (not available on a Simulator)"
  phase d3-after-reinstall
  keychain_scan d3-after-reinstall
}

d4() {
  note "== D4 does not apply on iOS (Android KeyInfo probe); phase shows the iOS answer"
  fresh
  phase d4
}

d5() {
  note "== D5 extraction leg (no root leg on iOS: the D1 host container and keychain scans stand in)"
  fresh
  phase d1-login
  kill_app
  host_scan d5-after-login
  phase d5-extract
  note "D5 revocation leg NOT RUN: needs a live provider session and server-side revoke"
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
"${SIMCTL[@]}" terminate "$UDID" "$BUNDLE" >/dev/null 2>&1
note "---- end $(date '+%Y-%m-%d %H:%M:%S %Z')"
# A failed phase must fail the run: a caller reads the exit status, not the summary.
if [ -n "$FAILED_PHASES" ]; then
  note "FAILED phases:$FAILED_PHASES"
  exit 1
fi
