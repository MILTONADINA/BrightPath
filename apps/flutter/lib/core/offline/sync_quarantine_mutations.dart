import 'sync_operation.dart';

/// ADR-012 section 6 / F7: quarantine a queued intent that may not dispatch.
///
/// The row keeps its payload, owner, tenant and identity, so it is retained,
/// never dropped and never re-bound to another session generation (O10). Only
/// the transient replay bookkeeping is cleared.
bool quarantineOperation(List<SyncOperation> queue, String id) {
  final index = queue.indexWhere((operation) => operation.id == id);
  if (index == -1 || queue[index].status == SyncStatus.quarantined) {
    return false;
  }
  queue[index]
    ..status = SyncStatus.quarantined
    ..leaseAcquiredAt = null
    ..connectivityRetryNotBeforeAt = null
    ..retryNotBeforeAt = null
    ..rateLimitBucket = null
    ..rateLimitObservedAt = null;
  return true;
}
