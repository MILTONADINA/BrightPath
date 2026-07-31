part of 'sync_queue.dart';

/// Less-common queue transitions kept outside the capped manager source.
extension SyncQueueScopedOps on SyncQueueManager {
  /// One user Save is one durable queue mutation: capacity failure on any row
  /// leaves the entire batch unpersisted instead of committing a prefix.
  Future<void> enqueueBatch(List<SyncOperation> operations) async {
    if (operations.isEmpty) return;
    await _mutate(
      (q) => SyncQueueMutations.enqueueBatch(
        q,
        operations,
        maxQueueSize: SyncQueueManager.maxQueueSize,
        maxRetries: SyncQueueManager.maxRetries,
      ),
    );
  }

  /// Reconsider expired claims on every drain, not only at process startup.
  /// Otherwise a relaunch inside the five-minute safety lease leaves the op
  /// permanently invisible after that lease expires while the app stays open.
  Future<List<SyncOperation>> recoverStaleClaimsAndGetPending() {
    final now = DateTime.now().millisecondsSinceEpoch;
    return _mutate((q) {
      SyncQueueStateMutations.recoverStaleClaims(q, now);
      return q.where((op) => op.status == SyncStatus.pending).toList();
    });
  }

  Future<void> markSyncing(String id) =>
      _mutate((q) => SyncQueueStateMutations.markSyncing(q, id));

  Future<void> markCompleted(String id) =>
      _mutate((q) => SyncQueueStateMutations.markCompleted(q, id));

  /// F-007 recovery: resurrect failed ops to pending (clean counter) for the
  /// banner's "Tap to retry". Returns the count.
  Future<int> requeueFailed({String? userId, String? tenantId}) => _mutate(
        (q) => SyncQueueStateMutations.requeueFailed(
          q,
          userId: userId,
          tenantId: tenantId,
        ),
      );

  Future<int> requeueConflictedAtomically({
    String? userId,
    String? tenantId,
  }) =>
      _mutate(
        (q) => SyncQueueConflictMutations.requeueConflicted(
          q,
          userId: userId,
          tenantId: tenantId,
        ),
      );
}
