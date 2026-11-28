# ADR-012 device tier: real-device run on a Samsung Galaxy S23 Ultra (2026-11-27)

This is device evidence for review. It approves nothing: ADR-012 stays
Proposed, the native release profile stays disabled, and
`approvedNativeCustodyProfiles` stays empty. Emulator results are in
[adr-012-device-tier-20261127.md](adr-012-device-tier-20261127.md); the
procedure is [adr-012-real-device-runbook.md](adr-012-real-device-runbook.md).

## What was run

- **Device:** the owner's phone, attended. `model=SM-S918U1` (Galaxy S23 Ultra),
  Android 17 (`sdk=37`), `abi=arm64-v8a`, `MemTotal: 7242340 kB`, 6 cores
  reported online, `strongbox_feature=1`. Unrooted, Knox intact.
- **This is a HIGH-END phone.** It is not the low-end Android device that
  ADR-012 D4 and CLAUDE.md rule 7 ask for. A pass here says nothing about
  low-end memory, storage or keystore hardware.
- **Commit:** dev `683166d734`. Command:
  `bash apps/flutter/tool/adr012_device_tier.sh <serial> <evidence-dir> all`,
  2026-11-27 18:19:07 to 18:29:39 CST.
- **Evidence directory (outside the repository):**
  `~/Projects/BrightPath-runtime/evidence/native/adr012-s23-20261127/`
  (`SUMMARY.txt`, one `phase-<name>.log` per phase, logcat and crash-dropbox
  dumps per scan, `run.log`).
- Synthetic tokens only; the provider and the backend are in-process fakes
  inside the test app, so the phone made no request to any server. The test
  app was uninstalled from the phone after the run.

## Results (lines quoted from `SUMMARY.txt`)

| Item | Result on the S23 | Lines |
| --- | --- | --- |
| D1 no token outside the one entry | **PASS** for the app-level scan and the host scans; the independent root file scan is **SKIPPED** (device not rootable) | `phase d1-login rc=0 :: All tests passed!` with `secure_keys=4 files_scanned=12 brightpath_violations=0 third_party_sdk_jwt_files=0 keys=[bp_local_store_key_v1, sb-bp-staging-auth-token, sync_tenant_id, sync_user_id]`; `phase d1-restart rc=0` (`files_scanned=14 brightpath_violations=0`); `phase d1-logout rc=0` with `status=revocationPending tombstone=true secure_keys=1 remaining_keys=[bp_local_store_key_v1]`; every host scan `logcat jwt_shaped=0 synthetic_refresh=0` and `dropbox(crash/anr) jwt_shaped=0 synthetic_refresh=0`; every `root pull SKIPPED (device not rootable)` |
| D2 key events fail closed | **PASS** for kill between rotate and persist; **NOT RUN** for screen-lock removal and re-add (see below); **NOT BUILT** for the O10 leg | `phase d2-rotate-kill rc=79` (expected: the app SIGKILLs itself between rotate and persist); `phase d2-after-kill rc=0` with `sent=0 posts=0 retained=1 quarantined=1 o10_delivered=false`; `phase d2-verify rc=0` with `entry_readable=true generation_kept=true queue_rows=1 db_opened=true brightpath_violations=0` |
| D3 nothing travels | **PASS** for uninstall and reinstall and for backup eligibility on Android; device-to-device transfer and iOS are **NOT RUN** | `allowBackup flag count: 0`; `bmgr backupnow: ... Backup is not allowed`; `phase d3-after-reinstall rc=0` with `leftover_secure_keys=0 db_survived=false phase_state_survived=false reinstall_purge=true entry=false queue_rows=0` |
| D4 hardware-backed key | **NOT RUN.** The app has no `KeyInfo` security-level probe yet, and this is not a low-end device. `strongbox_feature=1` is recorded for information only. | none |
| D5 residual-risk mitigation | Same-UID read **confirmed** (the T3 residual risk the ADR states); root extraction **SKIPPED**; the server-side revocation leg **NOT RUN** (it needs a live provider session) | `root SKIPPED (device not rootable)`; `phase d5-extract rc=0` with `same_uid_read=true sha256_12=76366ee28e18 expected_sha256_12=76366ee28e18`; `D5 revocation leg NOT RUN: needs a live provider session and server-side revoke` |
| D6 shared phone | **PASS** for isolation (B sees and sends nothing of A's; A's work is kept); **NOT BUILT** for the O10 leg (A's work delivered after A signs in again) | `d6-a-offline rc=0` with `discarded=false a_rows_kept=1`; `d6-b-signin rc=0` with `b_sees_unsynced=0 sent_before_own=0 sent_own=1 posts=1 a_rows_kept=1 brightpath_violations=0`; `d6-a-again rc=0` with `sent=0 posts=0 a_rows_kept=1 quarantined=1 o10_delivered=false` |

## What this run does not show

- **Screen-lock removal and re-add on real Samsung hardware (D2).** Not run, by
  the owner's decision during the session: removing the screen lock on a
  personal phone erases enrolled biometrics and lock-bound credentials. The
  step passed on the emulator (AOSP Keystore; see the emulator record), so the
  open part is KeyMint behaviour on real hardware. It belongs on a dedicated
  test phone, together with D4.
- **D4** in full (needs the `KeyInfo` probe and a low-end device, with and
  without secure hardware).
- **Root-level checks:** the independent file scan of D1 and the extraction leg
  of D5.
- **D5 revocation** against a live provider.
- **O10 re-bind** (never-sent intents delivered after the same principal and
  scope sign in again): decided Yes on 2026-11-20, not built; both D2 and D6
  report `o10_delivered=false`.
- **D3** device-to-device transfer and the iOS encrypted-backup restore; OS
  upgrade and app upgrade events of D2.
- Anything about low-end performance, memory pressure or storage.

## Owner statements made during this session (recorded, not applied)

Recorded verbatim in the roadmap decision log; neither changes a status line
here, because both documents set conditions that are not all met.

- 2026-11-27 18:15 CST: "i accept ADR-012".
- 2026-11-27 18:20 CST, asked whether that acceptance also covers the native
  threat model: "yes".

Still required before either status may read Accepted (ADR-012 O11 and
"Activation"; threat model section 11): D1 to D6 recorded against real OS and
package versions (D4 and the items above are open), threat-model section 9
items 1 to 3 answered, and O8 recorded (the owner confirms in the store
consoles that no dual-key build was ever distributed).
