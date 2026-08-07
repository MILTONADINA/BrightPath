import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../auth/auth_service.dart';
import 'sync_queue.dart';
import 'sync_service.dart';

/// Resolves the signed-in user id. Save services read this ONCE at the start
/// of a save, so the queued op records who actually did the work rather than
/// whoever happens to be signed in by the time a slow request finally fails.
typedef UserIdProvider = String? Function();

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
  // A DIFFERENT school is still a hard reject — cross-tenant work must never
  // enter this device's queue.
  if (op.tenantId.isNotEmpty && op.tenantId != tenantId) {
    throw StateError('Offline save belongs to a different school.');
  }
  // A different USER inside the same school is NOT an error: the op was
  // stamped when the save began, and an involuntary sign-out (or a shared
  // device changing hands) can land the enqueue under the next session. Keep
  // the original author — rejecting here would DISCARD their attendance marks
  // or clinic visit, and stamping the newcomer would file the work under the
  // wrong person. The drain already fences per-user (sync_service.dart: it
  // `continue`s past ops whose userId != session, never deleting them), so the
  // op simply waits and replays when its author signs back in.
  if (op.userId.isNotEmpty && op.userId != userId) {
    return op.copyWith(tenantId: tenantId);
  }
  return op.copyWith(userId: userId, tenantId: tenantId);
}
