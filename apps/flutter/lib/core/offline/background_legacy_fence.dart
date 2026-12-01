import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../auth/app_secure_storage.dart' show legacyWhenUnlockedIOSOptions;
import '../auth/sync_session_fence.dart';

/// An upgrade can first launch in the background while the device is locked.
/// If native Keychain migration cannot touch the old WhenUnlocked entries yet,
/// reads under the new policy return null. Probe only the missing fence keys
/// with the legacy policy: a locked read throws, while an unlocked legacy value
/// proves migration is still pending. Either case makes this task retry instead
/// of falsely reporting an empty successful drain.
Future<void> rejectHiddenLegacyFence(
  FlutterSecureStorage storage,
  String? userId,
  String? tenantId,
) async {
  final legacyUserId = userId == null
      ? await storage.read(
          key: syncUserIdKey,
          iOptions: legacyWhenUnlockedIOSOptions,
        )
      : null;
  final legacyTenantId = tenantId == null
      ? await storage.read(
          key: syncTenantIdKey,
          iOptions: legacyWhenUnlockedIOSOptions,
        )
      : null;
  if (legacyUserId != null || legacyTenantId != null) {
    throw StateError('Secure-storage accessibility migration is pending');
  }
}
