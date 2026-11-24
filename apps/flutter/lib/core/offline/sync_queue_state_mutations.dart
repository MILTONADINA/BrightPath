import 'sync_operation.dart';

/// Pure state transitions run inside SyncQueueManager's locked durable RMW.
class SyncQueueStateMutations {
  const SyncQueueStateMutations._();

  /// Longer than the longest configured replay request, with safety margin.
  static const claimLease = Duration(minutes: 5);

  static bool recoverStaleClaims(List<SyncOperation> q, int now) {
    final staleBefore = now - claimLease.inMilliseconds;
    final implausiblyFuture = now + claimLease.inMilliseconds;
    var recovered = false;
    for (final op in q) {
      if (op.status != SyncStatus.syncing) continue;
      final lease = op.leaseAcquiredAt;
      // One lease-width of clock skew is tolerated.
      if (lease != null && lease > staleBefore && lease <= implausiblyFuture) {
        continue;
      }
      op.status = op.indeterminateReconciliation
          ? SyncStatus.indeterminate
          : SyncStatus.pending;
      op.leaseAcquiredAt = null;
      recovered = true;
    }
    return recovered;
  }

  static bool claim(List<SyncOperation> q, String id, int now) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1 ||
        (q[i].status != SyncStatus.pending &&
            q[i].status != SyncStatus.indeterminate)) {
      return false;
    }
    final retryAt = q[i].retryNotBeforeAt;
    if (retryAt != null && now < retryAt) return false;
    q[i]
      ..status = SyncStatus.syncing
      ..leaseAcquiredAt = now
      ..connectivityRetryNotBeforeAt = null
      ..retryNotBeforeAt = null
      ..rateLimitBucket = null
      ..rateLimitObservedAt = null;
    return true;
  }

  static void markSyncing(List<SyncOperation> q, String id) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1) return; // Operation already removed
    // Legacy/test transition intentionally has no lease; production uses claim.
    q[i]
      ..status = SyncStatus.syncing
      ..leaseAcquiredAt = null;
  }

  static void markCompleted(List<SyncOperation> q, String id) =>
      q.removeWhere((o) => o.id == id);

  static void markCommitted(List<SyncOperation> q, String id) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1) return;
    q[i]
      ..status = SyncStatus.committed
      ..leaseAcquiredAt = null
      ..lastError = null;
  }

  static void beginIndeterminateReconciliation(
    List<SyncOperation> q,
    String id,
    String replacementId,
  ) {
    final i = q.indexWhere((operation) => operation.id == id);
    if (i == -1) return;
    if (q.any((operation) => operation.id == replacementId)) {
      throw StateError('replacement sync operation id already exists');
    }
    final replacement = q[i].copyWith(
      id: replacementId,
      status: SyncStatus.indeterminate,
      retries: 0,
      superseded: false,
      indeterminateReconciliation: true,
    );
    replacement
      ..lastError = 'Reconciling an indeterminate server outcome'
      ..lastAttemptAt = null
      ..connectivityRetryNotBeforeAt = null
      ..retryNotBeforeAt = null
      ..rateLimitBucket = null
      ..rateLimitObservedAt = null
      ..leaseAcquiredAt = null;
    q[i] = replacement;
  }

  static void markFailed(
    List<SyncOperation> q,
    String id,
    String error, {
    required int maxRetries,
    required bool permanent,
    required int now,
  }) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1) return; // Operation already removed
    final op = q[i];
    // The newer op owns the final value. Retaining this stale terminal lets the
    // Retry banner resurrect it later and visibly revert the newer user edit.
    if (op.superseded) {
      q.removeAt(i);
      return;
    }
    op
      ..retries = permanent ? maxRetries : op.retries + 1
      ..lastError = error
      ..lastAttemptAt = now
      ..connectivityRetryNotBeforeAt = null
      ..retryNotBeforeAt = null
      ..rateLimitBucket = null
      ..rateLimitObservedAt = null
      ..leaseAcquiredAt = null
      ..status = op.retries >= maxRetries
          ? SyncStatus.failed
          : op.indeterminateReconciliation
              ? SyncStatus.indeterminate
              : SyncStatus.pending;
  }

  static void patchData(
    List<SyncOperation> q,
    String id,
    Map<String, dynamic> patch,
  ) {
    final i = q.indexWhere((o) => o.id == id);
    if (i != -1) q[i].data.addAll(patch);
  }

  /// Drops payload keys that may carry a URL or object key (FR-012).
  static void removeDataKeys(
    List<SyncOperation> q,
    String id,
    Iterable<String> keys,
  ) {
    final i = q.indexWhere((o) => o.id == id);
    if (i != -1) q[i].data.removeWhere((key, _) => keys.contains(key));
  }

  static void markConflicted(
    List<SyncOperation> q,
    String id,
    String reason, {
    Map<String, dynamic> dataPatch = const {},
  }) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1) return; // Operation already removed
    final op = q[i];
    // A 409 can arrive after a newer edit was enqueued during the request.
    // Parking that superseded payload lets "Keep mine" overwrite the newer edit.
    if (op.superseded) {
      q.removeAt(i);
      return;
    }
    op.data.addAll(dataPatch);
    op
      ..status = SyncStatus.conflicted
      ..connectivityRetryNotBeforeAt = null
      ..retryNotBeforeAt = null
      ..rateLimitBucket = null
      ..rateLimitObservedAt = null
      ..leaseAcquiredAt = null
      ..lastError = reason;
  }

  static void touchAttempt(
    List<SyncOperation> q,
    String id,
    int now,
    String? note,
  ) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1) return;
    final op = q[i];
    if (op.status == SyncStatus.syncing) {
      op.status = op.indeterminateReconciliation
          ? SyncStatus.indeterminate
          : SyncStatus.pending;
    }
    op
      ..leaseAcquiredAt = null
      ..lastAttemptAt = now
      ..connectivityRetryNotBeforeAt = null
      ..retryNotBeforeAt = null
      ..rateLimitBucket = null
      ..rateLimitObservedAt = null
      ..lastError = note ?? op.lastError;
  }
}
