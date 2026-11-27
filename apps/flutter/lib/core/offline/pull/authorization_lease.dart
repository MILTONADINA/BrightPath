import '../../auth/offline_identity_lease.dart'
    show offlineAuthIdentityClockSkewTolerance, offlineAuthIdentityReadCost;
import 'dataset_descriptor.dart';

/// Local custody of the server-issued authorization lease (FR-003).
///
/// The budget is fixed by the SERVER: `expiresAt - observedAt`, both server
/// instants. The device only ever spends it:
///   * `consumedMs` ratchets up by monotonic elapsed time, and by at least
///     [offlineAuthIdentityReadCost] per cold evaluation (restart), so a
///     restart can never buy time back;
///   * device wall time since the observation is an upper bound too;
///   * `lastSeenWall` ratchets forward; a wall clock behind it is a detected
///     rollback and locks (fail closed).
/// Only an authenticated observation (preload or online renewal) changes the
/// server fields; nothing derived from the device clock extends them.
class LeaseCustody {
  const LeaseCustody({
    required this.lease,
    required this.observedAt,
    required this.consumedMs,
    required this.lastSeenWall,
    this.lockReason,
  });

  /// Fresh custody from a server descriptor observation.
  factory LeaseCustody.observed(
    LeaseSummary lease,
    DateTime observedAt,
    DateTime wallNow,
  ) =>
      LeaseCustody(
        lease: lease,
        observedAt: observedAt.toUtc(),
        consumedMs: 0,
        lastSeenWall: wallNow.toUtc(),
      );

  final LeaseSummary lease;
  final DateTime observedAt;
  final int consumedMs;
  final DateTime lastSeenWall;
  final String? lockReason;

  bool get isLocked => lockReason != null;

  LeaseCustody locked(String reason) => LeaseCustody(
        lease: lease,
        observedAt: observedAt,
        consumedMs: consumedMs,
        lastSeenWall: lastSeenWall,
        lockReason: lockReason ?? reason,
      );

  /// Applies an online renewal. Consumption carries over: renewal changes
  /// only the server expiry, so the budget stays anchored at [observedAt].
  LeaseCustody renewed(LeaseSummary next) => LeaseCustody(
        lease: next,
        observedAt: observedAt,
        consumedMs: consumedMs,
        lastSeenWall: lastSeenWall,
        lockReason:
            next.state == LeaseState.active ? lockReason : _reason(next),
      );

  Map<String, Object?> toJson() => {
        'lease': lease.toJson(),
        'observed_at': observedAt.toIso8601String(),
        'consumed_ms': consumedMs,
        'last_seen_wall': lastSeenWall.toIso8601String(),
        'lock_reason': lockReason,
      };

  /// Malformed custody parses as null, which callers treat as locked.
  static LeaseCustody? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final lease = LeaseSummary.tryParse(raw['lease']);
    final observed = DateTime.tryParse('${raw['observed_at']}')?.toUtc();
    final seen = DateTime.tryParse('${raw['last_seen_wall']}')?.toUtc();
    final consumed = raw['consumed_ms'];
    if (lease == null || observed == null || seen == null || consumed is! int) {
      return null;
    }
    return LeaseCustody(
      lease: lease,
      observedAt: observed,
      consumedMs: consumed < 0 ? 0 : consumed,
      lastSeenWall: seen,
      lockReason: raw['lock_reason'] as String?,
    );
  }
}

class LeaseDecision {
  const LeaseDecision(this.custody, this.reason);
  final LeaseCustody custody;

  /// Null when admitted; otherwise the reason the content is locked.
  final String? reason;
  bool get admitted => reason == null;
}

String _reason(LeaseSummary lease) => switch (lease.state) {
      LeaseState.active => 'LEASE_ACTIVE',
      LeaseState.expired => 'LEASE_EXPIRED',
      LeaseState.revoked => 'LEASE_REVOKED',
      LeaseState.unavailable => 'LEASE_UNAVAILABLE',
    };

/// Pure evaluation. [monotonicSinceLast] is elapsed monotonic time since the
/// last evaluation in THIS process, or null on the first (cold) evaluation.
/// The returned custody must be persisted before any content is shown.
LeaseDecision evaluateLease(
  LeaseCustody custody,
  DateTime wallNow,
  Duration? monotonicSinceLast,
) {
  if (custody.isLocked) return LeaseDecision(custody, custody.lockReason);
  final lease = custody.lease;
  final expiresAt = lease.expiresAt;
  if (lease.state != LeaseState.active || expiresAt == null) {
    final reason =
        lease.state == LeaseState.active ? 'LEASE_UNAVAILABLE' : _reason(lease);
    return LeaseDecision(custody.locked(reason), reason);
  }
  final at = wallNow.toUtc();
  if (custody.lastSeenWall.difference(at) >
      offlineAuthIdentityClockSkewTolerance) {
    return LeaseDecision(
      custody.locked(reasonClockRollback),
      reasonClockRollback,
    );
  }
  final budget = expiresAt.difference(custody.observedAt);
  final charge = monotonicSinceLast ?? offlineAuthIdentityReadCost;
  final spent = Duration(milliseconds: custody.consumedMs) +
      (charge.isNegative ? Duration.zero : charge);
  final wallAge = at.difference(custody.observedAt);
  final consumed = spent > wallAge ? spent : wallAge;
  final next = LeaseCustody(
    lease: lease,
    observedAt: custody.observedAt,
    consumedMs: consumed.inMilliseconds,
    lastSeenWall: at.isAfter(custody.lastSeenWall) ? at : custody.lastSeenWall,
  );
  if (budget <= Duration.zero || consumed >= budget) {
    return LeaseDecision(next.locked('LEASE_EXPIRED'), 'LEASE_EXPIRED');
  }
  return LeaseDecision(next, null);
}
