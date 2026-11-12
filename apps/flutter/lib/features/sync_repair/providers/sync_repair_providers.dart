import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../../core/offline/sync_state.dart';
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
  );
});
