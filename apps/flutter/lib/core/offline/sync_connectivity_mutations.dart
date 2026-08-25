import 'sync_operation.dart';

/// Durable connectivity-only transition for the offline queue.
class SyncConnectivityMutations {
  const SyncConnectivityMutations._();

  static void defer(
    List<SyncOperation> queue,
    String id,
    int retryNotBeforeAt,
    int observedAt,
    String note,
  ) {
    final index = queue.indexWhere((operation) => operation.id == id);
    if (index == -1) return;
    final operation = queue[index];
    if (operation.status == SyncStatus.syncing) {
      operation.status = operation.indeterminateReconciliation
          ? SyncStatus.indeterminate
          : SyncStatus.pending;
    }
    operation
      ..leaseAcquiredAt = null
      ..lastAttemptAt = observedAt
      ..connectivityRetryNotBeforeAt = retryNotBeforeAt
      ..retryNotBeforeAt = null
      ..rateLimitBucket = null
      ..rateLimitObservedAt = null
      ..lastError = note;
  }
}
