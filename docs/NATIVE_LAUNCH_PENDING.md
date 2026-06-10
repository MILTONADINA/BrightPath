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
- The app builds for Android/iOS/macOS/Windows (CI workflows confirm).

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
