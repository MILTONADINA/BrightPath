# iOS release build without code signing (P4 #35), 2026-11-26

## Commands

```
cd apps/flutter
FLUTTER_SUPPRESS_ANALYTICS=true flutter pub get
FLUTTER_SUPPRESS_ANALYTICS=true flutter build ios --release --no-codesign
FLUTTER_SUPPRESS_ANALYTICS=true flutter test test/integration/ios_native_configuration_test.dart
```

Toolchain: Flutter 3.47.4 stable, CocoaPods 1.16.2. No simulator, signing
identity or provisioning profile was used or created.

## Result

`flutter build ios --release --no-codesign` exits 0:
`Built build/ios/iphoneos/Runner.app (35.1MB)`; `du -sh` reports 34M.
`codesign -dv` reports "code object is not signed at all" (expected).
Frameworks: App, Flutter, objective_c, open_filex, Sentry, sqlcipher,
workmanager_apple. MinimumOSVersion 15.0.

## Failures found and fixes

1. Flutter 3.47 auto-migrates Runner.xcodeproj to Swift Package Manager because
   `sentry_flutter` is SPM-only (disabling SPM in pubspec fails with that
   message). `open_filex` and `workmanager_apple` stay CocoaPods, so the build
   runs in mixed mode. The Podfile `post_install` raised "Privacy manifest
   resource targets not found: firebase_messaging..., package_info_plus..."
   because those two plugins are no longer pod targets. Fix: that raise is now
   a `Pod::UI.warn`; overrides still apply to any plugin that is a pod. The
   Flutter-generated SPM integration (project.pbxproj, scheme, Package.resolved,
   workspace swiftpm dir) and the shrunken Podfile.lock are committed.
2. Xcode build input `ios/Runner/GoogleService-Info.plist` is absent in a clean
   clone (owner-provided Firebase config). For this compile-only check a
   throwaway placeholder file (no real values) was created and deleted after the
   build. The owner must supply the real file for a distributable build.
3. `NSPhotoLibraryAddUsageDescription` removed from Info.plist: nothing in
   `lib/` or `ios/Runner` saves to the photo library (image_picker only reads
   via ImageSource.camera/gallery). Rebuilt; key absent from the built plist.

## Release plist and entitlement checks (built Runner.app/Info.plist)

| Check | Result |
|---|---|
| NSAppTransportSecurity absent (no arbitrary loads; ATS defaults apply) | pass (count 0) |
| Usage descriptions present: NSCameraUsageDescription, NSPhotoLibraryUsageDescription only | pass; both used by image_picker |
| Other usage keys (location, microphone, FaceID, contacts) | absent |
| UIBackgroundModes = fetch, remote-notification | matches spec use (WorkManager sync, push) |
| BGTaskSchedulerPermittedIdentifiers = brightpath.backgroundSync | matches AppDelegate |
| Custody storage keychain accessibility | `first_unlock_this_device` in `lib/core/auth/app_secure_storage.dart`; `KeychainAccessibilityMigrator.swift` migrates legacy WhenUnlocked items to AfterFirstUnlockThisDeviceOnly |
| Config test `ios_native_configuration_test.dart` | 4 passed |

## Not verified / owner acts

- `Runner.entitlements` has `aps-environment = development`; the production
  value is set at App Store signing (owner act).
- No Data Protection entitlement is set explicitly; iOS default file protection
  and the keychain class above apply. Not changed here.
- Real GoogleService-Info.plist, signing identity and provisioning are owner
  acts. Release behaviour on a device was not exercised.
