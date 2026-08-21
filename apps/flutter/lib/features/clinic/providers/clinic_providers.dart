import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/cache_refresh_contract.dart';
import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/offline_read_fallback.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../data/clinic_api.dart';
import '../data/clinic_visit_history_cache.dart';
import '../data/clinic_visit_paged_loader.dart';
import '../data/queued_clinic_visits.dart';
import '../models/clinic_visit.dart';

/// Read-side clinic API, wired from the shared [apiClientProvider].
final clinicApiProvider = Provider<ClinicApi>(
  (ref) => ClinicApi(ref.read(apiClientProvider)),
);

final clinicVisitHistoryCacheProvider = Provider<ClinicVisitHistoryCache>(
  (ref) => ClinicVisitHistoryCache(ref.watch(clinicVisitsDaoProvider)),
);

typedef _ClinicOwner = ({String tenantId, String userId});

String _clinicCacheScope(_ClinicOwner? owner) =>
    'clinic:${owner?.tenantId}:${owner?.userId}';

_ClinicOwner? _owner(Ref ref) {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  if (tenantId == null || userId == null) return null;
  return (tenantId: tenantId, userId: userId);
}

Future<List<ClinicVisit>> _cachedVisits(
  ClinicVisitHistoryCache cache,
  _ClinicOwner? owner,
) =>
    owner == null
        ? Future.value(const <ClinicVisit>[])
        : cache.read(
            tenantId: owner.tenantId,
            userId: owner.userId,
          );

Future<void> _cacheVisits(
  ClinicVisitHistoryCache cache,
  _ClinicOwner? owner,
  List<ClinicVisit> visits, {
  required bool requestSucceeded,
  required bool responseIsPartialOrCapped,
  required CacheKeyRange<ClinicVisit> coveredRange,
  required CacheLoadToken loadToken,
}) async {
  if (owner == null) return;
  try {
    await cache.applyServerRefresh(
      tenantId: owner.tenantId,
      userId: owner.userId,
      visits: visits,
      requestSucceeded: requestSucceeded,
      responseIsPartialOrCapped: responseIsPartialOrCapped,
      coveredRange: coveredRange,
      loadToken: loadToken,
    );
  } catch (error) {
    debugPrint('[Clinic] Failed to cache visit history: $error');
  }
}

List<ClinicVisit> _queuedVisits(Ref ref) {
  final auth = ref.read(authProvider);
  final operations = ownedQueuedCreates(
    ref.read(syncQueueProvider),
    table: 'clinic_visits',
    tenantId: auth.tenantId,
    userId: auth.user?.id,
  );
  return queuedClinicVisits(operations);
}

/// Today's clinic visits for the tenant. Server rows are merged with durable,
/// owner-scoped queued visits; an API error retains those real local records.
final todayClinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  final owner = _owner(ref);
  final today = ref.watch(tenantClockProvider).todayIso;
  final api = ref.read(clinicApiProvider);
  final cache = ref.read(clinicVisitHistoryCacheProvider);
  final keepAlive = ref.keepAlive();
  final cacheScope = _clinicCacheScope(owner);
  final token = beginScopedCacheLoad(
    '$cacheScope:today:$today',
    durableScope: cacheScope,
  );
  ref.onDispose(token.invalidate);
  final queued = visitsForDay(_queuedVisits(ref), today);
  try {
    final server = await loadClinicVisitPages(
      api: api,
      startDate: today,
      endDate: today,
      applyRows: (rows, {required responseIsPartialOrCapped}) async {
        if (!ref.mounted) return;
        await _cacheVisits(
          cache,
          owner,
          mergeClinicVisits(rows, queued),
          requestSucceeded: true,
          responseIsPartialOrCapped: responseIsPartialOrCapped,
          coveredRange: (visit) => visit.visitDate == today,
          loadToken: token,
        );
      },
    );
    final merged = mergeClinicVisits(server, queued);
    return merged;
  } catch (e, stackTrace) {
    debugPrint('[Clinic] Failed to load today\'s visits: $e');
    if (!ref.mounted) return queued;
    final cached = visitsForDay(await _cachedVisits(cache, owner), today);
    final merged = mergeClinicVisits(cached, queued);
    if (ref.mounted && queued.isNotEmpty) {
      await _cacheVisits(
        cache,
        owner,
        queued,
        requestSucceeded: true,
        responseIsPartialOrCapped: true,
        coveredRange: (visit) => visit.visitDate == today,
        loadToken: token,
      );
    }
    // Cached/queued rows are real offline data. With neither, however, an
    // outage says nothing about whether today's medical log is empty.
    return offlineRowsOrThrow(merged, e, stackTrace);
  } finally {
    keepAlive.close();
  }
});

/// All recent clinic visits with the same queue-backed optimistic read model.
final clinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  final owner = _owner(ref);
  final api = ref.read(clinicApiProvider);
  final cache = ref.read(clinicVisitHistoryCacheProvider);
  final keepAlive = ref.keepAlive();
  final cacheScope = _clinicCacheScope(owner);
  final token = beginScopedCacheLoad(
    '$cacheScope:all',
    durableScope: cacheScope,
  );
  ref.onDispose(token.invalidate);
  final queued = _queuedVisits(ref);
  try {
    final server = await loadClinicVisitPages(
      api: api,
      applyRows: (rows, {required responseIsPartialOrCapped}) async {
        if (!ref.mounted) return;
        await _cacheVisits(
          cache,
          owner,
          mergeClinicVisits(rows, queued),
          requestSucceeded: true,
          responseIsPartialOrCapped: responseIsPartialOrCapped,
          coveredRange: entireCacheScope,
          loadToken: token,
        );
      },
    );
    final merged = mergeClinicVisits(server, queued);
    return merged;
  } catch (e, stackTrace) {
    debugPrint('[Clinic] Failed to load visits: $e');
    if (!ref.mounted) return queued;
    final cached = await _cachedVisits(cache, owner);
    final merged = mergeClinicVisits(cached, queued);
    if (ref.mounted && queued.isNotEmpty) {
      await _cacheVisits(
        cache,
        owner,
        queued,
        requestSucceeded: true,
        responseIsPartialOrCapped: true,
        coveredRange: entireCacheScope,
        loadToken: token,
      );
    }
    // Never publish a failed medical-history read as "no visits".
    return offlineRowsOrThrow(merged, e, stackTrace);
  } finally {
    keepAlive.close();
  }
});
