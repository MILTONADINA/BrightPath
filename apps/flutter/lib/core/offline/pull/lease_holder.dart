import 'package:dio/dio.dart';
import 'package:uuid/uuid.dart';

import 'authorization_lease.dart';
import 'dataset_descriptor.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';
import 'rate_limit_deferral.dart';
import 'sync_api_error.dart';

/// Monotonic time source; a Stopwatch in production, fake in tests.
abstract class MonotonicClock {
  Duration elapsed();
}

class StopwatchMonotonicClock implements MonotonicClock {
  StopwatchMonotonicClock() : _watch = Stopwatch()..start();
  final Stopwatch _watch;
  @override
  Duration elapsed() => _watch.elapsed;
}

enum RenewOutcome {
  renewed,
  locked,
  offline,
  failed,
  disabled,

  /// The server's 429 window for this principal is still open: nothing was
  /// sent, the lease and its pending intent are unchanged.
  deferred,
}

/// Holds the server-issued lease of each partition (FR-003). Content is shown
/// only after [admit] persists the spent custody; [observe] and [renew] are
/// the only paths that change server fields, and both lock on the next
/// authenticated observation of revocation or expiry.
class LeaseHolder {
  LeaseHolder({
    required this.store,
    required this.post,
    required this.fence,
    required this.profileEnabled,
    this.rateLimits,
    MonotonicClock? monotonic,
    DateTime Function()? wallClock,
    String Function()? newIntentId,
  })  : _monotonic = monotonic ?? StopwatchMonotonicClock(),
        _wall = wallClock ?? DateTime.now,
        _newIntentId = newIntentId ?? (() => const Uuid().v4());

  final DatasetDescriptorStore store;
  final Future<Response<dynamic>> Function(
    String path, {
    dynamic data,
    Options? options,
  }) post;
  final PartitionFence fence;
  final bool profileEnabled;
  final RateLimitDeferral? rateLimits;
  final MonotonicClock _monotonic;
  final DateTime Function() _wall;
  final String Function() _newIntentId;

  /// Monotonic reading at the last evaluation per partition, this process only.
  final Map<String, Duration> _lastTick = {};

  /// Pending renewal intent per lease, reused on retry (Idempotency-Key).
  final Map<String, String> _pendingIntent = {};

  /// Evaluates and persists the lease; returns null when admitted, else the
  /// lock reason. A fenced partition is never admitted.
  Future<String?> admit(PullPartition partition) async {
    if (!profileEnabled) return reasonJourneyNotAdmitted;
    if (!fence.isActive(partition)) return reasonPartitionFenced;
    final stored = await store.read(partition);
    if (stored == null) return reasonNotPreloaded;
    if (stored.isLocked) return stored.lockReason;
    final custody = stored.custody;
    if (custody == null) {
      await store.lock(partition, 'LEASE_UNAVAILABLE');
      return 'LEASE_UNAVAILABLE';
    }
    final now = _monotonic.elapsed();
    final last = _lastTick[partition.key];
    final decision =
        evaluateLease(custody, _wall(), last == null ? null : now - last);
    _lastTick[partition.key] = now;
    await store.writeCustody(partition, decision.custody);
    return decision.reason;
  }

  /// Records a fresh authenticated descriptor observation (preload page).
  Future<void> observe(PullPartition partition, DatasetDescriptor d) async {
    final lease = d.lease;
    var custody = lease == null
        ? null
        : LeaseCustody.observed(lease, d.observedAt, _wall());
    if (custody != null && lease!.state != LeaseState.active) {
      custody = custody.renewed(lease);
    }
    await store.write(partition, d, custody);
    _lastTick[partition.key] = _monotonic.elapsed();
    final ended = custody?.lockReason;
    if (ended != null) await store.revoke(partition, ended);
    if (d.status == DatasetStatus.stale) {
      await store.lock(
        partition,
        d.reasons.firstWhere(staleReasons.contains, orElse: () => 'STALE'),
      );
    }
  }

  /// Online-only renewal via POST /sync/leases/:leaseId/renew. Never called
  /// offline and never derives an expiry from the device clock.
  Future<RenewOutcome> renew(PullPartition partition) async {
    if (!profileEnabled || !fence.isActive(partition)) {
      return RenewOutcome.disabled;
    }
    final stored = await store.read(partition);
    final custody = stored?.custody;
    final leaseId = custody?.lease.leaseId;
    if (stored == null || custody == null || leaseId == null) {
      return RenewOutcome.disabled;
    }
    if (stored.isLocked) return RenewOutcome.locked;
    if (rateLimits?.waitSeconds(partition.principalId) != null) {
      return RenewOutcome.deferred;
    }
    final generation = fence.generation;
    final intent = _pendingIntent.putIfAbsent(leaseId, _newIntentId);
    try {
      final response = await post(
        '/sync/leases/$leaseId/renew',
        data: {'intent_id': intent, 'school_id': partition.schoolId},
        options: Options(headers: {'Idempotency-Key': intent}),
      );
      _pendingIntent.remove(leaseId);
      final next = LeaseSummary.tryParse(unwrapSuccess(response.data));
      final here = fence.isActive(partition, atGeneration: generation);
      final renewed = next == null ? null : custody.renewed(next);
      // A revocation names its copy: it is recorded even if the person has
      // since moved on. Anything else late changes nothing.
      final ended = renewed?.lockReason;
      if (ended != null) await store.revoke(partition, ended);
      if (!here) return RenewOutcome.disabled;
      if (renewed == null) return RenewOutcome.failed;
      await store.writeCustody(partition, renewed);
      return ended == null ? RenewOutcome.renewed : RenewOutcome.locked;
    } on DioException catch (e) {
      final error = SyncApiError.fromDio(e);
      if (error.isConnectivity) return RenewOutcome.offline;
      if (rateLimits?.recordFailure(partition.principalId, e) ?? false) {
        // A 429 is not lost authority: keep the pending intent so the retry
        // is the same request under the same Idempotency-Key, and never lock.
        return RenewOutcome.deferred;
      }
      _pendingIntent.remove(leaseId);
      final ended = error.revocation;
      // An expired sign-in says nothing about the lease.
      if (ended == null) return RenewOutcome.failed;
      await store.revoke(partition, ended);
      return fence.isActive(partition, atGeneration: generation)
          ? RenewOutcome.locked
          : RenewOutcome.failed;
    }
  }
}
