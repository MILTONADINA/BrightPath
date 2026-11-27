/// Registered error code a client shows when its cached timetable is past its
/// custody boundary (backend `ErrorCode.TIMETABLE_CACHE_EXPIRED`).
const timetableCacheExpiredCode = 'TIMETABLE.CACHE_EXPIRED';

/// Codes of an AUTHENTICATED answer that tells the device its timetable scope is
/// gone (assignment revoked, capability withdrawn, or nothing authorised remains).
const _revocationCodes = <String>{
  'TIMETABLE.CAPABILITY_DENIED',
  'TIMETABLE.NO_PUBLISHED_VERSION',
};

enum TimetableCacheState {
  /// Inside the boundary: the schedule may be shown with its observation time.
  withinBoundary,

  /// Past the custody boundary: no schedule is shown ("expired - reconnect").
  expired,

  /// Authorization for the scope was observed to be lost: locked and purged.
  locked,
}

/// What the device may do with a cached timetable right now.
class TimetableCustodyDecision {
  const TimetableCustodyDecision({
    required this.state,
    required this.observedAt,
    this.expiresAt,
  });

  final TimetableCacheState state;

  /// When the cached copy was observed from the server (always shown).
  final DateTime observedAt;

  /// When the custody boundary ends; null when no boundary was ever supplied.
  final DateTime? expiresAt;

  bool get mayShowSchedule => state == TimetableCacheState.withinBoundary;

  /// The cache must be purged, not merely hidden, once it is locked or expired.
  bool get mustPurge => state != TimetableCacheState.withinBoundary;

  String? get errorCode =>
      state == TimetableCacheState.expired ? timetableCacheExpiredCode : null;
}

/// Decide the custody state of a cached timetable.
///
/// [boundary] comes from the policy snapshot the server published with the
/// version (`freshness.custody_minutes`); a cache stored without one makes no
/// expiry claim. [revocationObserved] must be true ONLY after an authenticated
/// response said so (see [isAuthenticatedRevocationObservation]): an offline
/// device cannot learn a remote revocation and never claims to.
TimetableCustodyDecision decideTimetableCustody({
  required DateTime now,
  required DateTime observedAt,
  Duration? boundary,
  bool revocationObserved = false,
}) {
  final expiresAt = boundary == null ? null : observedAt.toUtc().add(boundary);
  final TimetableCacheState state;
  if (revocationObserved) {
    state = TimetableCacheState.locked;
  } else if (expiresAt != null && now.toUtc().isAfter(expiresAt)) {
    state = TimetableCacheState.expired;
  } else {
    state = TimetableCacheState.withinBoundary;
  }
  return TimetableCustodyDecision(
    state: state,
    observedAt: observedAt,
    expiresAt: expiresAt,
  );
}

/// True only for an authenticated, server-sent denial of this timetable scope.
/// A connectivity failure, a timeout or any unauthenticated answer is not an
/// observation of revocation.
bool isAuthenticatedRevocationObservation({
  required bool authenticated,
  int? statusCode,
  String? code,
}) {
  if (!authenticated || statusCode == null) return false;
  if (statusCode != 403 && statusCode != 404) return false;
  return code != null && _revocationCodes.contains(code);
}

/// How to refresh after a pull: a cursor gap means the cached scope cannot be
/// reconciled incrementally, so the whole scope is replaced (never merged).
enum TimetableResyncMode { none, scopedFullResync }

TimetableResyncMode planTimetableResync({
  required bool serverRequiresResync,
  int? cachedPointerVersion,
  int? serverPointerVersion,
}) {
  if (serverRequiresResync) return TimetableResyncMode.scopedFullResync;
  final known = cachedPointerVersion != null && serverPointerVersion != null;
  if (known && serverPointerVersion - cachedPointerVersion > 1) {
    return TimetableResyncMode.scopedFullResync;
  }
  return TimetableResyncMode.none;
}
