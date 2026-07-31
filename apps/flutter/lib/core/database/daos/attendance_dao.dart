import 'package:drift/drift.dart';

import '../app_database.dart';
import '../tables.dart';

// ---------------------------------------------------------------------------
// Generated code reference
// Run:  flutter pub run build_runner build --delete-conflicting-outputs
// ---------------------------------------------------------------------------

part 'attendance_dao.g.dart';

/// Data access object for [CachedAttendanceRecords].
///
/// All database interactions for attendance go through this DAO — screens and
/// repositories must never touch the table directly.
@DriftAccessor(tables: [CachedAttendanceRecords])
class AttendanceDao extends DatabaseAccessor<AppDatabase>
    with _$AttendanceDaoMixin {
  AttendanceDao(super.db);

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------

  /// Returns every cached attendance record that belongs to [tenantId],
  /// ordered by [id] for stable list rendering.
  Future<List<CachedAttendanceRecord>> getAllForTenant(
    String tenantId,
  ) =>
      (select(cachedAttendanceRecords)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .get();

  /// Reads one cache entry without crossing tenant boundaries on a shared
  /// device. Daily attendance snapshots use a deterministic local cache key.
  Future<CachedAttendanceRecord?> getByIdForTenant(
    String id,
    String tenantId,
  ) =>
      (select(cachedAttendanceRecords)
            ..where((t) => t.id.equals(id) & t.tenantId.equals(tenantId)))
          .getSingleOrNull();

  /// Watches cached attendance records for [tenantId] as a reactive stream.
  /// Use this in Riverpod StreamProviders so the UI updates automatically
  /// when records are inserted or updated during a background sync.
  Stream<List<CachedAttendanceRecord>> watchAllForTenant(String tenantId) =>
      (select(cachedAttendanceRecords)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .watch();

  /// Returns all records that have been mutated locally and need to be
  /// uploaded to the server on the next sync cycle.
  Future<List<CachedAttendanceRecord>> getLocallyModified() =>
      (select(cachedAttendanceRecords)
            ..where((t) => t.locallyModified.equals(true)))
          .get();

  // ---------------------------------------------------------------------------
  // Writes
  // ---------------------------------------------------------------------------

  /// Inserts or replaces a batch of attendance records received from the API.
  ///
  /// Each [record] is a [CachedAttendanceRecordsCompanion] built from the API
  /// response JSON. Existing rows are fully replaced (upsert semantics) so
  /// callers do not need to diff before saving.
  Future<void> upsertFromApi(
    List<CachedAttendanceRecordsCompanion> records,
  ) =>
      batch((b) {
        b.insertAllOnConflictUpdate(cachedAttendanceRecords, records);
      });

  /// Marks a single record as locally modified (dirty) and clears [syncedAt]
  /// to signal that the server copy is stale.
  Future<void> markLocallyModified(String id) =>
      (update(cachedAttendanceRecords)..where((t) => t.id.equals(id))).write(
        const CachedAttendanceRecordsCompanion(
          locallyModified: Value(true),
          syncedAt: Value(null),
        ),
      );

  /// Clears the dirty flag and records the sync timestamp for the given [ids]
  /// after they have been successfully uploaded to the server.
  Future<void> markAsSynced(List<String> ids) => batch((b) {
        for (final id in ids) {
          b.update(
            cachedAttendanceRecords,
            CachedAttendanceRecordsCompanion(
              syncedAt: Value(DateTime.now().toUtc()),
              locallyModified: const Value(false),
            ),
            where: (t) => t.id.equals(id),
          );
        }
      });

  /// Removes a single record by [id]. Called when the server confirms a
  /// delete operation was applied.
  Future<int> deleteById(String id) =>
      (delete(cachedAttendanceRecords)..where((t) => t.id.equals(id))).go();

  Future<int> deleteByIdForTenant(String id, String tenantId) =>
      (delete(cachedAttendanceRecords)
            ..where((t) => t.id.equals(id) & t.tenantId.equals(tenantId)))
          .go();
}
