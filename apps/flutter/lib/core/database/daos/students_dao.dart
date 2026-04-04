import 'dart:convert';

import 'package:drift/drift.dart';

import '../app_database.dart';
import '../tables.dart';

// ---------------------------------------------------------------------------
// Generated code reference
// Run:  flutter pub run build_runner build --delete-conflicting-outputs
// ---------------------------------------------------------------------------

part 'students_dao.g.dart';

/// Data access object for [CachedStudents].
///
/// All database interactions for students go through this DAO — screens and
/// repositories must never touch the table directly.
@DriftAccessor(tables: [CachedStudents])
class StudentsDao extends DatabaseAccessor<AppDatabase>
    with _$StudentsDaoMixin {
  StudentsDao(super.db);

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------

  /// Returns every cached student record that belongs to [tenantId],
  /// ordered by [id] for stable list rendering.
  Future<List<CachedStudent>> getAllForTenant(String tenantId) =>
      (select(cachedStudents)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .get();

  /// Watches cached student records for [tenantId] as a reactive stream.
  /// Use this in Riverpod StreamProviders so the UI updates automatically
  /// when records are inserted or updated during a background sync.
  Stream<List<CachedStudent>> watchAllForTenant(String tenantId) =>
      (select(cachedStudents)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .watch();

  /// Returns all records that have been mutated locally and need to be
  /// uploaded to the server on the next sync cycle.
  Future<List<CachedStudent>> getLocallyModified() =>
      (select(cachedStudents)
            ..where((t) => t.locallyModified.equals(true)))
          .get();

  /// Searches student records by name within a [tenantId].
  ///
  /// The [query] is matched case-insensitively against `firstName`,
  /// `lastName`, `first_name`, `last_name`, and `name` fields inside the
  /// JSON [data] blob. Since the name is stored in JSON, this method fetches
  /// all tenant records and filters in Dart. For large datasets consider
  /// adding indexed columns in a future migration.
  Future<List<CachedStudent>> searchByName(
    String tenantId,
    String query,
  ) async {
    final all = await getAllForTenant(tenantId);
    final lowerQuery = query.toLowerCase();
    return all.where((student) {
      try {
        final decoded = jsonDecode(student.data) as Map<String, dynamic>;
        final firstName =
            (decoded['firstName'] ?? decoded['first_name'] ?? '')
                .toString()
                .toLowerCase();
        final lastName =
            (decoded['lastName'] ?? decoded['last_name'] ?? '')
                .toString()
                .toLowerCase();
        final fullName =
            (decoded['name'] ?? '').toString().toLowerCase();
        return firstName.contains(lowerQuery) ||
            lastName.contains(lowerQuery) ||
            fullName.contains(lowerQuery) ||
            '$firstName $lastName'.contains(lowerQuery);
      } catch (_) {
        return false;
      }
    }).toList();
  }

  // ---------------------------------------------------------------------------
  // Writes
  // ---------------------------------------------------------------------------

  /// Inserts or replaces a batch of student records received from the API.
  ///
  /// Each [record] is a [CachedStudentsCompanion] built from the API response
  /// JSON. Existing rows are fully replaced (upsert semantics) so callers do
  /// not need to diff before saving.
  Future<void> upsertFromApi(List<CachedStudentsCompanion> records) =>
      batch((b) {
        b.insertAllOnConflictUpdate(cachedStudents, records);
      });

  /// Marks a single record as locally modified (dirty) and clears [syncedAt]
  /// to signal that the server copy is stale.
  Future<void> markLocallyModified(String id) =>
      (update(cachedStudents)..where((t) => t.id.equals(id))).write(
        const CachedStudentsCompanion(
          locallyModified: Value(true),
          syncedAt: Value(null),
        ),
      );

  /// Clears the dirty flag and records the sync timestamp for the given [ids]
  /// after they have been successfully uploaded to the server.
  Future<void> markAsSynced(List<String> ids) => batch((b) {
        for (final id in ids) {
          b.update(
            cachedStudents,
            CachedStudentsCompanion(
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
      (delete(cachedStudents)..where((t) => t.id.equals(id))).go();
}
