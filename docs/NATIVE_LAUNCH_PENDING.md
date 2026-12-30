# Native App — Pending Launch Items

> **UPDATE 2026-06-10 (owner-action session):** the app's BUILD-readiness is now
> proven in CI (debug APK builds end-to-end via android-build.yml). The release
> SIGNING + store submission + on-device passes are reduced to a turnkey owner
> runbook: **`docs/OWNER_STORE_SUBMISSION_RUNBOOK.md`**. The three items below
> remain owner/hardware-gated (keystore = your signing identity; emulator has no
> HW accel in CI; accounts are yours) — the runbook makes each a copy-paste step.

> **Status: 3 items remain before the Flutter native app is launch-complete.**
> They are **blocked on real hardware / external accounts**, not on code — every
> code-side item from the native-readiness pass is done and verified (see the
> commits on `feat/native-launch-readiness-2026-06-08`). Re-surface this file
> when you pick the native app back up.

Last updated: 2026-06-10 · Owner: Milton (miltonadina@gmail.com)

---

## ⛔ 1. On-device E2E across every role (+ airplane-mode offline→sync)

**Why it's pending:** the Android emulator does not boot in the dev sandbox (no
hardware acceleration), and Flutter's `integration_test/*` suites require
`flutter drive` against a *real* device — they can't run under plain
`flutter test`.

**What IS already verified (code-side):**
- The daily-workflow flow *logic* passes via the runnable widget-test copies in
  `apps/flutter/test/integration/` (auth, attendance, grade, messaging,
  offline-sync — 18 tests).
- Save-service unit tests cover the online + offline-queue paths for attendance,
  grades, clinic visits, and security rounds.
- Android build readiness is proven in CI; the iOS project and build workflow remain, with signing/store validation owner-gated.

**What's needed to close it (pick one):**
- [ ] Run on a connected Android phone or a working emulator:
      `cd apps/flutter && flutter test integration_test/ -d <deviceId>`
- [ ] **OR** wire **Firebase Test Lab** into CI (recommended — no local device
      needed). Sketch: build a debug+test APK with
      `flutter build apk --debug` + the integration-test instrumentation, then
      `gcloud firebase test android run` in a GitHub Actions job. (Ask Claude to
      "wire up Firebase Test Lab for the Flutter integration tests" — it can
      author the workflow.)
- [ ] Manual pass per role: log in as **admin, teacher, parent, student, nurse,
      security**, confirm each lands on its own dashboard, exercise the primary
      action, then **airplane-mode → mark attendance / log a clinic visit / log
      a patrol round → re-enable network → confirm it syncs** (the sync-status
      indicator should drain to 0 pending).

---

## ⛔ 2. Low-end Android (2 GB RAM) + 3G load/perf pass

**Why it's pending:** needs a low-end emulator profile or a real low-end device
(Samsung Galaxy A03-class), which the sandbox can't run.

**What IS already in place (code-side):**
- Startup work is deferred after first frame (Firebase, sync, tray, perf HUD).
- List virtualization (`OptimizedList`), lazy image loading with thumbnails,
  portrait-lock to cut layout cost.
- `PerformanceMonitor` tracks slow frames (>16 ms) in debug/profile builds.

**What's needed to close it:**
- [ ] Create a 2 GB AVD (or use a real A03-class device):
      `flutter emulators --create --name low_end` then set RAM to 2048 in the AVD
      config.
- [ ] Profile cold start, scroll jank, and memory on it:
      `flutter run --profile -d <lowEnd>` + DevTools timeline.
- [ ] Throttle to 3G in the emulator (Extended controls → Cellular → Network
      type: HSPDA / signal poor) and confirm every daily workflow stays usable
      offline-first, and the data budget targets in
      `docs/architecture/specs/UX_SPEC.md` hold.
- [ ] Confirm the `SyncQueueManager` startup read isn't a perceptible stall with
      a large pending queue (the secure-storage decrypt is on the critical path —
      see the #9 enhancement note below).

---

## ⛔ 4. App-store build & submission

**Why it's pending:** needs your **Apple Developer** + **Google Play Console**
accounts (miltonadina@gmail.com) — the upload/submission can't happen from the
dev sandbox.

**What IS already configured (code-side):**
- Version `1.0.0+1`, applicationId `school.brightpath.brightpath`.
- Android release signing wired via `android/key.properties` (the keystore is
  correctly **excluded** from the repo).
- R8/shrink enabled; ABI splits (arm64-v8a, armeabi-v7a) + AAB language/density
  splits.
- iOS bundle id + `DEVELOPMENT_TEAM` set; deployment target iOS 13.
- Release workflow exists: `.github/workflows/flutter-release.yml`.

**What's needed to close it:**
- [ ] Generate/store the Android release keystore + `key.properties` (in CI
      secrets, not the repo). Build: `flutter build appbundle --release`.
- [ ] Apple: create the App Store Connect app record, signing certs +
      provisioning profile, push-notification (`aps-environment`) entitlement.
      Build: `flutter build ipa --release`.
- [ ] Store metadata: screenshots, descriptions, privacy nutrition labels,
      content rating, and the privacy-policy URL.
- [ ] First submission to TestFlight / Play internal testing, then production
      review.

---

## 📋 Related post-launch enhancement (not blocking)

**#9 — Sync-queue drift migration (crash-safety).** The offline queue currently
uses `FlutterSecureStorage` (encrypted JSON, persisted on every enqueue, 500-op
cap). A crash mid-write could truncate it, and the cap is an extreme edge.
The drift `SyncOperations` table is already defined but unused — migrating
`SyncQueueManager` onto it makes the queue transactional/crash-safe and removes
the cap. Foreground (30 s) + reconnect + WorkManager background sync cover normal
use, so this is a hardening task, not a launch blocker. Ask Claude to "do the
sync-queue drift migration" when ready.

## [R50] Flutter offline DB encryption-at-rest (SQLCipher) — device-verification-gated

**Finding (R50 MED):** `apps/flutter/lib/core/database/app_database.dart` opens the drift
SQLite file (`brightpath.sqlite`, holds cached student PII + message bodies) as PLAINTEXT
via `NativeDatabase.createInBackground(file)`. On a rooted device or via an adb/iTunes
backup an attacker can read the raw file.

**Why deferred (external blocker, not a shortcut):** the fix is a native dependency swap
(`sqlite3_flutter_libs` → `sqlcipher_flutter_libs`) + `PRAGMA key`. Host `flutter test`
links the *system* libsqlite3, NOT the SQLCipher build, so a green host test would be a
FALSE positive — encryption-at-rest is only meaningfully verifiable on a supported mobile
device build. Shipping it unverified also risks bricking every user's offline DB (a plaintext legacy
file can't be opened with a key). Requires on-device verification Milton must run.

**Implementation plan (ready to execute on device hardware):**
1. pubspec: replace `sqlite3_flutter_libs: ^0.6.0+eol` with `sqlcipher_flutter_libs`
   (keep `flutter_secure_storage: ^10.3.1` — already present, holds the key).
2. Key: on first open, generate 32 random bytes → base64 → store under a fixed key in
   FlutterSecureStorage (`db_cipher_key`); read it back on subsequent opens.
3. Open: `NativeDatabase.createInBackground(file, setup: (raw) => raw.execute("PRAGMA key = '<key>'"))`.
4. Legacy plaintext migration: wrap the first query in try/catch; on "file is not a database"
   (an unencrypted legacy file opened with a key), delete the file + recreate encrypted — the
   cache resyncs from the backend, so no durable data is lost. NEVER brick the app.
5. Verify ON DEVICE: build + run on Android + iOS; confirm the on-disk file is not readable as
   plaintext (`strings brightpath.sqlite` shows no student names); confirm a fresh install +
   offline sync round-trips; confirm an upgrade-over-plaintext path recreates cleanly.

## [R59] Server-side session revocation — session-tracking not wired (architectural, deferred)

**Finding (R59 MED):** `SupabaseStrategy.validate()` (the sole gate for every authed
request) checks `profiles.status` but never `user_sessions.is_active`, so a token whose
`user_sessions` row was terminated ("Sign out all other devices") keeps working until its
natural Supabase TTL.

**Why deferred (not a quick hardening fix):** the `user_sessions` table is **never
populated** anywhere in the backend or edge functions — grep finds only `CREATE TABLE`,
indexes, RLS policies, and the `is_active=false` *terminate* updates; there is **no
INSERT/create**. So the "active sessions / terminate session" security-console feature is
already non-functional (nothing to revoke), and a `validate()`-only check against
`user_sessions` would be **inert** (no rows to match) while adding a per-request DB query.
A correct fix requires **building session-tracking**: populate `user_sessions` on login
(via an edge auth-hook or the client) keyed by the Supabase `session_id` claim, then have
`validate()` reject a token whose session row is `is_active=false`. That is a feature spanning
the Supabase auth layer + edge, not a code-hardening change — needs owner/architecture scope.

**Related (fixed in R59):** `must_change_password` was a similar portal-only enforcement
gap and IS enforceable server-side (a real `profiles` column) — fixed via a global guard +
allowlist. Session revocation differs only because its backing table is unpopulated.

## Owner action — enable account lockout (added 2026-07-25)

Account lockout is implemented but reports itself INACTIVE until you switch on
the attested login-attempt ingest. `GET /security/settings` now returns an
`enforcement` block; `enforcement.lockout` is `false` while this is unset, and
the compliance screen must not claim lockout protection in that state.

Why it needs you: the backend never observes a failed sign-in — Supabase Auth
performs the credential check, and `POST /auth/session/login` fires only after a
success. Letting the portal report its own failures would create an
unauthenticated "user X failed to log in" endpoint, i.e. a button that locks any
account on demand. So the report must come from the identity provider, proving
itself with a shared secret no client holds.

1. Generate a strong secret and set `AUTH_HOOK_SECRET` on the backend project.
2. Point the Supabase password-verification auth hook at
   `POST /api/v1/internal/auth-hooks/login-attempt` with header
   `Authorization: Bearer <AUTH_HOOK_SECRET>`.
3. Confirm the provider's payload field names against `LoginAttemptHookDto`
   (`user_id`, `success`, `ip_address`) and add a thin mapping if they differ —
   the DTO is deliberately our own shape rather than an assumed provider schema.
4. Re-check `GET /security/settings` → `enforcement.lockout` should now be true.

Until step 1 is done, thresholds are still honoured for any attempt that IS
recorded, but nothing records failures, so no account will lock.

**MFA is enforced from this deploy.** Any tenant whose saved `require_mfa` is
already true will start 403-ing (`code: MFA_REQUIRED`) callers with no verified
second factor. The portal redirects those users to `/security/mfa` to enrol, and
the enrolment endpoints plus own-profile read are exempt so nobody is locked out
of becoming compliant. Worth confirming which tenants have `require_mfa = true`
before deploying, since for them this changes from a no-op to a real gate.

---

## iOS push notifications are inert — `GoogleService-Info.plist` is missing

`apps/flutter/ios/Runner/GoogleService-Info.plist` does not exist anywhere in
the repo or on disk, and `PushNotificationService.initialize()` calls
`Firebase.initializeApp()` with no `options:`, so it resolves configuration
purely from that native file.

This does **not** crash. The init is wrapped in a try/catch that logs and
returns, deliberately, because push is treated as optional:

```
[PushNotificationService] Firebase init failed — push notifications disabled.
```

The consequence is quiet rather than loud: on iOS, no device token is ever
registered, so **every push notification the platform sends to an iOS user is
silently dropped** — grade releases, messages, approvals, fee reminders. The
app looks healthy. Android is unaffected (its `google-services.json` is now
tracked).

**Owner action** (cannot be done for you — the file is generated per-app in the
Firebase console):

1. Firebase console → project `brghtpath-e1f46` → add/select the iOS app with
   bundle id matching `apps/flutter/ios/Runner.xcodeproj` (`PRODUCT_BUNDLE_IDENTIFIER`).
2. Download `GoogleService-Info.plist`.
3. Place it at `apps/flutter/ios/Runner/GoogleService-Info.plist` and add it to
   the Runner target in Xcode (it must be a bundle resource, not just on disk).
4. Upload the APNs auth key (.p8) to Firebase → Cloud Messaging, or iOS pushes
   still will not deliver even with the plist present.
5. To commit it, the pre-commit guard must be told it is allowed — it currently
   blocks `GoogleService-Info.plist` by name, and that block was deliberately
   left in place. Decide the same way as for Android: track it (it ships inside
   the IPA) or inject it in CI from a secret.

**Before placing the plist, note (2026-11-28, iOS Simulator finding):** with
the file in the bundle, Firebase starts at launch on iOS without
`PushProviderGate`. `firebase_core` 4.12.1's `+[FLTFirebaseCorePlugin
sharedInstance]` (run from `registerWithRegistrar:`, which
`GeneratedPluginRegistrant` calls from `AppDelegate.didInitializeImplicitFlutterEngine`)
calls `[FIRApp configureWithOptions:]` whenever `[FIROptions defaultOptions]`
finds the plist, and that starts Firebase Installations as an eager component.
`FirebaseMessagingAutoInitEnabled=false` does not stop it. So the plist's
presence alone breaks the "push is inert unless admitted" rule on iOS. The
fix (how the iOS options reach Firebase only after admission) is an owner
decision, see `docs/evidence/native/adr-012-ios-simulator-20261127.md`.

Verification once done: a debug build should no longer log the line above, and
`POST /notifications/device-token` should receive a token with
`platform: "ios"`.
