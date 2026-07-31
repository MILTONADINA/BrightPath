import Foundation
import Security

enum KeychainAccessibilityMigrationResult: Equatable {
  case migrated
  case noLegacyItems
  case failed(OSStatus)
}

struct KeychainAccessibilityMigrator {
  typealias UpdateItem = (CFDictionary, CFDictionary) -> OSStatus

  private let updateItem: UpdateItem

  init(updateItem: @escaping UpdateItem = SecItemUpdate) {
    self.updateItem = updateItem
  }

  func migrate() -> KeychainAccessibilityMigrationResult {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "flutter_secure_storage_service",
      kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlocked,
    ]
    let update: [String: Any] = [
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]

    switch updateItem(query as CFDictionary, update as CFDictionary) {
    case errSecSuccess:
      return .migrated
    case errSecItemNotFound:
      return .noLegacyItems
    case let status:
      return .failed(status)
    }
  }
}
