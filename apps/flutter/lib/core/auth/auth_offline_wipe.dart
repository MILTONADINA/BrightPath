import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../database/database_provider.dart';
import '../../features/tvet_placement/data/placement_log_tables.dart';

/// R7-20: wipe persisted CACHED READ data (drift DB) on logout so a shared
/// device never leaves the previous user's cached records behind for the next
/// user. Mirrors the portal's flush-cached-data-on-logout standard.
///
/// R44/R45 (data-loss HIGH): this MUST NOT clear the unsynced sync QUEUE. This
/// runs from the onAuthStateChange listener on EVERY session==null event —
/// including an INVOLUNTARY sign-out when the refresh token expires or is
/// revoked (the common case after a device has been offline for hours). Clearing
/// the queue there permanently destroyed a teacher's whole day of unsynced
/// attendance/grades, even with connectivity now available to sync them. The
/// F-008 per-user fence already keeps the queue safe across a logout/user-switch
/// (each op is stamped with its creator's userId and replays ONLY under that
/// user; drain does nothing while sessionUser is null), so the queue is
/// preserved until it either syncs or the user explicitly discards it via the
/// sync-debug overlay.
///
/// Extracted from [AuthNotifier] to keep auth_service.dart under the Flutter
/// 200-line god-file limit (typedef-DI helper pattern). Best-effort: a failure
/// here must never block the rest of sign-out.
Future<void> wipeOfflineData(Ref ref) async {
  try {
    final db = ref.read(appDatabaseProvider);
    await db.transaction(() async {
      for (final table in db.allTables) {
        // R48: NEVER wipe the Drift sync-operations queue — the F-008 invariant
        // (R44/R45) forbids destroying unsynced work on an involuntary sign-out,
        // exactly as the secure-storage SyncQueueManager is preserved.
        if (table.actualTableName == 'sync_operations') continue;
        // feature-92 FR-014 / US-92.7: unsynced placement log entries are
        // learner evidence; their custody (lock on involuntary sign-out,
        // purge only after a confirmed warning) is PlacementLogCustody's job.
        if (table.actualTableName == PlacementLogTableNames.drafts ||
            table.actualTableName == PlacementLogTableNames.devices) {
          continue;
        }
        // FR-007: file_upload_checkpoints is deliberately NOT exempt — a
        // sign-out or principal switch must purge every reservation ref.
        await db.delete(table).go();
      }
      // FR-007: explicit, so a future exemption edit above cannot keep refs.
      await db.delete(db.fileUploadCheckpoints).go();
    });
  } catch (e) {
    debugPrint('[Auth] Offline DB wipe failed (non-fatal): $e');
  }
  // Intentionally does NOT touch the sync queue — see the doc comment above.
}
