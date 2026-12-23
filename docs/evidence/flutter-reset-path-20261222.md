# Native reset path: one way to delete failed offline work

Requirements: feature 57 FR-023 and FR-025 (`BP-OFFLINE-REPAIR-001`, `BP-OFFLINE-STATUS-UX-001`).
Base: `44978dfb4c`. No new clause; no localisation key, endpoint or release admission added.

## Finding confirmed before the change

- The banner's Discard deleted after its own dialog: no repair policy, no server advisory.
- The banner is mounted in `MaterialApp.builder` (`apps/flutter/lib/app_root.dart`), above the
  Navigator and every Overlay. A probe in that mount threw `No Overlay widget found` for the
  "Dismiss" tooltip as soon as failed changes existed. Every earlier banner test mounted it as
  `home:`, inside both, so none saw it.

## Design

The banner holds no delete logic. With a policy that does not permit a reset it says the action is
not enabled and goes nowhere. Otherwise it opens the Sync Repair screen, whose button is the only
caller of the queue delete, through `resetOwnFailedIntents`.

## State contract (written before the screen code)

Every message is a live region and comes from the app localisation.

| State | When | What the user gets | Deletes |
|---|---|---|---|
| not permitted (banner) | policy does not permit a reset | `syncActionNotEnabled` | nothing |
| not permitted (screen) | policy permits no effect | `syncActionNotEnabled`, no reset button | nothing |
| nothing to delete | no own failed row | reset button disabled; `syncRepairNoAttention` if rows left while the dialog was open | nothing |
| confirm | before any request | warning with the count; export offered when the policy permits it | nothing |
| export chosen | from the confirmation | own failed rows copied; `syncRepairExportDone` | nothing |
| loading | advisory in flight | progress indicator and `loading`; reset button disabled | nothing yet |
| advisory failed | refused or lost reply | `syncRepairAdvisoryFailed`; a retry reuses the same intent identity | nothing |
| offline | no connection | same as advisory failed | nothing |
| list changed | a failed row appeared that the warning did not count | the confirmation opens again with the new count | nothing |
| account changed | signed-in owner differs from the one warned | the reset stops | nothing |
| done | advisory acknowledged | `syncRepairDone` with the count | own tenant and owner failed rows |

A retry reuses the intent only while the disclosed count and recovery point are unchanged and the
same principal is signed in. New facts are a new decision and get a new intent, so one idempotency
key never carries two different bodies.

## What the shipped mount did

With the Overlay fixed and the old Discard still in place, every new test in the app mount failed
with `Navigator operation requested with a context that does not include a Navigator`. In the app
the old banner button could not open its dialog, so it deleted nothing. The delete without policy
or advisory was reachable only where a test mounted the banner as `home:`. Both are closed now.

Release builds and the Overlay, from the Flutter 3.50.1 source and not from a run: the check that
threw at build (`raw_tooltip.dart`, `assert(debugCheckHasOverlay(context))`) is stripped in
release, and the lookup in `overlay.dart` is lazy. A release build would likely have drawn the
banner and thrown only when the tooltip was shown. Not verified on a device.

## Evidence

Red was taken on the base code plus the Overlay fix; green on commit `2293b3489c`.

| Run | Result |
|---|---|
| `sync_status_banner_overlay_test.dart` before the fix | `No Overlay widget found.` (+0 -1) |
| `reset_path_banner_test.dart` before the change | +0 -14 |
| `reset_path_census_test.dart` before the change | +0 -2, `Actual: ['lib/features/sync_repair/sync_failed_actions.dart']` |
| `reset_path_banner_test.dart` after | `+16: All tests passed!` |
| `reset_path_census_test.dart` after | `+2: All tests passed!` |
| `flutter analyze` (whole app) | `No issues found!` |

Mutants, one at a time, each restored (`git status` clean afterwards):

| Mutant | Failed |
|---|---|
| principal check removed | both account-changed tests |
| new-failed-row check removed | both AC4 change-while-resetting tests |
| check after the acknowledgement removed | AC4 in flight, account changed in flight |
| pending intent never reused | AC2 offline, refused, lost |
| banner policy check removed | AC1 banner |
| export offered without the policy | AC4 no-export policy |
| warning not a live region | `feature57_native_rows_e_test.dart` |
| tenant dropped from the delete | AC3, with AC2, AC4 and the loading test |
| delete before the acknowledgement | AC3 (`Expected: <4> Actual: <3>`), with AC2, AC4 and others |

The overlay test was run again on the final source: `+1: All tests passed!`.

## Round 2

| Item | Failing line before | After |
|---|---|---|
| delete only the warned row ids | `Expected: Set:['own-pending'] Actual: Set:[]` | pass |
| a failed delete says so | `PlatformException(storage_write_failed)`, message not found | pass |
| banner and warning words localised | `Found 0 widgets with text "[failed 1]"` | pass |
| no conflict discard from the indicator | census `Actual: ['lib/shared/widgets/sync_status_indicator.dart']`; 7 indicator tests | 27 pass |

Mutants: keep-mine mapping `stays` to `failed`, and the in-sheet message removed; each failed one
test and was restored with `git status` clean. Final runs: `test/features/sync_repair` 58,
banner, disclosure and replay files 39, rows, indicator and locale files 44 then indicator 27, all
passing; `flutter analyze` reports no issues.

A conflicted row without a server conflict id can no longer be discarded anywhere: the conflicts
screen offers no resolve action for it until the drain records the id.

## Left open

- `core/debug/sync_debug_overlay.dart` clears the whole queue in debug builds.
- Six locales carry the English text of the new keys.
- `app_en.arb` is at 199 of the 200-line limit.
- The conflict sheet's older words are still hard-coded English.

## Limits

- Host tests only. No device, emulator or signed build: device behaviour is not proved.
- The release policy stays deny-all (`BP_NATIVE_SYNC_REPAIR_PROFILE` unset).
