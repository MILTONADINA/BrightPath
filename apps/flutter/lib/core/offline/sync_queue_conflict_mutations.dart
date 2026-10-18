import 'sync_operation.dart';

/// Conflict state transitions run inside SyncQueueManager's locked durable RMW.
class SyncQueueConflictMutations {
  const SyncQueueConflictMutations._();

  /// Atomically turns every conflict into a clean client-wins replay. A newer
  /// live same-owner intent wins over a stale conflict instead of being replaced.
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
        continue;
      }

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
      if (i != -1) q[i] = _cleanConflict(op);
    }
    return conflicts.length;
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

  static SyncOperation _cleanConflict(SyncOperation op) => SyncOperation(
        id: op.id,
        type: op.type,
        table: op.table,
        entityId: op.entityId,
        data: _withoutConflictBase(op.data, isGrade: op.table == 'grades'),
        tenantId: op.tenantId,
        userId: op.userId,
        // Removing the stale base is not enough for attendance: its create
        // replay preflight must distinguish this explicit choice from a blind
        // first-time create before it permits the client-wins write.
        conflictStrategy: ConflictStrategy.clientWins,
        timestamp: op.timestamp,
      );

  /// Returns a copy of [data] with the optimistic-concurrency sentinels removed
  /// so a re-applied ("keep mine") write is unconditional last-write-wins. The
  /// original map is never mutated — every other (user-supplied) field is kept.
  static Map<String, dynamic> _withoutConflictBase(
    Map<String, dynamic> data, {
    required bool isGrade,
  }) {
    final cleaned = Map<String, dynamic>.of(data)
      ..remove('_base_updated_at')
      ..remove('_version');
    if (isGrade) cleaned['_client_intent'] = 'overwrite';
    return cleaned;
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
