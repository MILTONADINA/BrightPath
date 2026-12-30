# ADR-012 offline lease (O3/F12) and push in test mode (F17), 2026-11-30

Branch: fix/adr012-lease-push-20261130. Scope: Part A (lease) and Part B (push, test mode). ADR-012, its threat model and the owner-signed bytes are not edited. No device, emulator, provider account or network was used.

## Part A. Offline capture lease derivation

Owner instruction (2026-11-30 20:05 CST): the offline lease "should be a small number"; decide from the documents.

Quoted bounds. Line numbers are in the file named.

1. docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:335-336: "Access-token expiry does not limit the offline window. Three things do: refresh-token validity on the provider, the offline lease, and whether the device keys are readable." (The access token is not the offline bound per ADR-012 itself; it is used below only as the upper bound the task rule names.)
2. ADR-012:338-341: "**Offline lease.** NestJS issues it at each successful bind, scoped to principal, tenant, school and generation. It is charged on read, fails closed on clock rollback, and renews only with a live backend fetch ... It never grants server authority."
3. ADR-012:342: "**Works offline (within the lease, keys readable):** opening the app, reading scoped Drift data, creating allowlisted durable intents with `intent_id` and an idempotency key, drafts."
4. ADR-012:345: "**Needs connectivity:** login, MFA, recovery, refresh, first data load, sync and settlement, capability or scope changes, remote revocation, push registration."
5. ADR-012:366: "Per-journey RPO, loss window and lease length are profile evidence."
6. ADR-012:447: "| Clock rollback | Offline lease fails closed. |"
7. ADR-012:580 (O2): "Provider default 1 h access token, rotation on, timebox and inactivity bound longer than the longest expected offline stretch for the cohort, recorded as profile evidence."
8. ADR-012:581 (O3): "Name them per enabled journey from low-end-device measurement; start with attendance and a lease measured in days, not hours."
9. supabase/config.toml:127: `jwt_expiry = 3600`.
10. docs/architecture/NATIVE_APP_ARCHITECTURE.md:275-276: "No fixed polling interval, batch size, retry count or cache age is a product constant without measured device/network/provider evidence."
11. docs/architecture/specs/UX_SPEC.md:81: "| Stale | Last-confirmed context, risk and permitted action are visible |"
12. features/feature-26-native-session-custody.md:399 (LB-33): "revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30)", adopted only "as a provisional planning target, never a claim".
13. docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md:183-185: the revocation propagation bound is "p99 <= 5 s only as a provisional planning target".
14. docs/architecture/MASTERPIECE_WORKFLOW.md:344: "Thresholds ratchet up only, from the first measured run".

No journey-specific numeric lease bound exists in the documents. No low-end-device measurement exists (ADR-012:581 asks for one; the lease tests in this job are fake-clock tests only).

Derivation table:

| Journey | Bound sentences | Lease | What the user sees at lapse |
|---|---|---|---|
| Attendance marking (capture) | 1, 2, 8 (O3 starting guidance: days); 9; 10 (no unmeasured constant); 7 (O2) | 1 h | Capture refused (`LEASE_EXPIRED`). Entries stay as local drafts and are not sent as authoritative until a live re-bind. Re-bind restores capture. |
| Grade viewing (read) | 3, 2, 9, 7 | 1 h for the ADR lease; see open question 2 for the read-side identity lease still at seven days | Cached view shown with stale state (UX_SPEC:81); no new write. |
| Messaging (capture of drafts/intents) | 3, 4, 2, 9 | 1 h | Same as attendance: capture refused; no authoritative send. |
| Timetable (read) | 3, 2, 9 | 1 h | Cached view shown with stale state; no new write. |

Derivation of the value. Journeys without a numeric bound take the access-token lifetime, as the task requires: 3600 s (items 7 and 9). For attendance the O3 "measured in days" starting guidance (item 8) is not evidence: it names no measurement and the owner asks for a small number. One hour is also the smallest value the documents make numeric: it is the only numeric bound on the lease that the device can apply.

Rejected bound, with reason. Item 12/13 (5 s p99 revocation propagation) bounds online propagation of a revocation. Offline no propagation happens (item 4: remote revocation needs connectivity), so applying 5 s to the offline lease would end offline capture after 5 seconds. The 5 s figure is therefore not a lease bound. This is a judgement; see open question 1.

Profile value. backend/src/auth/native-capture-lease.profile.ts: `ACCESS_TOKEN_LIFETIME_MS = 3600000`; `NATIVE_CAPTURE_LEASE_PROFILE` per journey; `nativeCaptureLeaseMs()` returns the shortest journey length. backend/src/auth/auth.module.ts passes it to `NativeSessionService` (previously defaulted to 0, meaning no bind issued an active lease).

Device behaviour, already in code and now proved at the one-hour length: apps/flutter/lib/core/offline/intent/intent_capture_lease.dart (server expiry is the budget; monotonic and wall time both charge it; a clock behind the last seen instant locks it as CLOCK_ROLLBACK; a lock holds until a live observation).

## Tests (Part A)

- backend/src/auth/native-capture-lease.profile.spec.ts:13, 22, 29, 42 (4 tests): the one-hour value per journey; shortest-journey rule; a bind expires exactly one profile length after issue; zero length is unavailable (deny by default).
- apps/flutter/test/session_custody/adr012_o3_capture_lease_lapse_test.dart:79, 95, 115, 132 (4 tests): capture admitted within the lease (30 and 59 minutes); refused at 60 minutes as LEASE_EXPIRED, still refused after restart over the same custody; restored by a live re-bind; a clock moved back 35 minutes locks it as CLOCK_ROLLBACK and it stays locked after the clock runs forward again.

Not changed: apps/flutter/test/session_custody/adr012_f12_offline_72h_test.dart and apps/flutter/test/core/offline/custody/f12_offline_72h_test.dart still use a seven-day stand-in lease (their own comment: "seven days stands in for the profile's measured value"). They are unchanged and still pass. See open question 2.

## Part B. Push in test mode (F17)

Requirement coverage, each row proved in test mode with a fake transport:

| Requirement | Proof | Status |
|---|---|---|
| Backend emits push for a recipient to the recipient's registered token in the recipient's tenant only | backend/src/notifications/push-test-mode-e2e.spec.ts:113 | Proved. Stale token of the same principal in another tenant is not addressed. |
| Other principal's token gets nothing | same, :113 (token tk-b not in the send) | Proved. |
| Signed-out / no tenant-scoped profile gets nothing; send not reported delivered | push-test-mode-e2e.spec.ts:166 | Proved. |
| Sign-out removes only that principal's token in that tenant; next wake sends nothing | push-test-mode-e2e.spec.ts:178 | Proved with an in-memory store that applies the parameterised UPDATE's predicates (see Limits). |
| Payload is ids only | push-test-mode-e2e.spec.ts:142 | Proved. |
| App routes a received wake by id-only payload to the right screen | apps/flutter/test/core/notifications/adr012_f17_push_route_test.dart:28-56 | Proved for the pure router (resolve). The FirebaseMessaging tap path is not run here. |
| Token registration posts exactly token and platform | adr012_f17_push_route_test.dart:62 | Proved with a fake Dio transport that rejects before the network or secure store. |
| Logout unregister inert without an admitted provider; reaches FirebaseMessaging when admitted | apps/flutter/test/core/notifications/push_provider_gate_test.dart:120, 157 (existing, run in this job: 10 passed) | Proved in the gate's fake; not a real provider. |

Limits of the fake. Firebase Admin is replaced by a jest mock. The store is an in-memory fake with the same tenant and category predicates as the device-token service; no Postgres or Prisma client ran. The release gate (ADR-012 D1, OWNER-PROVIDER-001) still disables push in this build; this job did not change that gate.

Mutation. Dropping `tenant_id` from `NotificationDeviceTokensService.getDeviceTokens` makes 3 of the 4 push tests fail. The source was restored and the suite passes again.

## Launch-packet lines (only a real provider account can prove these)

- FCM delivery receipts: provider acceptance, device wake and authenticated read are separate states (BP-PUSH-WAKE-001 FR-029). Needs a sandbox or production FCM project.
- Store entitlements and signing for push capability on iOS and Android.
- Real APNs/FCM token lifecycle: invalid-token feedback from the provider (`messaging/registration-token-not-registered`).

## Open questions and findings (not fixed in this job)

1. The owner's "small number" and the O3 starting guidance ("a lease measured in days, not hours", ADR-012:581) conflict. This document chooses one hour under the owner's instruction and the access-token bound. The owner must confirm, or accept a longer value with its measured evidence.
2. Read-side offline identity lease. apps/flutter/lib/core/auth/offline_identity_lease.dart:29 still sets `offlineAuthIdentityMaxAge = Duration(days: 7)`, a device constant that is not the ADR-012 server-issued lease. Grade and timetable reads may therefore remain admitted for seven days after the last online identity fetch. Aligning it with the profile value is a separate change.
3. Announcement wakes have no app route. backend/src/common/custody/push-wake-hint.helper.ts:17 defines the wake class `announcement`; apps/flutter/lib/core/notifications/notification_router.dart has no route for it, so a tap does nothing.
4. The enablement gate for which event classes send is not exercised by the E2E spec. The spec calls `sendPushNotification` directly.
5. Sign-out de-registration in the app is covered by the gate's fake (push_provider_gate_test.dart:120, 157). A real provider was not used.

## Limits

- Flutter build_runner was run to generate ignored Drift outputs so tests could compile; the generated files are not committed (git status shows only the intended files).
- `npx tsc -p tsconfig.build.json --noEmit` exits 2 with 33 pre-existing errors in files this change does not touch (Prisma model drift); none is in a changed file.
- The contract filename pattern in the task matches none of the changed backend spec files.
