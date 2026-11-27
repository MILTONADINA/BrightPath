import 'package:flutter/foundation.dart';

import '../../../core/offline/cache_refresh_contract.dart';
import '../data/clinic_visit_history_cache.dart';
import '../models/clinic_visit.dart';

typedef ClinicCacheOwner = ({
  String tenantId,
  String userId,
  String? organizationId,
});

String clinicCacheScope(ClinicCacheOwner? owner) =>
    'clinic:${owner?.tenantId}:${owner?.userId}:'
    '${owner?.organizationId ?? 'no-organization'}';

String clinicCacheUser(ClinicCacheOwner owner) =>
    '${owner.userId}@${owner.organizationId ?? 'no-organization'}';

Future<List<ClinicVisit>> cachedClinicVisits(
  ClinicVisitHistoryCache cache,
  ClinicCacheOwner? owner,
) =>
    owner == null
        ? Future.value(const <ClinicVisit>[])
        : cache.read(
            tenantId: owner.tenantId,
            userId: clinicCacheUser(owner),
          );

Future<void> cacheClinicVisits(
  ClinicVisitHistoryCache cache,
  ClinicCacheOwner? owner,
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
      userId: clinicCacheUser(owner),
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
