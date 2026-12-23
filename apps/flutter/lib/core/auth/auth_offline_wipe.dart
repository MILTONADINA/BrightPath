import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../database/database_provider.dart';
import '../../features/tvet_placement/data/placement_log_tables.dart';
import '../offline/intent/intent_owner_custody.dart';
import '../offline/sync_queue.dart';
import '../offline/sync_service.dart' show syncQueueProvider;
import 'auth_service.dart';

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
///
/// Feature 27 FR-005: [purgeOwnerQueue] is set only by an explicit user
/// sign-out. It purges the signed-out owner's offline operation records (the
/// spec purges queues on sign-out); an involuntary session loss keeps them
/// fenced to their owner as above.
///
/// ADR-012 7.2: typed work (`offline_intents` and the typed outbox) is never
/// destroyed by this wipe. The owner purge here removes only its settled rows;
/// unsynced rows go only through a sign-out whose count the person confirmed.
Future<void> wipeOfflineData(Ref ref, {bool purgeOwnerQueue = false}) async {
  if (purgeOwnerQueue) await _purgeOwnerQueue(ref);
  try {
    final db = ref.read(appDatabaseProvider);
    await db.transaction(() async {
      for (final table in db.allTables) {
        // R48: NEVER wipe the Drift sync-operations queue — the F-008 invariant
        // (R44/R45) forbids destroying unsynced work on an involuntary sign-out,
        // exactly as the secure-storage SyncQueueManager is preserved.
        if (table.actualTableName == 'sync_operations') continue;
        // ADR-012 7.2 / feature 57 FR-023: typed intents are authored work,
        // kept for their owner; partition predicates fence everyone else.
        if (table.actualTableName == db.offlineIntents.actualTableName) {
          continue;
        }
        // feature-92 FR-014 / US-92.7: unsynced placement log entries are
        // learner evidence; their custody (lock on involuntary sign-out,
        // purge only after a confirmed warning) is PlacementLogCustody's job.
        if (table.actualTableName == PlacementLogTableNames.drafts ||
            table.actualTableName == PlacementLogTableNames.devices) {
          continue;
        }
        // FR-007: file_upload_checkpoints is deliberately NOT exempt — a
        // sign-out or principal switch must purge every reservation ref.
        // Offline operation records follow the same rule (owner purge only).
        if (table.actualTableName == 'offline_operation_records') continue;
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

Future<void> _purgeOwnerQueue(Ref ref) async {
  try {
    final auth = ref.read(authProvider);
    final userId = auth.user?.id;
    final tenantId = auth.tenantId;
    if (userId == null || tenantId == null) return;
    await ref
        .read(syncQueueProvider)
        .purgeOwner(userId: userId, tenantId: tenantId);
    // No count was confirmed here, so settled typed rows only.
    await IntentOwnerCustody(ref.read(appDatabaseProvider))
        .purge(userId: userId, tenantId: tenantId);
  } catch (e) {
    debugPrint('[Auth] Offline record purge failed (non-fatal): $e');
  }
}
