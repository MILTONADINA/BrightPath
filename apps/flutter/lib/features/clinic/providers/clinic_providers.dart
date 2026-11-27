import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/cache_refresh_contract.dart';
import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/offline_read_fallback.dart';
import '../../../core/offline/offline_error.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../data/clinic_api.dart';
import '../data/clinic_visit_history_cache.dart';
import '../data/clinic_visit_handoff.dart';
import '../data/clinic_visit_paged_loader.dart';
import '../data/queued_clinic_visits.dart';
import '../models/clinic_visit.dart';
import 'clinic_provider_cache.dart';

final clinicApiProvider = Provider<ClinicApi>(
  (ref) => ClinicApi(ref.read(apiClientProvider)),
);

final clinicVisitHistoryCacheProvider = Provider<ClinicVisitHistoryCache>(
  (ref) => ClinicVisitHistoryCache(ref.watch(clinicVisitsDaoProvider)),
);

ClinicCacheOwner? _owner(Ref ref) {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  if (tenantId == null || userId == null) return null;
  return (
    tenantId: tenantId,
    userId: userId,
    organizationId: auth.organizationId,
  );
}

List<ClinicVisit> _queuedVisits(Ref ref) {
  ref.watch(syncStateProvider);
  final auth = ref.read(authProvider);
  final operations = ownedQueuedCreates(
    ref.read(syncQueueProvider),
    table: 'clinic_visits',
    tenantId: auth.tenantId,
    userId: auth.user?.id,
  );
  return queuedClinicVisits(operations);
}

final todayClinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  final owner = _owner(ref);
  final today = ref.watch(tenantClockProvider).todayIso;
  final api = ref.read(clinicApiProvider);
  final cache = ref.read(clinicVisitHistoryCacheProvider);
  final keepAlive = ref.keepAlive();
  final cacheScope = clinicCacheScope(owner);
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
        await cacheClinicVisits(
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
    if (ref.mounted) {
      await acknowledgeClinicVisitHandoffs(ref.read(syncQueueProvider), server);
    }
    return merged;
  } catch (e, stackTrace) {
    debugPrint('[Clinic] Failed to load today\'s visits: $e');
    if (!ref.mounted) return queued;
    if (!isOfflineDioError(e)) {
      Error.throwWithStackTrace(e, stackTrace);
    }
    final cached = visitsForDay(await cachedClinicVisits(cache, owner), today);
    final merged = mergeClinicVisits(cached, queued);
    if (ref.mounted && queued.isNotEmpty) {
      await cacheClinicVisits(
        cache,
        owner,
        queued,
        requestSucceeded: true,
        responseIsPartialOrCapped: true,
        coveredRange: (visit) => visit.visitDate == today,
        loadToken: token,
      );
    }
    return offlineRowsOrThrow(merged, e, stackTrace);
  } finally {
    keepAlive.close();
  }
});

final clinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  final owner = _owner(ref);
  final api = ref.read(clinicApiProvider);
  final cache = ref.read(clinicVisitHistoryCacheProvider);
  final keepAlive = ref.keepAlive();
  final cacheScope = clinicCacheScope(owner);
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
        await cacheClinicVisits(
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
    if (ref.mounted) {
      await acknowledgeClinicVisitHandoffs(ref.read(syncQueueProvider), server);
    }
    return merged;
  } catch (e, stackTrace) {
    debugPrint('[Clinic] Failed to load visits: $e');
    if (!ref.mounted) return queued;
    if (!isOfflineDioError(e)) {
      Error.throwWithStackTrace(e, stackTrace);
    }
    final cached = await cachedClinicVisits(cache, owner);
    final merged = mergeClinicVisits(cached, queued);
    if (ref.mounted && queued.isNotEmpty) {
      await cacheClinicVisits(
        cache,
        owner,
        queued,
        requestSucceeded: true,
        responseIsPartialOrCapped: true,
        coveredRange: entireCacheScope,
        loadToken: token,
      );
    }
    return offlineRowsOrThrow(merged, e, stackTrace);
  } finally {
    keepAlive.close();
  }
});
