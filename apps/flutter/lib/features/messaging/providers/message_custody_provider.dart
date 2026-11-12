import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_operation.dart' show SyncStatus;
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../../core/offline/sync_state.dart';
import '../data/message_custody_recovery.dart';

/// FR-009: explicit custody state for chat intents queued on this device.
/// Foreign-owner intents are reported as locked, never displayed or drained.
/// Watches [syncStateProvider] so it tracks every queue mutation (including a
/// restart's reload and a custody change) instead of a one-time snapshot.
final messageCustodyRecoveryProvider = Provider<MessageCustodyRecovery>((ref) {
  ref.watch(syncStateProvider);
  final authState = ref.watch(authProvider);
  return messageCustodyRecovery(
    operations: ref.watch(syncQueueProvider).all,
    tenantId: authState.tenantId ?? '',
    userId: authState.user?.id ?? '',
  );
});

/// FR-009 for one conversation: how many of the session owner's own queued
/// sends for [conversationId] are still only on this device. A local save is
/// reported as "saved on this device, not yet sent" — never as delivered, read
/// or committed. Committed intents are excluded (the server already has them).
final conversationRetainedIntentsProvider =
    Provider.family<int, String>((ref, conversationId) {
  ref.watch(syncStateProvider);
  final authState = ref.watch(authProvider);
  final tenantId = authState.tenantId ?? '';
  final userId = authState.user?.id ?? '';
  if (tenantId.isEmpty || userId.isEmpty || conversationId.isEmpty) return 0;
  final owned = ref.watch(syncQueueProvider).all.where(
        (op) =>
            op.table == 'messages' &&
            op.status != SyncStatus.committed &&
            op.tenantId == tenantId &&
            op.userId == userId &&
            op.data['conversationId'] == conversationId,
      );
  return messageCustodyRecovery(
    operations: owned,
    tenantId: tenantId,
    userId: userId,
  ).retainedIntents;
});
