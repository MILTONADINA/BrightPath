import 'sync_operation.dart';

/// Pure state transitions run inside SyncQueueManager's locked durable RMW.
class SyncQueueStateMutations {
  const SyncQueueStateMutations._();

  /// Five minutes exceeds the longest configured replay request (a 120-second
  /// storage PUT plus the surrounding 30-second calls) with a safety margin.
  /// A second engine must not recover a legitimate slow upload and send it twice.
  static const claimLease = Duration(minutes: 5);

  /// Recover only pre-lease legacy claims or claims whose owner has exceeded the
  /// safe lease. Recovering every `syncing` op on each WorkManager startup races
  /// the foreground request and replays the same mutation twice.
  static bool recoverStaleClaims(List<SyncOperation> q, int now) {
    final staleBefore = now - claimLease.inMilliseconds;
    final implausiblyFuture = now + claimLease.inMilliseconds;
    var recovered = false;
    for (final op in q) {
      if (op.status != SyncStatus.syncing) continue;
      final lease = op.leaseAcquiredAt;
      // A clock rollback/corrupt far-future lease would otherwise look live
      // forever and orphan the queued write. One lease-width of skew is tolerated.
      if (lease != null && lease > staleBefore && lease <= implausiblyFuture) {
        continue;
      }
      op.status = SyncStatus.pending;
      op.leaseAcquiredAt = null;
      recovered = true;
    }
    return recovered;
  }

  static bool claim(List<SyncOperation> q, String id, int now) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1 || q[i].status != SyncStatus.pending) return false;
    final retryAt = q[i].retryNotBeforeAt;
    if (retryAt != null && now < retryAt) return false;
    q[i]
      ..status = SyncStatus.syncing
      ..leaseAcquiredAt = now
      ..retryNotBeforeAt = null;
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
      ..retryNotBeforeAt = null
      ..leaseAcquiredAt = null
      ..status =
          op.retries >= maxRetries ? SyncStatus.failed : SyncStatus.pending;
  }

  static void patchData(
    List<SyncOperation> q,
    String id,
    Map<String, dynamic> patch,
  ) {
    final i = q.indexWhere((o) => o.id == id);
    if (i != -1) q[i].data.addAll(patch);
  }

  static void markConflicted(List<SyncOperation> q, String id, String reason) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1) return; // Operation already removed
    final op = q[i];
    // A 409 can arrive after a newer edit was enqueued during the request.
    // Parking that superseded payload lets "Keep mine" overwrite the newer edit.
    if (op.superseded) {
      q.removeAt(i);
      return;
    }
    op
      ..status = SyncStatus.conflicted
      ..retryNotBeforeAt = null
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
    if (op.status == SyncStatus.syncing) op.status = SyncStatus.pending;
    op
      ..leaseAcquiredAt = null
      ..lastAttemptAt = now
      ..retryNotBeforeAt = null
      ..lastError = note ?? op.lastError;
  }

  /// Pause this owner scope after a server 429 without charging any operation's
  /// permanent retry budget. Pending siblings share the same authenticated
  /// quota, so carrying the server deadline across them prevents a reconnect
  /// drain from hammering the endpoint one operation at a time.
  static void deferRateLimit(
    List<SyncOperation> q,
    String id,
    int? retryNotBeforeAt,
  ) {
    final i = q.indexWhere((o) => o.id == id);
    if (i == -1) return;
    final owner = q[i];
    for (final op in q) {
      final sameOwner = op.userId == owner.userId &&
          op.tenantId == owner.tenantId &&
          (op.id == id || op.status == SyncStatus.pending);
      if (!sameOwner || retryNotBeforeAt == null) continue;
      final current = op.retryNotBeforeAt;
      if (current == null || retryNotBeforeAt > current) {
        op.retryNotBeforeAt = retryNotBeforeAt;
      }
    }
    if (owner.status == SyncStatus.syncing) owner.status = SyncStatus.pending;
    owner
      ..leaseAcquiredAt = null
      ..lastError = 'rate limited by server';
  }

  static int requeueFailed(
    List<SyncOperation> q, {
    String? userId,
    String? tenantId,
  }) {
    var count = 0;
    for (var i = q.length - 1; i >= 0; i--) {
      final op = q[i];
      if (op.status != SyncStatus.failed ||
          !_matchesScope(op, userId, tenantId)) {
        continue;
      }
      if (op.superseded) {
        q.removeAt(i);
        continue;
      }
      op
        ..status = SyncStatus.pending
        ..retries = 0
        ..lastAttemptAt = null
        ..retryNotBeforeAt = null
        ..leaseAcquiredAt = null
        ..lastError = null;
      count++;
    }
    return count;
  }

  static bool _matchesScope(
    SyncOperation op,
    String? userId,
    String? tenantId,
  ) =>
      (userId == null || op.userId == userId) &&
      (tenantId == null || op.tenantId == tenantId);
}
