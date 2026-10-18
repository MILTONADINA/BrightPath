import 'package:drift/drift.dart';

import '../app_database.dart';
import '../tables.dart';

part 'classes_dao.g.dart';

/// Tenant-scoped access to the shared attendance/grade-entry class cache.
@DriftAccessor(tables: [CachedClasses])
class ClassesDao extends DatabaseAccessor<AppDatabase> with _$ClassesDaoMixin {
  ClassesDao(super.db);

  Future<List<CachedClassesData>> getAllForTenant(String tenantId) =>
      (select(cachedClasses)
            ..where((row) => row.tenantId.equals(tenantId))
            ..orderBy([(row) => OrderingTerm.asc(row.id)]))
          .get();

  /// Replace instead of merely upserting: a removed class must not linger in
  /// the offline picker and send a teacher into a roster that no longer exists.
  Future<void> replaceForTenant(
    String tenantId,
    List<CachedClassesCompanion> rows,
  ) =>
      transaction(() async {
        await (delete(cachedClasses)
              ..where((row) => row.tenantId.equals(tenantId)))
            .go();
        if (rows.isNotEmpty) {
          await batch((batch) {
            batch.insertAllOnConflictUpdate(cachedClasses, rows);
          });
        }
      });

  /// Replace one owner/organization feed without deleting sibling feeds in the
  /// same tenant. [idPrefix] is base64url and therefore contains no SQL LIKE
  /// wildcard characters.
  Future<void> replaceForTenantScope(
    String tenantId,
    String idPrefix,
    List<CachedClassesCompanion> rows, {
    bool Function()? writeIsCurrent,
  }) =>
      transaction(() async {
        if (!(writeIsCurrent?.call() ?? true)) return;
        await (delete(cachedClasses)
              ..where(
                (row) =>
                    row.tenantId.equals(tenantId) & row.id.like('$idPrefix%'),
              ))
            .go();
        // A provider may be disposed while the delete is awaiting SQLite. The
        // scoped old feed may disappear, but the stale response must not be
        // installed for a replacement account or school.
        if (!(writeIsCurrent?.call() ?? true) || rows.isEmpty) return;
        await batch((batch) {
          batch.insertAllOnConflictUpdate(cachedClasses, rows);
        });
      });
}
