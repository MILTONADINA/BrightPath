import 'package:drift/drift.dart';

import '../app_database.dart';
import '../tables.dart';

part 'clinic_visits_dao.g.dart';

/// Tenant-and-account scoped access to durable clinic visit history.
@DriftAccessor(tables: [CachedClinicVisits])
class ClinicVisitsDao extends DatabaseAccessor<AppDatabase>
    with _$ClinicVisitsDaoMixin {
  ClinicVisitsDao(super.db);

  Future<List<CachedClinicVisit>> getAllForOwner(
    String tenantId,
    String userId,
  ) =>
      (select(cachedClinicVisits)
            ..where(
              (row) =>
                  row.tenantId.equals(tenantId) & row.userId.equals(userId),
            ))
          .get();

  Future<void> upsertAll(List<CachedClinicVisitsCompanion> visits) async {
    if (visits.isEmpty) return;
    await batch((batch) {
      batch.insertAllOnConflictUpdate(cachedClinicVisits, visits);
    });
  }
}
