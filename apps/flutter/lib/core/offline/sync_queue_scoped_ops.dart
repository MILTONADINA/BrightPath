part of 'sync_queue.dart';

/// Less-common queue transitions kept outside the capped manager source.
extension SyncQueueScopedOps on SyncQueueManager {
  /// Persist a fresh operation already claimed by the foreground transfer.
  /// Enqueue + claim share one durable RMW, so a background drain can never
  /// race through the pending state and upload the same bytes concurrently.
  Future<void> enqueueClaimed(SyncOperation operation) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _mutate((q) {
      SyncQueueMutations.enqueue(
        q,
        operation,
        maxQueueSize: SyncQueueManager.maxQueueSize,
        maxRetries: SyncQueueManager.maxRetries,
      );
      if (!SyncQueueStateMutations.claim(q, operation.id, now)) {
        throw StateError('New upload operation could not be claimed');
      }
    });
  }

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

  /// Preserve retry budget and pause only operations that can hit the backend
  /// throttler [bucket] that returned 429.
  Future<void> deferRateLimit(
    String id,
    int? retryNotBeforeAt,
    String bucket,
  ) =>
      _mutate(
        (q) => SyncRateLimitMutations.defer(
          q,
          id,
          retryNotBeforeAt,
          bucket,
        ),
      );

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
    String? operationId,
  }) =>
      _mutate(
        (q) => SyncQueueConflictMutations.requeueConflicted(
          q,
          userId: userId,
          tenantId: tenantId,
          operationId: operationId,
        ),
      );

  Future<int> discardConflictedAtomically({
    String? userId,
    String? tenantId,
    String? operationId,
  }) =>
      _mutate(
        (q) => SyncQueueConflictMutations.discardConflicted(
          q,
          userId: userId,
          tenantId: tenantId,
          operationId: operationId,
        ),
      );
}
