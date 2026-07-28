import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// One secure-storage policy for sessions, JWTs, the sync fence, and the queue.
///
/// iOS background refresh can run while the device is locked. The device-bound
/// AfterFirstUnlock variant keeps data unavailable until the first unlock after
/// reboot, permits later background access, and prevents migration to new
/// hardware. All readers and writers must share this option because Keychain
/// accessibility participates in flutter_secure_storage's item query.
const appSecureStorage = FlutterSecureStorage(
  iOptions: IOSOptions(
    accessibility: KeychainAccessibility.first_unlock_this_device,
  ),
);

/// The policy used by releases before R95. Background sync probes it only when
/// the new policy cannot see a session fence, so an upgrade-time migration miss
/// is reported as a retry instead of as a successful empty drain.
const legacyWhenUnlockedIOSOptions = IOSOptions(
  accessibility: KeychainAccessibility.unlocked,
);
