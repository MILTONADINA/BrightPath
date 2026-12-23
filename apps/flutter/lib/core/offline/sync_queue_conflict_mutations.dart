import 'conflict_resolution_keep_mine.dart';
import 'conflict_resolution_retry.dart';
import 'sync_operation.dart';

/// Conflict state transitions run inside SyncQueueManager's locked durable RMW.
class SyncQueueConflictMutations {
  const SyncQueueConflictMutations._();

  /// Applies a person's "keep mine" to each conflict in scope (see [keptMine]).
  /// A newer live same-owner intent replaces a stale conflict instead. Returns
  /// how many left review; a row nothing safe can be sent for stays in it.
  static int requeueConflicted(
    List<SyncOperation> q, {
    String? userId,
    String? tenantId,
    String? operationId,
  }) {
    final conflicts = q
        .where(
          (o) =>
              o.status == SyncStatus.conflicted &&
              (operationId == null || o.id == operationId) &&
              _matchesScope(o, userId, tenantId),
        )
        .toList()
      ..sort((a, b) => _compareIntent(b, a));
    final at = DateTime.now().millisecondsSinceEpoch;
    var resolved = 0;
    for (final op in conflicts) {
      var i = q.indexWhere((o) => identical(o, op));
      if (i == -1) continue;
      final newerLive = q.any(
        (other) =>
            !identical(other, op) &&
            _sameOwnerTarget(other, op) &&
            _isLive(other) &&
            _compareIntent(other, op) > 0,
      );
      if (op.superseded || newerLive) {
        q.removeAt(i);
        resolved++;
        continue;
      }
      // Only a named person's choice is recorded against a server version.
      final kept = keptMine(op, resolvedBy: userId ?? '', at: at);
      if (kept == null) continue;
      resolved++;

      // If a legacy blob contains an older pending/syncing sibling, keeping both
      // would replay two full records. Remove an unsent predecessor and flag an
      // in-flight one so its eventual failure cannot resurrect stale fields.
      q.removeWhere(
        (other) =>
            !identical(other, op) &&
            _sameOwnerTarget(other, op) &&
            other.status == SyncStatus.pending &&
            _compareIntent(other, op) <= 0,
      );
      for (final other in q) {
        if (!identical(other, op) &&
            _sameOwnerTarget(other, op) &&
            other.status == SyncStatus.syncing &&
            _compareIntent(other, op) <= 0) {
          other.superseded = true;
        }
      }
      i = q.indexWhere((o) => identical(o, op));
      if (i != -1) q[i] = kept;
    }
    return resolved;
  }

  /// "Try again" on one refused row of a pure-append kind (see [mayTryAgain]).
  static bool tryAgain(
    List<SyncOperation> q,
    String operationId, {
    required String userId,
    required String tenantId,
  }) {
    final i = q.indexWhere(
      (o) =>
          o.id == operationId &&
          o.status == SyncStatus.conflicted &&
          _matchesScope(o, userId, tenantId),
    );
    if (i == -1 || !mayTryAgain(q[i])) return false;
    q[i] = triedAgain(q[i]);
    return true;
  }

  /// Atomically removes only conflicts matching the captured owner scope and,
  /// when supplied, one explicit operation id.
  static int discardConflicted(
    List<SyncOperation> q, {
    String? userId,
    String? tenantId,
    String? operationId,
  }) {
    final before = q.length;
    q.removeWhere(
      (op) =>
          op.status == SyncStatus.conflicted &&
          (operationId == null || op.id == operationId) &&
          _matchesScope(op, userId, tenantId),
    );
    return before - q.length;
  }

  static bool _isLive(SyncOperation op) =>
      op.status == SyncStatus.pending || op.status == SyncStatus.syncing;

  static bool _matchesScope(
    SyncOperation op,
    String? userId,
    String? tenantId,
  ) =>
      (userId == null || op.userId == userId) &&
      (tenantId == null || op.tenantId == tenantId);

  static bool _sameOwnerTarget(SyncOperation a, SyncOperation b) =>
      a.table == b.table &&
      a.entityId == b.entityId &&
      a.type == b.type &&
      a.tenantId == b.tenantId &&
      a.userId == b.userId;

  static int _compareIntent(SyncOperation a, SyncOperation b) {
    final byTime = a.timestamp.compareTo(b.timestamp);
    return byTime != 0 ? byTime : a.id.compareTo(b.id);
  }
}
