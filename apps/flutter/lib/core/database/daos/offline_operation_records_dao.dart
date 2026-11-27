import 'package:drift/drift.dart';

import '../app_database.dart';
import '../offline_operation_records_table.dart';

part 'offline_operation_records_dao.g.dart';

/// Per-operation counts shown in the native Offline section (US-27.4).
class OfflineOperationCounts {
  const OfflineOperationCounts({this.queued = 0, this.attention = 0});

  /// Records waiting to replay (queued, syncing or indeterminate).
  final int queued;

  /// Records that need the user (conflict or attention).
  final int attention;
}

/// Access to allowlisted offline operation records (feature 27 FR-005).
///
/// The queue keeps at most `SyncQueueManager.maxQueueSize` records per device,
/// so the whole-table reads below are bounded by that cap.
@DriftAccessor(tables: [OfflineOperationRecords])
class OfflineOperationRecordsDao extends DatabaseAccessor<AppDatabase>
    with _$OfflineOperationRecordsDaoMixin {
  OfflineOperationRecordsDao(super.db);

  /// Every stored record in durable enqueue order.
  Future<List<OfflineOperationRecordRow>> allRecords() =>
      (select(offlineOperationRecords)
            ..orderBy([
              (row) => OrderingTerm.asc(row.enqueueSequence),
              (row) => OrderingTerm.asc(row.createdAt),
              (row) => OrderingTerm.asc(row.intentId),
            ]))
          .get();

  /// Atomically replaces the whole store with [rows] (one queue generation).
  Future<void> replaceAll(List<OfflineOperationRecordsCompanion> rows) =>
      transaction(() async {
        await delete(offlineOperationRecords).go();
        if (rows.isEmpty) return;
        await batch((batch) {
          batch.insertAll(offlineOperationRecords, rows);
        });
      });

  /// Inserts [rows] whose intent is not stored yet (idempotent migration).
  Future<void> insertMissing(
    List<OfflineOperationRecordsCompanion> rows,
  ) async {
    if (rows.isEmpty) return;
    await batch((batch) {
      batch.insertAll(
        offlineOperationRecords,
        rows,
        mode: InsertMode.insertOrIgnore,
      );
    });
  }

  Future<int> deleteAll() => delete(offlineOperationRecords).go();

  /// Purges one owner's records (sign-out, revocation, profile withdrawal).
  Future<int> purgeOwner({
    required String ownerPrincipal,
    required String tenantId,
  }) =>
      (delete(offlineOperationRecords)
            ..where(
              (row) =>
                  row.ownerPrincipal.equals(ownerPrincipal) &
                  row.tenantId.equals(tenantId),
            ))
          .go();

  /// Live counts per catalogue operation for one owner, tenant and school.
  Stream<Map<String, OfflineOperationCounts>> watchCounts({
    required String ownerPrincipal,
    required String tenantId,
    required String organizationId,
  }) {
    final query = select(offlineOperationRecords)
      ..where(
        (row) =>
            row.ownerPrincipal.equals(ownerPrincipal) &
            row.tenantId.equals(tenantId) &
            row.organizationId.equals(organizationId),
      );
    return query.watch().map(countByOperation);
  }

  /// Folds rows into per-operation counts.
  static Map<String, OfflineOperationCounts> countByOperation(
    List<OfflineOperationRecordRow> rows,
  ) {
    final queued = <String, int>{};
    final attention = <String, int>{};
    for (final row in rows) {
      final bucket = switch (row.state) {
        'queued' || 'syncing' || 'indeterminate' => queued,
        _ => attention,
      };
      if (row.state == 'syncing' && row.acknowledged) continue;
      bucket[row.catalogueOperationId] =
          (bucket[row.catalogueOperationId] ?? 0) + 1;
    }
    return {
      for (final id in {...queued.keys, ...attention.keys})
        id: OfflineOperationCounts(
          queued: queued[id] ?? 0,
          attention: attention[id] ?? 0,
        ),
    };
  }
}
