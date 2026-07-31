import 'sync_operation.dart';

/// Pure list-mutation helpers for [SyncQueueManager]'s read-modify-write. They
/// operate on the freshly re-loaded queue snapshot inside `_mutate`, so the
/// cross-isolate merge semantics are unchanged — extracted only to keep
/// sync_queue.dart within the file-size budget.
class SyncQueueMutations {
  const SyncQueueMutations._();

  /// Applies a Save action to a detached snapshot, then replaces [q] only
  /// after every operation passes deduplication and capacity checks.
  static void enqueueBatch(
    List<SyncOperation> q,
    List<SyncOperation> operations, {
    required int maxQueueSize,
    required int maxRetries,
  }) {
    final working = [for (final op in q) op.copyWith()];
    for (final operation in operations) {
      enqueue(
        working,
        operation,
        maxQueueSize: maxQueueSize,
        maxRetries: maxRetries,
      );
    }
    q
      ..clear()
      ..addAll(working);
  }

  /// Dedup-or-append an operation. An in-place update of an existing pending op
  /// never grows the queue, so it is allowed even when the queue is full;
  /// otherwise the capacity guard (Finding #23) may evict a TERMINAL op to make
  /// room, and throws if none can be freed.
  static void enqueue(
    List<SyncOperation> q,
    SyncOperation operation, {
    required int maxQueueSize,
    required int maxRetries,
  }) {
    // A server quota applies to the authenticated owner, including writes
    // queued after the 429. Inherit the latest durable deadline so a fresh edit
    // cannot jump ahead of already-deferred siblings after a reconnect.
    var retryAt = operation.retryNotBeforeAt;
    for (final existing in q) {
      if (!_sameOwnerScope(existing, operation)) continue;
      final existingRetryAt = existing.retryNotBeforeAt;
      if (existingRetryAt != null &&
          (retryAt == null || existingRetryAt > retryAt)) {
        retryAt = existingRetryAt;
      }
    }
    final queuedOperation = retryAt == operation.retryNotBeforeAt
        ? operation
        : operation.copyWith(retryNotBeforeAt: retryAt);

    // A terminal predecessor represents an older intent because it was already
    // durable before this enqueue. Keeping it lets "Retry"/"Keep mine" replay
    // stale fields after the new edit has synced, visibly reverting the user.
    // Identity is part of the key: one user/tenant must never supersede another
    // owner's retained work on a shared device.
    q.removeWhere(
      (op) =>
          _sameOwnerTarget(op, queuedOperation) &&
          (op.status == SyncStatus.failed ||
              op.status == SyncStatus.conflicted),
    );

    // Deduplicate FIRST: an in-place update of an existing pending op never
    // grows the queue, so it must be allowed even when the queue is full.
    final existingIndex = q.indexWhere(
      (op) =>
          _sameOwnerTarget(op, queuedOperation) &&
          op.status == SyncStatus.pending,
    );

    if (existingIndex >= 0) {
      q[existingIndex] = queuedOperation.copyWith(
        data: queuedOperation.data,
        timestamp: queuedOperation.timestamp,
      );
      return;
    }

    // Fix (in-flight coalescing): a `syncing` op for the same entity is already
    // mid-send with STALE data — it can't be coalesced in place (its request is
    // gone). Flag it SUPERSEDED and append the newer op as its own pending entry
    // so the newer intent wins on apply. The drain (SyncService) orders the new
    // op AFTER the in-flight one and drops the stale op if it fails, so an older
    // op can never overwrite a newer one for the same (table, entityId, type).
    for (final op in q) {
      if (op.status == SyncStatus.syncing &&
          _sameOwnerTarget(op, queuedOperation)) {
        op.superseded = true;
      }
    }

    // Capacity is per owner scope. A retained user-A queue must neither block a
    // user-B offline write nor donate one of A's recoverable terminal entries
    // to make room for B on a shared device.
    final ownerSize =
        q.where((op) => _sameOwnerScope(op, queuedOperation)).length;
    if (ownerSize >= maxQueueSize) {
      evictOldestTerminal(
        q,
        owner: queuedOperation,
        maxRetries: maxRetries,
      );
      final remainingOwnerSize =
          q.where((op) => _sameOwnerScope(op, queuedOperation)).length;
      if (remainingOwnerSize >= maxQueueSize) {
        throw StateError(
          'Sync queue is full for this account '
          '($maxQueueSize unresolved operations); '
          'cannot accept new offline write without dropping pending data. '
          'Reconnect to sync before saving more.',
        );
      }
    }

    q.add(queuedOperation);
  }

  static bool _sameOwnerTarget(SyncOperation a, SyncOperation b) =>
      a.table == b.table &&
      a.entityId == b.entityId &&
      a.type == b.type &&
      _sameOwnerScope(a, b);

  static bool _sameOwnerScope(SyncOperation a, SyncOperation b) =>
      a.tenantId == b.tenantId && a.userId == b.userId;

  /// Removes the oldest terminal op to make room (R4-24: conflicted ops are
  /// server-wins-resolved + never otherwise drained, so they are evictable too).
  static void evictOldestTerminal(
    List<SyncOperation> q, {
    required SyncOperation owner,
    required int maxRetries,
  }) {
    var oldestIndex = -1;
    int? oldestTs;
    for (var i = 0; i < q.length; i++) {
      final op = q[i];
      if (!_sameOwnerScope(op, owner)) continue;
      final terminal = op.status == SyncStatus.conflicted ||
          (op.status == SyncStatus.failed && op.retries >= maxRetries);
      if (!terminal) continue;
      if (oldestTs == null || op.timestamp < oldestTs) {
        oldestTs = op.timestamp;
        oldestIndex = i;
      }
    }
    if (oldestIndex >= 0) q.removeAt(oldestIndex);
  }
}
