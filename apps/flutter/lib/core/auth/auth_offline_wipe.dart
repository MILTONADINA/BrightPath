import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../database/database_provider.dart';
import '../offline/sync_service.dart';

/// R7-20: wipe persisted offline data on logout so a shared device never
/// leaves the previous user's cached records (drift DB) or queued mutations
/// (sync queue) behind for the next user. Mirrors the portal's
/// flushClientSessionData() flush-everything-on-logout standard.
///
/// Extracted from [AuthNotifier] to keep auth_service.dart under the Flutter
/// 200-line god-file limit (typedef-DI helper pattern). Best-effort: a failure
/// here must never block the rest of sign-out.
Future<void> wipeOfflineData(Ref ref) async {
  try {
    final db = ref.read(appDatabaseProvider);
    await db.transaction(() async {
      for (final table in db.allTables) {
        await db.delete(table).go();
      }
    });
  } catch (e) {
    debugPrint('[Auth] Offline DB wipe failed (non-fatal): $e');
  }
  try {
    await ref.read(syncQueueProvider).clearAll();
  } catch (e) {
    debugPrint('[Auth] Sync queue wipe failed (non-fatal): $e');
  }
}
