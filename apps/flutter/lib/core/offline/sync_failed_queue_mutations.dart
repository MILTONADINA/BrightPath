import 'sync_attention_state.dart';
import 'sync_operation.dart';

class SyncFailedQueueMutations {
  const SyncFailedQueueMutations._();

  static int requeue(
    List<SyncOperation> queue, {
    String? userId,
    String? tenantId,
  }) {
    var count = 0;
    for (var index = queue.length - 1; index >= 0; index--) {
      final operation = queue[index];
      if (operation.status != SyncStatus.failed ||
          !_matchesScope(operation, userId, tenantId)) {
        continue;
      }
      // A second fresh-key reconciliation also became indeterminate. A generic
      // retry would reuse that now-poisoned key; retain it for export/discard.
      if (operation.indeterminateReconciliation) continue;
      // Feature 25 FR-009: an outcome that is still indeterminate waits for
      // an authenticated status read; a generic retry cannot resolve it.
      if (operation.lastError == attentionMarkerIndeterminate) continue;
      if (operation.superseded) {
        queue.removeAt(index);
        continue;
      }
      operation
        ..status = SyncStatus.pending
        ..retries = 0
        ..lastAttemptAt = null
        ..connectivityRetryNotBeforeAt = null
        ..retryNotBeforeAt = null
        ..rateLimitBucket = null
        ..rateLimitObservedAt = null
        ..leaseAcquiredAt = null
        ..lastError = null;
      count++;
    }
    return count;
  }

  /// [ids] limits the removal to those rows: a row that failed after the
  /// caller's warning was built, or in another isolate, is not in them.
  static int discard(
    List<SyncOperation> queue, {
    String? userId,
    String? tenantId,
    Set<String>? ids,
  }) {
    final before = queue.length;
    queue.removeWhere(
      (operation) =>
          operation.status == SyncStatus.failed &&
          (ids == null || ids.contains(operation.id)) &&
          _matchesScope(operation, userId, tenantId),
    );
    return before - queue.length;
  }

  static bool _matchesScope(
    SyncOperation operation,
    String? userId,
    String? tenantId,
  ) =>
      (userId == null || operation.userId == userId) &&
      (tenantId == null || operation.tenantId == tenantId);
}
