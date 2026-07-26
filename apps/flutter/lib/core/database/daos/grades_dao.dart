import 'dart:convert';

import 'package:drift/drift.dart';

import '../app_database.dart';
import '../tables.dart';

// ---------------------------------------------------------------------------
// Generated code reference
// Run:  flutter pub run build_runner build --delete-conflicting-outputs
// ---------------------------------------------------------------------------

part 'grades_dao.g.dart';

/// Data access object for [CachedGrades].
///
/// All database interactions for grades go through this DAO — screens and
/// repositories must never touch the table directly.
@DriftAccessor(tables: [CachedGrades])
class GradesDao extends DatabaseAccessor<AppDatabase> with _$GradesDaoMixin {
  GradesDao(super.db);

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------

  /// Returns every cached grade record that belongs to [tenantId],
  /// ordered by [id] for stable list rendering.
  Future<List<CachedGrade>> getAllForTenant(String tenantId) =>
      (select(cachedGrades)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .get();

  /// Returns only the signed-in user's role-specific feed. A tenant-only read
  /// could expose a sibling student's grades after an account switch.
  Future<List<CachedGrade>> getForScope(
    String tenantId,
    String feedScope,
  ) =>
      (select(cachedGrades)
            ..where(
              (row) =>
                  row.tenantId.equals(tenantId) &
                  row.feedScope.equals(feedScope),
            )
            ..orderBy([(row) => OrderingTerm.asc(row.id)]))
          .get();

  /// Watches cached grade records for [tenantId] as a reactive stream.
  /// Use this in Riverpod StreamProviders so the UI updates automatically
  /// when records are inserted or updated during a background sync.
  Stream<List<CachedGrade>> watchAllForTenant(String tenantId) =>
      (select(cachedGrades)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .watch();

  /// Returns all records that have been mutated locally and need to be
  /// uploaded to the server on the next sync cycle.
  Future<List<CachedGrade>> getLocallyModified() =>
      (select(cachedGrades)..where((t) => t.locallyModified.equals(true)))
          .get();

  /// Returns all grade records for a given [studentId] within a [tenantId].
  ///
  /// Since the student ID is stored inside the JSON [data] blob, this method
  /// fetches all tenant records and filters in Dart. For large datasets
  /// consider adding an indexed column in a future migration.
  Future<List<CachedGrade>> getByStudentId(
    String tenantId,
    String studentId,
  ) async {
    final all = await getAllForTenant(tenantId);
    return all.where((grade) {
      try {
        final decoded = jsonDecode(grade.data) as Map<String, dynamic>;
        return decoded['studentId'] == studentId ||
            decoded['student_id'] == studentId;
      } catch (_) {
        return false;
      }
    }).toList();
  }

  // ---------------------------------------------------------------------------
  // Writes
  // ---------------------------------------------------------------------------

  /// Inserts or replaces a batch of grade records received from the API.
  ///
  /// Each [record] is a [CachedGradesCompanion] built from the API response
  /// JSON. Existing rows are fully replaced (upsert semantics) so callers do
  /// not need to diff before saving.
  Future<void> upsertFromApi(List<CachedGradesCompanion> records) => batch((b) {
        b.insertAllOnConflictUpdate(cachedGrades, records);
      });

  /// Marks a single record as locally modified (dirty) and clears [syncedAt]
  /// to signal that the server copy is stale.
  Future<void> markLocallyModified(String id) =>
      (update(cachedGrades)..where((t) => t.id.equals(id))).write(
        const CachedGradesCompanion(
          locallyModified: Value(true),
          syncedAt: Value(null),
        ),
      );

  /// Clears the dirty flag and records the sync timestamp for the given [ids]
  /// after they have been successfully uploaded to the server.
  Future<void> markAsSynced(List<String> ids) => batch((b) {
        for (final id in ids) {
          b.update(
            cachedGrades,
            CachedGradesCompanion(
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
      (delete(cachedGrades)..where((t) => t.id.equals(id))).go();

  /// Replace one user's role-specific feed atomically. Without both eviction
  /// and scope, corrected grades linger and direct account switches can display
  /// another person's results.
  Future<void> replaceForScope(
    String tenantId,
    String feedScope,
    List<CachedGradesCompanion> records,
  ) =>
      transaction(() async {
        await (delete(cachedGrades)
              ..where(
                (row) =>
                    row.tenantId.equals(tenantId) &
                    row.feedScope.equals(feedScope),
              ))
            .go();
        if (records.isNotEmpty) {
          await batch((batch) {
            batch.insertAllOnConflictUpdate(cachedGrades, records);
          });
        }
      });
}
