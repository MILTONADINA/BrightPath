# Flutter approvals and notifications — bounded implementation

## Confirmed gaps before coding

- `apps/flutter/lib/core/router/app_router.dart:76-192`: route list has neither notifications nor approvals screens. Router mounting is outside this job's lane.
- `apps/flutter/lib/core/capabilities/capability_destination_rules.dart:69`: `/approvals` has a null operation id (never admitted, per lines 4-8).
- `apps/flutter/lib/core/offline/native_offline_boundary.dart:60-64`: first-school profile admits no native operation. Thus no named phone approval operation is enabled.
- `apps/flutter/lib/core/offline/native_operation_catalogue.dart:52-100`: closed offline catalogue contains no approval operation. `core/offline/offline_approval_draft.dart:11-32` is an older generic draft helper, not admission for a named operation. Do not call it from this screen.
- `packages/dart-sdk/mobile/lib/brightpath_mobile_api.dart:13-16`: generated API exports are attendance, auth, events and grades only; there is no notification list/read API.
- `backend/src/notifications/notification.controller.ts:60-93`: caller-scoped list/read endpoints exist, but response decorators at lines 63 and 83 have descriptions only, not typed DTO projections.

## Wireframes and state contract (written before screen code)

Approvals: Material 3 app bar 'Approvals'; safe-area, scrollable body; semantic status text. In this profile the body says 'No approval operations enabled' and explains that no approvals can be submitted or stored on this phone. No action, queue, generic mutation, retry or success state. This is an unavailable-profile state, not 'no pending approvals'.

- Loading: future admitted implementation must show progress until both admission and scoped data resolve; never infer empty.
- Empty: current first-school state is no enabled operations, with no actions. An admitted operation with an empty authoritative inbox would instead say no pending approvals.
- List: future only, named generated operations admitted by the live projection; no generic request editor.
- Offline: unavailable remains unavailable, not a draft-entry affordance. Future enabled offline portion must name its durable intent and device-loss boundary.
- Refused: current no-operations message; no protected records or submit controls.
- Error: future safe error with retained-intent status, not success. No data request is performed by the current refused screen.
- Conflict: future local and authoritative versions preserved; explicit domain-specific review, not automatic replay.
- Indeterminate: future status reconciliation by effect identity, never a new decision/retry claiming failure.

Notifications: Material 3 app bar 'Notifications'; future scope/freshness notice, textual Read/Unread labels, list rows, explicit bounded pagination (at most 100), safe destinations resolved through the existing NotificationRouter then admitted by app routing. Opening a row must not invent an acknowledged read receipt.

- Loading: progress while the generated caller-scoped request is unresolved.
- Empty: 'No notifications' only after an authoritative empty response.
- List: generated notification DTO rows with read state; unknown/malformed destinations are non-navigable.
- Offline: 'Connect to load notifications'; no unapproved private cache or queued mark-read requests.
- Refused: no records, no fetch; explain unavailable operation without leaking other profiles.
- Error: safe error and explicit online refresh; do not show failed fetch as empty or mark-read failure as success.

Notifications implementation is blocked on the generated mobile projection, not replaced with handwritten Dio requests, event-feed hints, mock records or a placeholder list.

## Handoff (out of lane)

- `scripts/mobile-dart-sdk/extract-mobile-openapi.mjs` and `packages/dart-sdk/mobile/**`: contract owner must project caller notification list/read operations and typed notification/page/receipt DTOs, then regenerate canonically. Backend response DTO/schema work is required before claiming typed responses.
- `apps/flutter/lib/core/router/app_router.dart`: integrator must mount the approvals screen only under the existing admission boundary; notifications route waits for the generated API and completed screen. Do not add an ungated route to bypass refusal.
- `apps/flutter/lib/core/capabilities/capability_destination_rules.dart`: catalogue owner supplies reviewed operation bindings only after admission. No approval operation id is guessed here.
- catalogue_entries_needed: native route `/notifications`, existing operation ids `NotificationController_getNotifications` and `NotificationController_markAsRead`, reason: caller inbox/read contract and native admission review. No new approval operation requested for the first-school profile, which enables none.
- regen_needed: typed notifications mobile API/DTO projection via the owner's canonical generation pipeline; this job does not edit generated files or extraction allowlists.
- baseline_changes_needed: none requested.

## Verification

Verdict: PARTIAL. Built the no-enabled-operations approvals screen and its widget regression only. Notifications and app-router mounting remain out-of-lane handoffs. Scope is not a mounted or released journey. Native release admission remains unchanged. No database write, provider call or migration is added.

Commands ran from `apps/flutter` unless specified otherwise:

- Root prerequisite: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`; last line `Done in 40.8s`.
- Generated ignored prerequisites: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 15 dart run build_runner build --delete-conflicting-outputs`; last line `Built with build_runner/aot in 75s; wrote 2808 outputs.` The tool warned that the deletion flag is now ignored and analyzer language support trails the SDK; no dependency pin was changed.
- Failing first: `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/features/approvals/approvals_screen_test.dart --concurrency=2 --reporter=expanded`; failure `test/features/approvals/approvals_screen_test.dart:1:8: Error: Error when reading 'lib/features/approvals/screens/approvals_screen.dart': No such file or directory`. Last summary `00:00 +0 -1: Some tests failed.`
- Mutation: replace the refusal headline with `No pending approvals`; run `FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter test test/features/approvals/approvals_screen_test.dart --no-pub --concurrency=2 --reporter=expanded`. Failure `Actual: _TextWidgetFinder:<Found 0 widgets with text "No approval operations enabled": []>`; last summary `00:00 +0 -1: Some tests failed.` Restore the headline.
- First restored attempt also found a test-fixture defect: `Actual: _TypeWidgetFinder:<Found 2 widgets with type "SafeArea": [`. The framework app bar contributes its own SafeArea; assert the scrollable body's SafeArea ancestor instead of the whole app's widget count. No assertion was deleted.
- Second restored attempt found a test-fixture lifecycle defect: `A SemanticsHandle was active at the end of the test.` Dispose it inside the test's try/finally before framework end-of-test verification, not via addTearDown.
- Final restored widget run, same no-pub command: `00:00 +1: All tests passed!`. One passing widget run only; it checks the refusal, no decision controls or false pending/success text, scrollable SafeArea, semantic live region and 320x480 layout at 2x text scale.
- Changed-file analysis: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && FLUTTER_SUPPRESS_ANALYTICS=true nice -n 10 flutter analyze --no-pub lib/features/approvals/screens/approvals_screen.dart test/features/approvals/approvals_screen_test.dart`. Initial result `2 issues found. (ran in 15.1s)` (const and trailing comma in the test); corrected only those style issues after the widget pass. Final result `No issues found! (ran in 15.0s)`.
- Root mandatory checks: `node scripts/check-backend-jest-mount-scope.mjs && node --test scripts/script-tests-registered.test.mjs`; output `PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)` and `ℹ pass 15`, `ℹ fail 0`; last line `ℹ duration_ms 228.507042`.

No new invariant, catalogue entry, generated contract, baseline, database write or process/transport handoff was implemented. Backend module coverage is not applicable: backend source was not changed.

## Unrun

Unrun build commands: `cd apps/flutter && flutter build apk --debug`; `cd apps/flutter && flutter build ios --no-codesign`. These are not signed-store evidence. After out-of-lane integration and approved native admission, device accessibility and adverse-network verification are required. Notification transport/widget tests cannot yet be authored against a generated notification API because the mobile projection omits it. No device, provider, browser, database or full-suite check is claimed as run here.

## LESSONS

The existing generic approval draft helper is not a generated allowlisted approval operation. Instance avoidance: the refused screen imports neither it nor the sync queue. Cause boundary: `native_operation_catalogue.dart:52-100` is closed and has no approval entry. Class check: widget regression asserts the screen has no enabled action or pending/success presentation; mutation removes the refusal message and must fail.

- Whole-app SafeArea counting | fixed test to scope its ancestor lookup to the body scroll view | test fixture at `test/features/approvals/approvals_screen_test.dart:34` | body-safe-area assertion | initial restored attempt failed on two SafeAreas; final widget run passed.
- Semantics handle teardown ordering | synchronous try/finally disposal | test fixture at `test/features/approvals/approvals_screen_test.dart:42-50` | framework end-of-test leak check | initial restored attempt failed with the exact active-handle error above; final widget run passed.
- Test style findings | const TextScaler and explicit trailing commas | test fixture at `test/features/approvals/approvals_screen_test.dart:13-24` | changed-file flutter analyze | initial analysis reported two issues; corrected analysis reported no issues.
- Build-runner compatibility warnings | retained pinned toolchain and generated only ignored outputs | canonical recipe flag in `CLAUDE.md:250-251` and analyzer pin in Flutter dependency lock (outside lane) | generation and changed-file analysis | generation completed and final analysis reported no issues; recipe/dependency maintenance remains with its owner, not silently changed here.
