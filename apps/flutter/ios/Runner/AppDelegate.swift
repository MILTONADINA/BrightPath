import Flutter
import Security
import UIKit
import workmanager_apple

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    migrateSecureStorageForBackgroundAccess()
    // The sync isolate uses secure storage and SQLite, so registering only the
    // Workmanager plugin leaves the callback alive but unable to drain its queue.
    WorkmanagerPlugin.setPluginRegistrantCallback {
      GeneratedPluginRegistrant.register(with: $0)
    }
    // Dart submits this exact identifier through BGTaskScheduler; without a
    // launch handler iOS accepts no work and the offline queue waits for foreground.
    WorkmanagerPlugin.registerPeriodicTask(
      withIdentifier: "brightpath.backgroundSync",
      frequency: NSNumber(value: 15 * 60)
    )
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  override func applicationWillEnterForeground(_ application: UIApplication) {
    // A background launch while locked may not be allowed to update legacy
    // WhenUnlocked items. Retry as the app returns to an unlocked foreground.
    migrateSecureStorageForBackgroundAccess()
    super.applicationWillEnterForeground(application)
  }

  /// Existing installs wrote flutter_secure_storage items as WhenUnlocked.
  /// Update the accessibility attribute atomically so switching Dart readers
  /// to AfterFirstUnlockThisDeviceOnly cannot hide tokens or queued writes.
  private func migrateSecureStorageForBackgroundAccess() {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "flutter_secure_storage_service",
      kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlocked,
    ]
    let update: [String: Any] = [
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]
    let status = SecItemUpdate(query as CFDictionary, update as CFDictionary)
    if status != errSecSuccess && status != errSecItemNotFound {
      NSLog("[BrightPath] Keychain accessibility migration failed: %d", status)
    }
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
  }
}
