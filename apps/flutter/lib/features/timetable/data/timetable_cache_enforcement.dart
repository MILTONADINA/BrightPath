import '../../../core/database/daos/timetable_dao.dart';
import '../timetable_cache_custody.dart';
import 'timetable_cache.dart';

/// Apply the custody boundary to a cached [feed] (FR-014).
///
/// Inside the boundary the feed is returned unchanged with its observation time.
/// After the boundary, or after an authenticated observation of revocation, the
/// scope is purged and an empty feed marked [TimetableFeed.custodyExpired] is
/// returned: the schedule is never shown. [revocationObserved] must come from
/// [isAuthenticatedRevocationObservation]; an offline read passes false.
Future<TimetableFeed> enforceTimetableCustody({
  required TimetableDao dao,
  required String tenantId,
  required String feedScope,
  required TimetableFeed feed,
  required DateTime now,
  bool revocationObserved = false,
}) async {
  final observedAt = feed.cachedAt;
  if (observedAt == null && !revocationObserved) return feed;
  final decision = decideTimetableCustody(
    now: now,
    observedAt: observedAt ?? now,
    boundary: feed.custodyBoundary,
    revocationObserved: revocationObserved,
  );
  if (decision.mayShowSchedule) return feed;
  await purgeTimetableFeedScope(dao, tenantId, feedScope);
  return TimetableFeed(
    rows: const <Map<String, dynamic>>[],
    cachedAt: observedAt,
    custodyExpired: true,
  );
}
