import 'package:dio/dio.dart';

import '../../../core/database/daos/timetable_dao.dart';
import '../../../core/offline/offline_error.dart';
import '../data/timetable_cache.dart';
import '../data/timetable_cache_enforcement.dart';
import '../timetable_cache_custody.dart';
import '../timetable_withdrawn_view.dart';

/// Registered code for "nothing published" (backend
/// `ErrorCode.TIMETABLE_NO_PUBLISHED_VERSION`, HTTP 404). The server answers
/// revoked, foreign and withdrawn requests with the same code.
const timetableNoPublishedVersionCode = 'TIMETABLE.NO_PUBLISHED_VERSION';

/// The registered error code of a failed response. The backend error envelope
/// is `{success: false, data: null, error: {code, message}}`; a flat `code` is
/// tolerated for older fixtures.
String? timetableErrorCode(Object? body) {
  if (body is! Map) return null;
  final error = body['error'];
  if (error is Map && error['code'] is String) return error['code'] as String;
  final code = body['code'];
  return code is String ? code : null;
}

/// Decide what to show when `GET /timetables/current` failed. Returns null when
/// the failure must surface as the generic error state (retry).
///
/// - No answer from the server (offline): serve the cached copy only inside
///   its custody boundary and only while its withdrawal has not taken effect.
///   An offline device cannot have observed a remote revocation and never
///   claims to (FR-014).
/// - An authenticated revocation observation purges the scope first, then:
///   `TIMETABLE.NO_PUBLISHED_VERSION` is "no current timetable" when this
///   device held a withdrawal notice that has taken effect, else "No timetable
///   published yet"; `TIMETABLE.CAPABILITY_DENIED` locks a scope the device
///   had cached and is a generic "unavailable" otherwise.
/// - Any other 403/404 is a generic "unavailable": no schedule, no purge,
///   nothing about another school revealed.
Future<TimetableFeed?> timetableFeedAfterFailure({
  required TimetableDao dao,
  required String tenantId,
  required String feedScope,
  required TimetableFeed cached,
  required DioException error,
  required DateTime now,
}) async {
  if (isOfflineDioError(error)) {
    return cached.cachedAt == null
        ? null
        : _offlineCopy(dao, tenantId, feedScope, cached, now);
  }
  final status = error.response?.statusCode;
  final code = timetableErrorCode(error.response?.data);
  if (isAuthenticatedRevocationObservation(
    authenticated: true,
    statusCode: status,
    code: code,
  )) {
    await purgeTimetableFeedScope(dao, tenantId, feedScope);
    if (code == timetableNoPublishedVersionCode) {
      final withdrawn = _effectiveWithdrawal(cached, now);
      return withdrawn == null
          ? const TimetableFeed.blocked(TimetableFeedStatus.noPublishedVersion)
          : TimetableFeed.blocked(
              TimetableFeedStatus.withdrawn,
              withdrawnView: withdrawn,
            );
    }
    return cached.cachedAt == null
        ? const TimetableFeed.blocked(TimetableFeedStatus.unavailable)
        : TimetableFeed.blocked(
            TimetableFeedStatus.locked,
            cachedAt: cached.observedAt,
          );
  }
  if (status == 403 || status == 404) {
    return const TimetableFeed.blocked(TimetableFeedStatus.unavailable);
  }
  return null;
}

Future<TimetableFeed> _offlineCopy(
  TimetableDao dao,
  String tenantId,
  String feedScope,
  TimetableFeed cached,
  DateTime now,
) async {
  final enforced = await enforceTimetableCustody(
    dao: dao,
    tenantId: tenantId,
    feedScope: feedScope,
    feed: cached,
    now: now,
  );
  if (!enforced.mayShowSchedule) {
    return TimetableFeed.blocked(
      enforced.status,
      cachedAt: cached.observedAt,
      freshness: cached.freshness,
    );
  }
  final withdrawal = cached.freshness?.withdrawalEffectiveAt;
  if (withdrawal == null) return cached;
  final view = cachedViewAfterWithdrawal(
    now: now,
    effectiveAt: withdrawal,
    notice: cached.freshness?.withdrawalNotice,
  );
  if (view.mayShowSchedule) return cached.copyWith(withdrawnView: view);
  // Policy (deny by default until a stale-copy policy is accepted): once the
  // effective time passes offline the copy is unavailable, and it is purged.
  await purgeTimetableFeedScope(dao, tenantId, feedScope);
  return TimetableFeed.blocked(
    TimetableFeedStatus.withdrawn,
    cachedAt: cached.observedAt,
    freshness: cached.freshness,
    withdrawnView: view,
  );
}

/// The withdrawal this device was told about, if its effective time passed.
TimetableWithdrawnView? _effectiveWithdrawal(
  TimetableFeed cached,
  DateTime now,
) {
  final effectiveAt = cached.freshness?.withdrawalEffectiveAt;
  if (effectiveAt == null || effectiveAt.isAfter(now.toUtc())) return null;
  return cachedViewAfterWithdrawal(
    now: now,
    effectiveAt: effectiveAt,
    notice: cached.freshness?.withdrawalNotice,
  );
}
