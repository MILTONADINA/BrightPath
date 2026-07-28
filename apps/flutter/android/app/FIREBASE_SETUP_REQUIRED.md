# Android Firebase config is MISSING — owner action required

`google-services.json` is absent, so `Firebase.initializeApp()` in
`lib/core/notifications/push_notification_service.dart:51` cannot resolve an
Android app and **push notifications do not work on Android**.

## Why there is no file here

An automated fix generated a `google-services.json` whose `api_key` and
`mobilesdk_app_id` appear NOWHERE else in this repo, its docs, or its git
history — they were fabricated. That is strictly worse than the missing file:
the Gradle plugin applies cleanly, the build succeeds, Firebase initialises
against an app ID that does not exist, and push silently never works. The
generated test only asserted the file's existence and package name, so it could
never have detected the forgery. Removed 2026-07-28.

## The real fix (only Milton can do this)

1. https://console.firebase.google.com → project **brghtpath-e1f46**
   (the real project, per docs/LAUNCH_RUNBOOK.md).
2. Project settings → Your apps → Android app `school.brightpath.brightpath`.
   Register it if absent.
3. Download `google-services.json` and place it at
   `apps/flutter/android/app/google-services.json`.
4. iOS needs the counterpart: download `GoogleService-Info.plist` from the same
   project, add it to `apps/flutter/ios/Runner/` **through Xcode**, and commit
   it. The Xcode step must add it to the Runner target's Resources build phase;
   copying the file into the folder is not enough, because an unbundled plist
   makes Firebase init fail and no APNs token is ever registered.
5. Verify for real — not by asserting a file exists:
   build a release APK, install on a device, and confirm an FCM token reaches
   `POST /notifications/device-token`.

Do NOT commit a hand-written substitute. A wrong config fails silently; an
absent one fails loudly, which is the safer state until the real file exists.
