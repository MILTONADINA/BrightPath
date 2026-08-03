import 'sync_operation.dart';
import 'sync_rate_limit_bucket.dart';

/// Durable rate-limit transitions run inside SyncQueueManager's locked RMW.
class SyncRateLimitMutations {
  const SyncRateLimitMutations._();

  static void defer(
    List<SyncOperation> queue,
    String id,
    int? retryNotBeforeAt,
    String bucket,
  ) {
    final index = queue.indexWhere((operation) => operation.id == id);
    if (index == -1) return;
    final owner = queue[index];
    if (retryNotBeforeAt != null) {
      for (final operation in queue) {
        final current = operation.id == id;
        final matchingPending = operation.status == SyncStatus.pending &&
            _sameOwner(operation, owner) &&
            SyncRateLimitBuckets.possibleFor(operation).contains(bucket);
        if (current || matchingPending) {
          _assignLater(operation, retryNotBeforeAt, bucket);
        }
      }
    }
    if (owner.status == SyncStatus.syncing) owner.status = SyncStatus.pending;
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
    final possible = SyncRateLimitBuckets.possibleFor(operation);
    for (final existing in queue) {
      if (!_sameOwner(existing, operation)) continue;
      final existingDeadline = existing.retryNotBeforeAt;
      final existingBucket = existing.rateLimitBucket;
      if (existingDeadline == null ||
          existingBucket == null ||
          !possible.contains(existingBucket)) {
        continue;
      }
      if (deadline == null || existingDeadline > deadline) {
        deadline = existingDeadline;
        bucket = existingBucket;
      }
    }
    if (deadline == operation.retryNotBeforeAt &&
        bucket == operation.rateLimitBucket) {
      return operation;
    }
    return operation.copyWith(
      retryNotBeforeAt: deadline,
      rateLimitBucket: bucket,
    );
  }

  static void _assignLater(
    SyncOperation operation,
    int deadline,
    String bucket,
  ) {
    final current = operation.retryNotBeforeAt;
    if (current == null || deadline > current) {
      operation
        ..retryNotBeforeAt = deadline
        ..rateLimitBucket = bucket;
    } else if (deadline == current && operation.rateLimitBucket == null) {
      operation.rateLimitBucket = bucket;
    }
  }

  static bool _sameOwner(SyncOperation left, SyncOperation right) =>
      left.userId == right.userId && left.tenantId == right.tenantId;
}
