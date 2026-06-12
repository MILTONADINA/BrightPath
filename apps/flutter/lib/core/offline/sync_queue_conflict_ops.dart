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
/// Built entirely on the existing public API (`all`, `markCompleted`,
/// `enqueue`) so it needs no private access and adds no lines to the
/// at-capacity `sync_queue.dart`.
extension SyncQueueConflictOps on SyncQueueManager {
  /// Conflicted ops awaiting a resolution decision (UI surface).
  List<SyncOperation> get conflicted =>
      all.where((op) => op.status == SyncStatus.conflicted).toList();

  /// Discard conflicted ops (accept the server value, drop the local change).
  /// Removes them from the queue, freeing their slots. Returns the count.
  Future<int> discardConflicted() async {
    final ids = conflicted.map((op) => op.id).toList();
    for (final id in ids) {
      await markCompleted(id); // removes by id + persists
    }
    return ids.length;
  }

  /// Re-apply conflicted ops: drop the conflicted entry and re-enqueue a fresh
  /// PENDING copy (clean retry budget) so the next drain replays the local
  /// change on top of the server value. Returns the count requeued.
  Future<int> requeueConflicted() async {
    final ops = conflicted;
    for (final op in ops) {
      await markCompleted(op.id);
      await enqueue(SyncOperation(
        id: op.id,
        type: op.type,
        table: op.table,
        entityId: op.entityId,
        data: op.data,
        tenantId: op.tenantId,
        userId: op.userId,
        conflictStrategy: op.conflictStrategy,
        timestamp: op.timestamp,
      ),);
    }
    return ops.length;
  }
}
