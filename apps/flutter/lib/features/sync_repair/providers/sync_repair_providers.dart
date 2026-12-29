import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../../core/offline/sync_state.dart';
import '../data/sync_repair_api.dart';
import '../data/sync_repair_reset.dart';
import '../data/sync_repair_scope.dart';

/// The signed-in principal's repair view of the device queue (FR-023,
/// FR-024). Watches [syncStateProvider] so it rebuilds on every queue mutation.
final syncRepairScopeProvider = Provider<SyncRepairScope>((ref) {
  ref.watch(syncStateProvider);
  final auth = ref.watch(authProvider);
  return buildSyncRepairScope(
    operations: ref.watch(syncQueueProvider).all,
    tenantId: auth.tenantId,
    userId: auth.user?.id,
    schoolId: auth.organizationId,
  );
});

/// The reset decision the server has not acknowledged yet. It outlives the
/// repair screen, so a retry reuses its identity, and never crosses principals.
class PendingResetIntent extends Notifier<SyncRepairIntent?> {
  @override
  SyncRepairIntent? build() {
    ref.watch(authProvider.select((auth) => (auth.user?.id, auth.tenantId)));
    return null;
  }

  /// The pending intent while it still states the same facts, else a new one:
  /// one idempotency key never carries two different bodies.
  SyncRepairIntent forScope(SyncRepairScope scope) {
    final pending = state;
    if (pending != null &&
        pending.unsyncedCount == scope.unsyncedCount &&
        pending.disclosedRpo == disclosedRecoveryPoint(scope)) {
      return pending;
    }
    return state = newUserResetIntent(scope);
  }

  /// The decision is finished; the next one is new.
  void settle() => state = null;
}

final pendingResetIntentProvider =
    NotifierProvider<PendingResetIntent, SyncRepairIntent?>(
  PendingResetIntent.new,
);
