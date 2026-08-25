/// The offline authorization lease that bounds how long — and how often — a
/// cached auth identity may keep admitting a user through role guards while the
/// backend is unreachable.
///
/// SECURITY (F0002): every input to a purely offline freshness check comes from
/// the device, and the wall clock is user-settable. Comparing `now - saved_at`
/// against seven days put BOTH sides of the decision under the same mutable
/// clock: setting the device time back to `saved_at + 1 day` before each cold
/// start made the limit unreachable, so a server-revoked teacher kept reading
/// cached rosters, grades and clinic notes forever.
///
/// The lease therefore never lets the clock ADD time:
///   * `last_seen_at` ratchets forward — a clock reading behind a value this
///     device has already observed is a detected rollback, and the lease is
///     refused (fail closed) rather than silently renewed;
///   * `consumed_ms` only ever grows, and every offline read charges at least
///     [offlineAuthIdentityReadCost] against it, so a clock that is frozen (or
///     re-set to exactly the last observed instant) still exhausts the lease;
///   * wall-clock age remains an upper bound, so a clock left running forward
///     expires the lease exactly as before.
///
/// Only a successful ONLINE fetch — which the backend authorizes, and which a
/// revoked user can no longer obtain — mints a fresh lease.
library;

/// A week keeps a 3G-dead campus usable across several school days, while
/// bounding the concrete symptoms: a revoked role must not keep passing route
/// guards, nor an old tenant keep selecting offline caches, for an entire term.
const offlineAuthIdentityMaxAge = Duration(days: 7);

/// Five minutes permits ordinary manual/NTP drift around save and reload, while
/// treating an RTC reset or a materially future cache timestamp as expired.
const offlineAuthIdentityClockSkewTolerance = Duration(minutes: 5);

/// Minimum lease charged per offline read. The device clock cannot be trusted
/// to measure elapsed time, so each unverified authorization also costs lease
/// outright: with the clock stopped the cache still dies after
/// [offlineAuthIdentityMaxAge] / this many reads. Ten minutes leaves ordinary
/// offline use untouched — a full seven-day outage at forty cold starts a day
/// spends under two days of budget, so the wall clock still expires first.
const offlineAuthIdentityReadCost = Duration(minutes: 10);

/// Mints the lease persisted after a successful ONLINE identity fetch.
Map<String, dynamic> newOfflineIdentityLease({
  required List<String> roles,
  required String? tenantId,
  String? tenantTimezone,
  String? organizationId,
  required DateTime now,
}) {
  final at = now.toUtc().toIso8601String();
  return <String, dynamic>{
    'roles': roles,
    'tenant_id': tenantId,
    'tenant_timezone': tenantTimezone,
    'organization_id': organizationId,
    'saved_at': at,
    'last_seen_at': at,
    'consumed_ms': 0,
  };
}

/// Outcome of evaluating a persisted identity blob against the lease.
class OfflineIdentityLeaseDecision {
  const OfflineIdentityLeaseDecision._({
    required this.reason,
    this.roles = const <String>[],
    this.tenantId,
    this.tenantTimezone,
    this.organizationId,
    this.renewal,
  });

  /// Refused: the caller must NOT serve the cached identity. [reason] is for
  /// logs only — every refusal is equally fail-closed.
  const OfflineIdentityLeaseDecision.denied(String reason)
      : this._(reason: reason);

  final String reason;
  final List<String> roles;
  final String? tenantId;
  final String? tenantTimezone;
  final String? organizationId;

  /// The blob the caller must persist BEFORE serving [roles]. Recording the
  /// charge is the whole control: an unrecorded read is an unbounded lease.
  final Map<String, dynamic>? renewal;

  bool get isGranted => renewal != null;
}

/// Pure: decide whether [decoded] (the JSON-decoded cache blob) may still
/// authorize this device at [now], and what must be written back if it may.
OfflineIdentityLeaseDecision evaluateOfflineIdentityLease(
  dynamic decoded,
  DateTime now,
) {
  if (decoded is! Map || decoded['roles'] is! List) {
    return const OfflineIdentityLeaseDecision.denied('malformed');
  }
  final savedAt = _parseUtc(decoded['saved_at']);
  if (savedAt == null) {
    return const OfflineIdentityLeaseDecision.denied('no-saved-at');
  }
  final tenantId = decoded['tenant_id']?.toString();
  final hasTenantTimezone = decoded.containsKey('tenant_timezone');
  final tenantTimezone = decoded['tenant_timezone']?.toString().trim();
  final organizationId = decoded['organization_id']?.toString().trim();
  if (tenantId != null && (tenantTimezone == null || tenantTimezone.isEmpty)) {
    // R121-19 — INV-TIME-001: a tenant-scoped lease without its canonical zone
    // cannot authorize calendar-day work; admitting the preceding writer's
    // missing key let its null flow into TenantClock's bootstrap UTC fallback.
    // Reject at the identity boundary so screens never inherit a throwing clock
    // provider. Tenantless and correctly zoned leases remain admitted, which is
    // the legitimate-path preservation required by INV-SEC-003.
    return const OfflineIdentityLeaseDecision.denied('no-tenant-timezone');
  }
  final at = now.toUtc();
  if (savedAt.difference(at) > offlineAuthIdentityClockSkewTolerance) {
    return const OfflineIdentityLeaseDecision.denied('future-dated');
  }
  // Legacy blobs (written before the lease shipped) have no ratchet yet; the
  // save instant is the earliest instant this device can have observed.
  final lastSeenAt = _parseUtc(decoded['last_seen_at']) ?? savedAt;
  if (lastSeenAt.difference(at) > offlineAuthIdentityClockSkewTolerance) {
    // The clock now reads behind an instant already observed here. Time cannot
    // run backwards, so this is a reset clock — never let it buy lease back.
    return const OfflineIdentityLeaseDecision.denied('clock-rollback');
  }
  final consumed = _longer(
    _recordedConsumption(decoded['consumed_ms']) + offlineAuthIdentityReadCost,
    at.difference(savedAt),
  );
  if (consumed > offlineAuthIdentityMaxAge) {
    return const OfflineIdentityLeaseDecision.denied('exhausted');
  }
  return OfflineIdentityLeaseDecision._(
    reason: 'granted',
    roles: (decoded['roles'] as List).map((role) => role.toString()).toList(),
    tenantId: tenantId,
    tenantTimezone: tenantTimezone,
    organizationId: organizationId == null || organizationId.isEmpty
        ? null
        : organizationId,
    renewal: <String, dynamic>{
      'roles': decoded['roles'],
      'tenant_id': decoded['tenant_id'],
      // Preserve the legacy shape until an online fetch can authoritatively
      // upgrade it. Writing a null key would make the second offline start look
      // like corrupt new-schema data and recreate the upgrade lockout.
      if (hasTenantTimezone) 'tenant_timezone': decoded['tenant_timezone'],
      if (decoded.containsKey('organization_id'))
        'organization_id': decoded['organization_id'],
      'saved_at': savedAt.toIso8601String(),
      'last_seen_at':
          (at.isAfter(lastSeenAt) ? at : lastSeenAt).toIso8601String(),
      'consumed_ms': consumed.inMilliseconds,
    },
  );
}

DateTime? _parseUtc(dynamic value) {
  if (value is! String) return null;
  return DateTime.tryParse(value)?.toUtc();
}

/// A missing, malformed or negative counter reads as zero consumption: the
/// wall-clock bound and this read's own charge still apply.
Duration _recordedConsumption(dynamic value) {
  final milliseconds =
      value is num ? value.toInt() : int.tryParse('${value ?? ''}') ?? 0;
  return Duration(milliseconds: milliseconds < 0 ? 0 : milliseconds);
}

Duration _longer(Duration a, Duration b) => a > b ? a : b;
