# Android release build evidence (2026-11-26)

Status: NON-PUBLISHABLE artifacts. Debug-signed. NOT store-ready.

## Commands (from apps/flutter, no keystore or android/key.properties present)

    FLUTTER_SUPPRESS_ANALYTICS=true BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE=true flutter build apk --release
    FLUTTER_SUPPRESS_ANALYTICS=true BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE=true flutter build appbundle --release

No Gradle/AGP/Kotlin/minSdk/proguard failure occurred; no source change was needed.
Without the env opt-in, the build deliberately fails ("Release signing is not
configured", R97 guard in android/app/build.gradle.kts, covered by
test/integration/android_native_configuration_test.dart and
scripts/test-flutter-workflow-guards.sh). That fail-closed guard was kept; the
opt-in is the only way to get a debug-signed artifact. Kotlin 2.2.20 emits a
Flutter warning that it will need >= 2.3.20 soon (not an error).

## Artifacts (build/app/outputs, gitignored)

| File | Bytes | sha256 |
|---|---|---|
| flutter-apk/app-release.apk (universal) | 93844614 | 649608b6014b8671e748676f63211d9128aab3d6de70789d39bfd2f1512999a6 |
| flutter-apk/app-arm64-v8a-release.apk | 33413077 | c099ca8961585dde1e6b42eeb9c4412d4a2240f8f9668ece085294c33aae97ca |
| flutter-apk/app-armeabi-v7a-release.apk | 30165363 | 9b2db6732467da2bb25b05a0bb55a821a44b65ad51a6fce65e4ece6ac9a708cf |
| bundle/release/app-release.aab | 87087987 | fa96c1a492e2eb9911deaff4be0ee56d07516befa7c4f76a5d2834735569e15c |

Bit-for-bit reproducibility was NOT tested (one build each); digests are of this run.

## Signing

apksigner: signer "CN=Android Debug" (SHA-256 f9124fa30e157e6163cfdb267efb3ca899e4e69433ed433dce13563cdfc87bbf).
The AAB carries a debug signature too. Play would reject it for the release listing.
Store signing is an OWNER ACT: create the upload keystore off-repo, write
android/key.properties (storeFile/storePassword/keyAlias/keyPassword; both
gitignored), rebuild without the opt-in env var. No keystore or password was created or committed.

## Manifest checks (aapt2 on the built app-release.apk)

- Not debuggable: no android:debuggable attribute in the merged manifest. PASS
- Debug banner: debugShowCheckedModeBanner: false in lib/app_root.dart and lib/startup_recovery.dart, and release mode never shows it. PASS
- Cleartext: no usesCleartextTraffic attribute; networkSecurityConfig present with base-config cleartextTrafficPermitted="false", system trust anchors only. PASS
- allowBackup=false; fullBackupContent and dataExtractionRules present. PASS
- backup_rules.xml and data_extraction_rules.xml (cloud-backup and device-transfer) exclude FlutterSecureStorage*.xml, FlutterSharedPreferences.xml and app_flutter/brightpath.sqlite(-wal/-shm) (ADR-012 section 3). PASS
- Merged permissions: INTERNET, ACCESS_NETWORK_STATE, CAMERA, WAKE_LOCK, POST_NOTIFICATIONS, VIBRATE, RECEIVE_BOOT_COMPLETED, FOREGROUND_SERVICE, c2dm.RECEIVE, app-private DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION.
  READ_MEDIA_* and READ_EXTERNAL_STORAGE are removed. No location/contacts/SMS/phone/storage permissions.
  FOREGROUND_SERVICE and RECEIVE_BOOT_COMPLETED come from plugins (notifications/FCM); their need is not specified here and is flagged for owner review, not changed.
- minSdk 24 per build.gradle.kts comment; targetSdk 36, compileSdk 36.

Not performed: emulator/device install, Play pre-launch checks.
