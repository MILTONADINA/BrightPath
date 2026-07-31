import Security
import UIKit
import XCTest
@testable import Runner

private final class LifecycleTestAppDelegate: AppDelegate {
  var events: [String] = []

  override func finishFlutterLaunch(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    events.append("flutter-launch")
    return true
  }

  override func notifyFlutterWillEnterForeground(_ application: UIApplication) {
    events.append("flutter-foreground")
  }
}

final class KeychainAccessibilityMigratorTests: XCTestCase {
  func testMigrationAtomicallyUpdatesOnlyLegacySecureStorageItems() {
    var updateCalls = 0
    let migrator = KeychainAccessibilityMigrator { query, update in
      updateCalls += 1

      let query = query as NSDictionary
      XCTAssertEqual(
        query[kSecClass as String] as? String,
        kSecClassGenericPassword as String
      )
      XCTAssertEqual(
        query[kSecAttrService as String] as? String,
        "flutter_secure_storage_service"
      )
      XCTAssertEqual(
        query[kSecAttrAccessible as String] as? String,
        kSecAttrAccessibleWhenUnlocked as String
      )

      let update = update as NSDictionary
      XCTAssertEqual(
        update[kSecAttrAccessible as String] as? String,
        kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly as String
      )
      XCTAssertEqual(update.count, 1)
      return errSecSuccess
    }

    XCTAssertEqual(migrator.migrate(), .migrated)
    XCTAssertEqual(updateCalls, 1)
  }

  func testMigrationTreatsMissingLegacyItemsAsComplete() {
    let migrator = KeychainAccessibilityMigrator { _, _ in
      errSecItemNotFound
    }

    XCTAssertEqual(migrator.migrate(), .noLegacyItems)
  }

  func testMigrationSurfacesUnexpectedKeychainFailures() {
    let denied = OSStatus(errSecInteractionNotAllowed)
    let migrator = KeychainAccessibilityMigrator { _, _ in denied }

    XCTAssertEqual(migrator.migrate(), .failed(denied))
  }

  func testAppLaunchMigratesBeforeRegisteringBackgroundSyncAndFlutter() {
    let appDelegate = LifecycleTestAppDelegate()
    appDelegate.keychainMigration = {
      appDelegate.events.append("keychain")
      return .noLegacyItems
    }
    appDelegate.backgroundSyncRegistration = {
      appDelegate.events.append("background-sync")
    }

    let launched = appDelegate.application(
      UIApplication.shared,
      didFinishLaunchingWithOptions: nil
    )

    XCTAssertTrue(launched)
    XCTAssertEqual(
      appDelegate.events,
      ["keychain", "background-sync", "flutter-launch"]
    )
  }

  func testForegroundRetriesMigrationBeforeNotifyingFlutter() {
    let appDelegate = LifecycleTestAppDelegate()
    appDelegate.keychainMigration = {
      appDelegate.events.append("keychain")
      return .migrated
    }

    appDelegate.applicationWillEnterForeground(UIApplication.shared)

    XCTAssertEqual(appDelegate.events, ["keychain", "flutter-foreground"])
  }
}
