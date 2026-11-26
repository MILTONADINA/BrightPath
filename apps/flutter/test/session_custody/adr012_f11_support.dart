// Shared fakes for the ADR-012 F11 tests. Not a test file itself.

import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/storage/secure_entry_read_failure.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart' show adapterValue;
import '../helpers/fake_secure_storage.dart';

/// The platform refuses to read the session entry with [failure] for as long
/// as the entry exists (an absent entry reads as null, as on both platforms).
/// Every other entry is untouched. Deletes are recorded; [failDeletes] makes
/// the platform refuse them.
class UnreadableSessionStorage extends FakeSecureStorage {
  UnreadableSessionStorage(this.failure);
  final PlatformException? failure;
  final List<String> deletes = [];
  bool failDeletes = false;

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    final value = await super.read(key: key);
    final refusal = failure;
    if (refusal != null && key == nativeSessionPersistKey() && value != null) {
      throw refusal;
    }
    return value;
  }

  @override
  Future<void> delete({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    deletes.add(key);
    if (failDeletes) {
      throw PlatformException(code: iosSecurityResultCode, details: -25308);
    }
    return super.delete(key: key);
  }
}

/// A device with a stored session entry the platform refuses to read with
/// [failure], plus teacher A's sync fence.
UnreadableSessionStorage seededUnreadable(PlatformException failure) =>
    UnreadableSessionStorage(failure)
      ..seed(nativeSessionPersistKey(), adapterValue('old-refresh'))
      ..seed(syncUserIdKey, 'teacher-a')
      ..seed(syncTenantIdKey, 'tenant-1');

/// Every [SecureEntryDiagnostic] emitted during the current test.
List<SecureEntryDiagnostic> recordDiagnostics() {
  final events = <SecureEntryDiagnostic>[];
  final subscription = secureEntryDiagnostics.listen(events.add);
  addTearDown(subscription.cancel);
  return events;
}
