import Flutter
import UIKit
import UserNotifications
import workmanager_apple

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  typealias KeychainMigration = () -> KeychainAccessibilityMigrationResult

  // Internal seams let RunnerTests invoke the real UIApplication lifecycle
  // methods while replacing native side effects. A test therefore fails if
  // either lifecycle hook becomes unwired or their launch order changes.
  var keychainMigration: KeychainMigration = {
    KeychainAccessibilityMigrator().migrate()
  }
  var backgroundSyncRegistration: () -> Void = {
    // The sync isolate uses secure storage and SQLite, so registering only the
    // Workmanager plugin leaves the callback alive but unable to drain its queue.
    // The backup-exclusion channel is registered for this engine too:
    // AppDatabase.open always asks it to exclude the store, and a missing
    // handler throws MissingPluginException before the queue is touched.
    WorkmanagerPlugin.setPluginRegistrantCallback { registry in
      GeneratedPluginRegistrant.register(with: registry)
      AppDelegate.registerBackupExclusion(with: registry)
    }
    // Dart submits this exact identifier through BGTaskScheduler; without a
    // launch handler iOS accepts no work and the offline queue waits for foreground.
    WorkmanagerPlugin.registerPeriodicTask(
      withIdentifier: "brightpath.backgroundSync",
      frequency: NSNumber(value: 15 * 60)
    )
  }

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // Firebase Messaging replaces the notification-center delegate while its
    // plugin registers. Install FlutterAppDelegate first so Firebase preserves
    // and forwards foreground presentation and local-notification tap callbacks.
    UNUserNotificationCenter.current().delegate = self
    retryKeychainAccessibilityMigration()
    backgroundSyncRegistration()
    return finishFlutterLaunch(
      application,
      didFinishLaunchingWithOptions: launchOptions
    )
  }

  override func applicationWillEnterForeground(_ application: UIApplication) {
    // A background launch while locked may not be allowed to update legacy
    // WhenUnlocked items. Retry as the app returns to an unlocked foreground.
    retryKeychainAccessibilityMigration()
    notifyFlutterWillEnterForeground(application)
  }

  /// Existing installs wrote flutter_secure_storage items as WhenUnlocked.
  /// Update the accessibility attribute atomically so switching Dart readers
  /// to AfterFirstUnlockThisDeviceOnly cannot hide tokens or queued writes.
  /// Internal so the active UIScene lifecycle can retry after device unlock.
  func retryKeychainAccessibilityMigration() {
    if case let .failed(status) = keychainMigration() {
      NSLog("[BrightPath] Keychain accessibility migration failed: %d", status)
    }
  }

  // Overridden only by RunnerTests to avoid starting a second Flutter engine
  // while exercising the real AppDelegate lifecycle entry points.
  func finishFlutterLaunch(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func notifyFlutterWillEnterForeground(_ application: UIApplication) {
    super.applicationWillEnterForeground(application)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    AppDelegate.registerBackupExclusion(with: engineBridge.pluginRegistry)
  }

  /// ADR-011 "Backup exclusion": one handler for every engine that can open the
  /// store - the UI engine and the WorkManager background engine. The accepted
  /// path is restricted to the app's own Documents directory, so no Dart caller
  /// can mark an arbitrary directory as non-backed-up, and a missing registrar
  /// returns instead of aborting engine start-up.
  static func registerBackupExclusion(with registry: FlutterPluginRegistry) {
    guard let registrar = registry.registrar(forPlugin: "BackupExclusion") else { return }
    let channel = FlutterMethodChannel(
      name: "brightpath/backup_exclusion", binaryMessenger: registrar.messenger())
    channel.setMethodCallHandler { call, result in
      guard call.method == "excludeDatabase" else {
        result(FlutterMethodNotImplemented)
        return
      }
      guard let path = call.arguments as? String,
            let documents = FileManager.default.urls(
              for: .documentDirectory, in: .userDomainMask).first else {
        result(FlutterError(code: "invalid_database", message: nil, details: nil))
        return
      }
      let database = URL(fileURLWithPath: path).standardizedFileURL
      guard database.lastPathComponent == "brightpath.sqlite",
            database.deletingLastPathComponent().path
              == documents.standardizedFileURL.path else {
        result(FlutterError(code: "invalid_database", message: nil, details: nil))
        return
      }
      do {
        let directory = database.deletingLastPathComponent()
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        var parent = directory
        try parent.setResourceValues(values)
        guard try parent.resourceValues(forKeys: [.isExcludedFromBackupKey])
          .isExcludedFromBackup == true else {
          throw NSError(domain: "BackupExclusion", code: 1)
        }
        for suffix in ["", "-wal", "-shm"] {
          var file = URL(fileURLWithPath: path + suffix)
          if FileManager.default.fileExists(atPath: file.path) {
            try file.setResourceValues(values)
            guard try file.resourceValues(forKeys: [.isExcludedFromBackupKey])
              .isExcludedFromBackup == true else {
              throw NSError(domain: "BackupExclusion", code: 1)
            }
          }
        }
        result(nil)
      } catch {
        result(FlutterError(code: "backup_exclusion_failed", message: nil, details: nil))
      }
    }
  }
}
