import 'package:flutter/foundation.dart' show mapEquals;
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

/// Resolves the one custody adapter and rejects a second policy.
///
/// Keychain accessibility participates in the item query, so an entry written
/// through a different [FlutterSecureStorage] is invisible to every reader on
/// [appSecureStorage] and survives a purge. Credential-bearing writers may omit
/// the adapter; they may not replace it.
FlutterSecureStorage resolveCustodyAdapter(FlutterSecureStorage? storage) {
  if (storage == null) return appSecureStorage;
  final samePolicy =
      mapEquals(storage.iOptions.params, appSecureStorage.iOptions.params) &&
          mapEquals(storage.aOptions.params, appSecureStorage.aOptions.params);
  if (samePolicy) return appSecureStorage;
  throw ArgumentError.value(
    storage,
    'storage',
    'Custody entries must use the shared appSecureStorage policy.',
  );
}

/// The policy used by releases before R95. Background sync probes it only when
/// the new policy cannot see a session fence, so an upgrade-time migration miss
/// is reported as a retry instead of as a successful empty drain.
const legacyWhenUnlockedIOSOptions = IOSOptions(
  accessibility: KeychainAccessibility.unlocked,
);
