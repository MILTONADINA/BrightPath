import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../auth/auth_service.dart';
import 'sync_queue.dart';
import 'sync_service.dart';

/// Enqueues a [SyncOperation], stamping it with the current session user id so
/// the drain can fence per-user on shared devices (F-008). Feature save
/// services use this instead of calling `syncQueueProvider.enqueue` directly,
/// so every offline write carries its creator's identity.
typedef StampedEnqueue = Future<void> Function(SyncOperation operation);
typedef StampedEnqueueBatch = Future<void> Function(
  List<SyncOperation> operations,
);

final enqueueSyncProvider = Provider<StampedEnqueue>((ref) {
  // Resolve the queue + user LAZILY inside the closure (not at provider build),
  // so merely constructing a save service does not force syncQueueProvider —
  // online-only saves never touch the queue and must not require it overridden.
  return (op) async {
    final stamped = _stampForActiveSession(op, ref.read(authProvider));
    await ref.read(syncQueueProvider).enqueue(stamped);
  };
});

final enqueueSyncBatchProvider = Provider<StampedEnqueueBatch>((ref) {
  return (operations) async {
    final auth = ref.read(authProvider);
    final stamped = [
      for (final op in operations) _stampForActiveSession(op, auth),
    ];
    await ref.read(syncQueueProvider).enqueueBatch(stamped);
  };
});

SyncOperation _stampForActiveSession(SyncOperation op, AuthState auth) {
  final userId = auth.user?.id.trim() ?? '';
  final tenantId = auth.tenantId?.trim() ?? '';
  if (userId.isEmpty || tenantId.isEmpty) {
    throw StateError(
      'Your account and school are still loading. Wait a moment before '
      'saving offline.',
    );
  }
  if (op.userId.isNotEmpty && op.userId != userId) {
    throw StateError('Offline save belongs to a different signed-in user.');
  }
  if (op.tenantId.isNotEmpty && op.tenantId != tenantId) {
    throw StateError('Offline save belongs to a different school.');
  }
  return op.copyWith(userId: userId, tenantId: tenantId);
}
