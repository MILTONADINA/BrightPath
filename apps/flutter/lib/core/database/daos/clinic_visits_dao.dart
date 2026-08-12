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

  /// Atomically installs one account's authoritative clinic snapshot. Rows
  /// absent from a successful refresh were deleted or left the query scope and
  /// must not survive as offline medical history.
  Future<void> replaceForOwner(
    String tenantId,
    String userId,
    List<CachedClinicVisitsCompanion> visits,
  ) =>
      transaction(() async {
        await (delete(cachedClinicVisits)
              ..where(
                (row) =>
                    row.tenantId.equals(tenantId) & row.userId.equals(userId),
              ))
            .go();
        await upsertAll(visits);
      });
}
