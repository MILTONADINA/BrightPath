import 'sync_queue.dart';

/// R4-24: an explicit, UI-reachable resolution path for conflicted sync ops.
///
/// A conflicted op (set by [SyncQueueManager.markConflicted] on an HTTP 409) is
/// server-wins-resolved: the server already holds the newer value, so the op is
/// intentionally NOT replayed. Before this fix such ops lived in the queue
/// forever — excluded from `pending`/`failed`, never evicted, never cleared —
/// so dead conflicts silently consumed slots toward `maxQueueSize` (500) until
/// `enqueue` threw and blocked NEW legitimate offline writes. The capacity
/// guard now also evicts conflicted ops; these methods give the UI an explicit
/// drain so conflicts never starve the queue and the user is never stuck.
///
/// Originally built entirely on the existing public API (`all`, `markCompleted`,
/// `enqueue`) so it needed no private access and added no lines to the
/// at-capacity `sync_queue.dart`. Keep-mine now delegates to one narrow manager
/// mutation: persisting delete then enqueue separately lost the edit if the app
/// died between writes.
extension SyncQueueConflictOps on SyncQueueManager {
  /// Conflicted ops awaiting a resolution decision (UI surface).
  List<SyncOperation> get conflicted =>
      all.where((op) => op.status == SyncStatus.conflicted).toList();

  List<SyncOperation> conflictedFor(String userId, String tenantId) =>
      conflicted
          .where((op) => op.userId == userId && op.tenantId == tenantId)
          .toList();

  /// Discard conflicted ops (accept the server value, drop the local change).
  /// Removes them from the queue, freeing their slots. Returns the count.
  Future<int> discardConflicted({String? userId, String? tenantId}) =>
      discardConflictedAtomically(userId: userId, tenantId: tenantId);

  Future<bool> discardConflictById(
    String operationId, {
    required String userId,
    required String tenantId,
  }) async {
    if (operationId.isEmpty || userId.isEmpty || tenantId.isEmpty) return false;
    return await discardConflictedAtomically(
          operationId: operationId,
          userId: userId,
          tenantId: tenantId,
        ) ==
        1;
  }

  /// Re-apply conflicted ops ("Keep my changes"): drop the conflicted entry and
  /// re-enqueue a fresh PENDING copy (clean retry budget) so the next drain
  /// replays the local change on top of the server value. Returns the count.
  ///
  /// R13-05: a conflicted op still carries the ORIGINAL `_base_updated_at` it
  /// was first sent with. The backend's optimistic-concurrency check
  /// (sync-upsert.helpers.ts `assertNoConflict`) compares that base against the
  /// server's (still-newer) `updated_at` and returns another 409 — so naively
  /// re-queuing the op verbatim makes it re-conflict on every cycle and the
  /// user's edit is NEVER persisted (it bounces pending↔conflicted forever,
  /// then is silently evicted near the 500-op cap). For an explicit "keep mine"
  /// last-write-wins, we advance past the stale base by dropping the
  /// conflict-detection sentinels (`_base_updated_at` / `_version`) before
  /// re-enqueuing: with no base supplied, `assertNoConflict` short-circuits
  /// ("client write wins") and the user's field values are written
  /// unconditionally. Only the base is advanced; every user-supplied field is
  /// preserved verbatim.
  Future<int> requeueConflicted({String? userId, String? tenantId}) =>
      requeueConflictedAtomically(userId: userId, tenantId: tenantId);

  Future<bool> requeueConflictById(
    String operationId, {
    required String userId,
    required String tenantId,
  }) async {
    if (operationId.isEmpty || userId.isEmpty || tenantId.isEmpty) return false;
    return await requeueConflictedAtomically(
          operationId: operationId,
          userId: userId,
          tenantId: tenantId,
        ) ==
        1;
  }
}
