import 'sync_queue.dart';

/// R4-24: an explicit, UI-reachable resolution path for conflicted sync ops.
///
/// A conflicted op (set by [SyncQueueManager.markConflicted]) is held for
/// review: it is not replayed until a person decides. It counts toward
/// `maxQueueSize` and is never evicted to make room, so these methods give the
/// UI an explicit way out.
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

  /// "Try again": re-send a refused pure-append row as the same request. False
  /// for every other kind, which only "keep mine" can release.
  Future<bool> tryAgainById(
    String operationId, {
    required String userId,
    required String tenantId,
  }) async {
    if (operationId.isEmpty || userId.isEmpty || tenantId.isEmpty) return false;
    return tryAgainAtomically(operationId, userId, tenantId);
  }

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

  /// "Keep my changes": turn conflicted ops back into pending ones with a clean
  /// retry budget. Returns how many left review.
  ///
  /// R13-05: replaying the original base would be refused again and again, so
  /// the base moves to the server version the row was refused against, and the
  /// choice is recorded against that version. The server then refuses the write
  /// if the record has moved since. A row with no known version is never made
  /// to overwrite (see `keptMine`). Every user-supplied field is preserved.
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
