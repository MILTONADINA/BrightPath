part of 'sync_queue.dart';

/// Less-common queue transitions kept outside the capped manager source.
extension SyncQueueScopedOps on SyncQueueManager {
  /// Persist and claim a foreground transfer in one RMW. Returns false only
  /// when an inherited Retry-After keeps it durably pending for later replay,
  /// so a background drain can never race a foreground byte transfer.
  Future<bool> enqueueClaimed(SyncOperation operation) async {
    final stamped = await boundAtCreation(operation);
    final now = DateTime.now().millisecondsSinceEpoch;
    return _mutate((q) {
      SyncQueueMutations.enqueue(
        q,
        stamped,
        maxQueueSize: SyncQueueManager.maxQueueSize,
      );
      SyncRateLimitMutations.rebaseClockRollback(q, now);
      return SyncQueueStateMutations.claim(q, stamped.id, now);
    });
  }

  /// One user Save is one durable queue mutation: capacity failure on any row
  /// leaves the entire batch unpersisted instead of committing a prefix.
  Future<void> enqueueBatch(List<SyncOperation> operations) async {
    if (operations.isEmpty) return;
    final stamped = [
      for (final operation in operations) await boundAtCreation(operation),
    ];
    await _mutate(
      (q) => SyncQueueMutations.enqueueBatch(
        q,
        stamped,
        maxQueueSize: SyncQueueManager.maxQueueSize,
      ),
    );
  }

  /// ADR-012 F7: hold one intent in quarantine under its owner. The row keeps
  /// its payload, owner and identity; it is never dispatched again and never
  /// re-bound to another generation (O10).
  Future<bool> quarantine(String id) =>
      _mutate((q) => quarantineOperation(q, id));

  /// Reconsider expired claims on every drain, not only at process startup.
  /// Otherwise a relaunch inside the five-minute safety lease leaves the op
  /// permanently invisible after that lease expires while the app stays open.
  Future<List<SyncOperation>> recoverStaleClaimsAndGetPending() {
    final now = DateTime.now().millisecondsSinceEpoch;
    return _mutate((q) {
      SyncQueueStateMutations.recoverStaleClaims(q, now);
      SyncRateLimitMutations.rebaseClockRollback(q, now);
      return q
          .where(
            (op) =>
                op.status == SyncStatus.pending ||
                op.status == SyncStatus.indeterminate,
          )
          .toList();
    });
  }

  Future<void> markSyncing(String id) =>
      _mutate((q) => SyncQueueStateMutations.markSyncing(q, id));

  Future<void> markCompleted(String id) =>
      _mutate((q) => SyncQueueStateMutations.markCompleted(q, id));

  /// The canonical effect exists, but this durable payload remains the local
  /// read-model handoff until an authoritative fetch observes the same identity.
  Future<void> markCommitted(String id) =>
      _mutate((q) => SyncQueueStateMutations.markCommitted(q, id));

  Future<void> beginIndeterminateReconciliation(
    String id,
    String replacementId,
  ) =>
      _mutate(
        (q) => SyncQueueStateMutations.beginIndeterminateReconciliation(
          q,
          id,
          replacementId,
        ),
      );

  /// Preserve retry budget and pause only operations that can hit the backend
  /// throttler [bucket] that returned 429.
  Future<void> deferRateLimit(
    String id,
    int? retryNotBeforeAt,
    String bucket,
    int observedAt,
  ) =>
      _mutate(
        (q) => SyncRateLimitMutations.defer(
          q,
          id,
          retryNotBeforeAt,
          bucket,
          observedAt,
        ),
      );

  /// Pause after an unreachable-server failure without charging the operation's
  /// permanent-failure retry budget.
  Future<void> deferConnectivity(
    String id,
    int retryNotBeforeAt,
    int observedAt,
    String note,
  ) =>
      _mutate(
        (q) => SyncConnectivityMutations.defer(
          q,
          id,
          retryNotBeforeAt,
          observedAt,
          note,
        ),
      );

  /// F-007 recovery: resurrect failed ops to pending (clean counter) for the
  /// banner's "Tap to retry". Returns the count.
  Future<int> requeueFailed({String? userId, String? tenantId}) => _mutate(
        (q) => SyncFailedQueueMutations.requeue(
          q,
          userId: userId,
          tenantId: tenantId,
        ),
      );

  Future<int> discardFailed({
    String? userId,
    String? tenantId,
    Set<String>? ids,
  }) =>
      _mutate(
        (q) => SyncFailedQueueMutations.discard(
          q,
          userId: userId,
          tenantId: tenantId,
          ids: ids,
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

  /// ADR-012 7.1: the explicit sign-out purge. Removes only [ids], the rows its
  /// count saw, and of those only this owner's in this tenant, in one locked
  /// write. A row added after the count stays. Returns the removed count.
  Future<int> purgeCounted({
    required String userId,
    required String tenantId,
    required Set<String> ids,
  }) =>
      _mutate((q) {
        final before = q.length;
        q.removeWhere(
          (op) =>
              ids.contains(op.id) &&
              op.userId == userId &&
              op.tenantId == tenantId,
        );
        return before - q.length;
      });

  /// Feature 27 FR-005: purge every record of one owner and tenant (explicit
  /// sign-out, revocation, profile withdrawal). Returns the removed count.
  Future<int> purgeOwner({required String userId, required String tenantId}) =>
      _mutate((q) {
        final before = q.length;
        q.removeWhere((op) => op.userId == userId && op.tenantId == tenantId);
        return before - q.length;
      });
}
