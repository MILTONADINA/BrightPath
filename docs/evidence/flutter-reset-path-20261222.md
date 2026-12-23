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

## Limits

- Host tests only. No device, emulator or signed build: device behaviour is not proved.
- The release policy stays deny-all (`BP_NATIVE_SYNC_REPAIR_PROFILE` unset).
