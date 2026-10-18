import 'sync_operation.dart';
import 'sync_rate_limit_bucket.dart';

/// Durable rate-limit transitions run inside SyncQueueManager's locked RMW.
class SyncRateLimitMutations {
  const SyncRateLimitMutations._();

  /// Largest queued BrightPath handler window: message sending (one day).
  static const _maxClockRollbackDelay = Duration(days: 1);

  static void defer(
    List<SyncOperation> queue,
    String id,
    int? retryNotBeforeAt,
    String bucket,
    int observedAt,
  ) {
    final index = queue.indexWhere((operation) => operation.id == id);
    if (index == -1) return;
    final owner = queue[index];
    if (retryNotBeforeAt != null) {
      for (final operation in queue) {
        final current = operation.id == id;
        final matchingPending = (operation.status == SyncStatus.pending ||
                operation.status == SyncStatus.indeterminate) &&
            _sameOwner(operation, owner) &&
            SyncRateLimitBuckets.possibleFor(operation).contains(bucket);
        if (current || matchingPending) {
          _assignLater(operation, retryNotBeforeAt, bucket, observedAt);
        }
      }
    }
    if (owner.status == SyncStatus.syncing) {
      owner.status = owner.indeterminateReconciliation
          ? SyncStatus.indeterminate
          : SyncStatus.pending;
    }
    owner
      ..leaseAcquiredAt = null
      ..lastError = 'rate limited by server';
  }

  /// A newly queued write inherits only a deadline for a handler it can call.
  /// The selected bucket and deadline travel as one tuple.
  static SyncOperation inheritMatchingDeadline(
    List<SyncOperation> queue,
    SyncOperation operation,
  ) {
    var deadline = operation.retryNotBeforeAt;
    var bucket = operation.rateLimitBucket;
    var observedAt = operation.rateLimitObservedAt;
    final possible = SyncRateLimitBuckets.possibleFor(operation);
    for (final existing in queue) {
      if (!_sameOwner(existing, operation)) continue;
      final existingDeadline = existing.retryNotBeforeAt;
      final existingBucket = existing.rateLimitBucket;
      final existingObservedAt = existing.rateLimitObservedAt;
      if (existingDeadline == null ||
          existingBucket == null ||
          existingObservedAt == null ||
          !possible.contains(existingBucket)) {
        continue;
      }
      if (deadline == null || existingDeadline > deadline) {
        deadline = existingDeadline;
        bucket = existingBucket;
        observedAt = existingObservedAt;
      }
    }
    if (deadline == operation.retryNotBeforeAt &&
        bucket == operation.rateLimitBucket &&
        observedAt == operation.rateLimitObservedAt) {
      return operation;
    }
    return operation.copyWith(
      retryNotBeforeAt: deadline,
      rateLimitBucket: bucket,
      rateLimitObservedAt: observedAt,
    );
  }

  /// Re-anchor a valid Retry-After tuple when wall time moved behind the point
  /// where it was observed. Without a trusted elapsed clock after restart, the
  /// conservative fallback restarts at most the longest server quota window.
  static bool rebaseClockRollback(List<SyncOperation> queue, int now) {
    var changed = false;
    for (final operation in queue) {
      final deadline = operation.retryNotBeforeAt;
      final observedAt = operation.rateLimitObservedAt;
      if (deadline == null || observedAt == null || now >= observedAt) continue;
      final originalDelay = deadline - observedAt;
      final maxDelay = _maxClockRollbackDelay.inMilliseconds;
      final restoredDeadline = originalDelay >= 0
          ? now + (originalDelay > maxDelay ? maxDelay : originalDelay)
          // A deadline earlier than the bad observation is an HTTP-date, not a
          // numeric delta. Keep it when corrected wall time says it is future.
          : deadline.clamp(now, now + maxDelay);
      operation
        ..retryNotBeforeAt = restoredDeadline
        ..rateLimitObservedAt = now;
      changed = true;
    }
    return changed;
  }

  static void _assignLater(
    SyncOperation operation,
    int deadline,
    String bucket,
    int observedAt,
  ) {
    final current = operation.retryNotBeforeAt;
    if (current == null || deadline > current) {
      operation
        ..retryNotBeforeAt = deadline
        ..rateLimitBucket = bucket
        ..rateLimitObservedAt = observedAt;
    } else if (deadline == current &&
        (operation.rateLimitBucket == null ||
            operation.rateLimitObservedAt == null)) {
      operation
        ..rateLimitBucket = bucket
        ..rateLimitObservedAt = observedAt;
    }
  }

  static bool _sameOwner(SyncOperation left, SyncOperation right) =>
      left.userId == right.userId && left.tenantId == right.tenantId;
}
