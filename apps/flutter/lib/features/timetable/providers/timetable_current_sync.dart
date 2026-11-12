import 'package:dio/dio.dart';

import '../../../core/api/api_client.dart';
import '../../../core/database/daos/timetable_dao.dart';
import '../data/timetable_cache.dart';
import '../timetable_cache_custody.dart';
import '../timetable_withdrawn_view.dart';
import 'timetable_current_denial.dart';
import 'timetable_current_loader.dart';

/// Pull the current timetable for one feed scope and keep the offline copy in
/// custody (FR-013, FR-014, FR-016).
///
/// - The cached pointer version is the pull cursor. A cursor gap (server
///   `resync.required`, or a pointer jump of more than one) purges the scope
///   and performs ONE scoped full resync; nothing is merged partially.
/// - The cache stores the projection with its custody minutes, pointer version
///   and the view's version/freshness/withdrawal/DST blocks.
/// - A version different from the cached one is a supersession: the new
///   version is shown with "This timetable was replaced".
/// - [isCurrent] is re-checked before every cache write so a sign-out or
///   account switch mid-request never writes one account's schedule into
///   another's scope.
Future<TimetableFeed> syncCurrentTimetable({
  required ApiClient api,
  required TimetableDao dao,
  required String tenantId,
  required String feedScope,
  required String scope,
  required DateTime now,
  required bool Function() isCurrent,
}) async {
  final cached = await readCachedTimetable(dao, tenantId, feedScope: feedScope);
  try {
    var view = await loadCurrentTimetable(
      api,
      scope: scope,
      sincePointerVersion: cached.pointerVersion,
      cacheObservedAt: cached.observedAt,
    );
    final plan = planTimetableResync(
      serverRequiresResync: view.resyncRequired,
      cachedPointerVersion: cached.pointerVersion,
      serverPointerVersion: view.pointerVersion,
    );
    if (plan == TimetableResyncMode.scopedFullResync) {
      if (!isCurrent()) return const TimetableFeed.live([]);
      await purgeTimetableFeedScope(dao, tenantId, feedScope);
      view = await loadCurrentTimetable(api, scope: scope);
    }
    if (!isCurrent()) return const TimetableFeed.live([]);
    return await _storeCurrentView(
      dao: dao,
      tenantId: tenantId,
      feedScope: feedScope,
      cached: cached,
      view: view,
      now: now,
    );
  } on DioException catch (error) {
    if (!isCurrent()) return const TimetableFeed.live([]);
    final decided = await timetableFeedAfterFailure(
      dao: dao,
      tenantId: tenantId,
      feedScope: feedScope,
      cached: cached,
      error: error,
      now: now,
    );
    if (decided == null) rethrow;
    return decided;
  }
}

Future<TimetableFeed> _storeCurrentView({
  required TimetableDao dao,
  required String tenantId,
  required String feedScope,
  required TimetableFeed cached,
  required TimetableCurrentView view,
  required DateTime now,
}) async {
  final freshness = view.freshness;
  final previous = cached.freshness;
  var replacedVersionNo = cached.replacedVersionNo;
  var replacedOn = cached.replacedOn;
  if (previous != null && previous.versionId != freshness.versionId) {
    replacedVersionNo = previous.versionNo;
    replacedOn = freshness.publishedAt ?? now.toUtc();
  }
  final withdrawal = freshness.withdrawalEffectiveAt;
  final withdrawnView = withdrawal == null
      ? null
      : cachedViewAfterWithdrawal(
          now: now,
          effectiveAt: withdrawal,
          notice: freshness.withdrawalNotice,
        );
  if (withdrawnView != null && !withdrawnView.mayShowSchedule) {
    // The effective time passed between the server's answer and now (clock
    // skew): the copy is no longer current, so nothing is kept or shown.
    await purgeTimetableFeedScope(dao, tenantId, feedScope);
    return TimetableFeed.blocked(
      TimetableFeedStatus.withdrawn,
      freshness: freshness,
      withdrawnView: withdrawnView,
    );
  }
  await cacheTimetableRows(
    dao,
    tenantId,
    view.rows,
    feedScope: feedScope,
    custodyMinutes: freshness.custodyMinutes,
    pointerVersion: view.pointerVersion,
    freshness: freshness,
    replacedVersionNo: replacedVersionNo,
    replacedOn: replacedOn,
  );
  return TimetableFeed(
    rows: view.rows,
    custodyBoundary: freshness.custodyBoundary,
    pointerVersion: view.pointerVersion,
    freshness: freshness,
    withdrawnView: withdrawnView,
    replacedVersionNo: replacedVersionNo,
    replacedOn: replacedOn,
  );
}
