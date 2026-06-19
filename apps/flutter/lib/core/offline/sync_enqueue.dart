import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../auth/auth_service.dart';
import 'sync_queue.dart';
import 'sync_service.dart';

/// Enqueues a [SyncOperation], stamping it with the current session user id so
/// the drain can fence per-user on shared devices (F-008). Feature save
/// services use this instead of calling `syncQueueProvider.enqueue` directly,
/// so every offline write carries its creator's identity.
typedef StampedEnqueue = Future<void> Function(SyncOperation operation);

final enqueueSyncProvider = Provider<StampedEnqueue>((ref) {
  // Resolve the queue + user LAZILY inside the closure (not at provider build),
  // so merely constructing a save service does not force syncQueueProvider —
  // online-only saves never touch the queue and must not require it overridden.
  return (op) async {
    final userId = ref.read(authProvider).user?.id ?? '';
    final stamped = op.userId.isEmpty && userId.isNotEmpty
        ? op.copyWith(userId: userId)
        : op;
    await ref.read(syncQueueProvider).enqueue(stamped);
  };
});
