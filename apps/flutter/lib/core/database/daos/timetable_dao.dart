import 'dart:convert';

import 'package:drift/drift.dart';

import '../app_database.dart';
import '../tables.dart';

// ---------------------------------------------------------------------------
// Generated code reference
// Run:  flutter pub run build_runner build --delete-conflicting-outputs
// ---------------------------------------------------------------------------

part 'timetable_dao.g.dart';

/// Data access object for [CachedTimetableSlots].
///
/// All database interactions for timetable slots go through this DAO — screens
/// and repositories must never touch the table directly.
@DriftAccessor(tables: [CachedTimetableSlots])
class TimetableDao extends DatabaseAccessor<AppDatabase>
    with _$TimetableDaoMixin {
  TimetableDao(super.db);

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------

  /// Returns every cached timetable slot that belongs to [tenantId],
  /// ordered by [id] for stable list rendering.
  Future<List<CachedTimetableSlot>> getAllForTenant(String tenantId) =>
      (select(cachedTimetableSlots)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .get();

  /// Returns the newest successful sync timestamp for [tenantId].
  ///
  /// The timetable screen uses this aggregate to disclose the age of an
  /// offline schedule; dropping the timestamp made stale cached slots look
  /// indistinguishable from a live response.
  Future<DateTime?> getLatestSyncedAt(String tenantId) async {
    final latest = cachedTimetableSlots.syncedAt.max();
    final query = selectOnly(cachedTimetableSlots)
      ..addColumns([latest])
      ..where(cachedTimetableSlots.tenantId.equals(tenantId));
    return (await query.getSingle()).read(latest);
  }

  /// Watches cached timetable slots for [tenantId] as a reactive stream.
  /// Use this in Riverpod StreamProviders so the UI updates automatically
  /// when records are inserted or updated during a background sync.
  Stream<List<CachedTimetableSlot>> watchAllForTenant(String tenantId) =>
      (select(cachedTimetableSlots)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .watch();

  /// Returns all records that have been mutated locally and need to be
  /// uploaded to the server on the next sync cycle.
  Future<List<CachedTimetableSlot>> getLocallyModified() =>
      (select(cachedTimetableSlots)
            ..where((t) => t.locallyModified.equals(true)))
          .get();

  /// Returns all timetable slots for a given [dayOfWeek] within a [tenantId].
  ///
  /// The [dayOfWeek] value should match the format stored in the JSON [data]
  /// blob (e.g. "Monday", "tuesday", or an integer like 1 for Monday).
  /// Since the day is stored inside the JSON blob, this method fetches all
  /// tenant records and filters in Dart. For large datasets consider adding
  /// an indexed column in a future migration.
  Future<List<CachedTimetableSlot>> getByDayOfWeek(
    String tenantId,
    String dayOfWeek,
  ) async {
    final all = await getAllForTenant(tenantId);
    final lowerDay = dayOfWeek.toLowerCase();
    return all.where((slot) {
      try {
        final decoded = jsonDecode(slot.data) as Map<String, dynamic>;
        final day = (decoded['dayOfWeek'] ??
                decoded['day_of_week'] ??
                decoded['day'] ??
                '')
            .toString()
            .toLowerCase();
        return day == lowerDay;
      } catch (_) {
        return false;
      }
    }).toList();
  }

  // ---------------------------------------------------------------------------
  // Writes
  // ---------------------------------------------------------------------------

  /// Inserts or replaces a batch of timetable slot records received from the
  /// API.
  ///
  /// Each [record] is a [CachedTimetableSlotsCompanion] built from the API
  /// response JSON. Existing rows are fully replaced (upsert semantics) so
  /// callers do not need to diff before saving.
  Future<void> upsertFromApi(
    List<CachedTimetableSlotsCompanion> records,
  ) =>
      batch((b) {
        b.insertAllOnConflictUpdate(cachedTimetableSlots, records);
      });

  /// Marks a single record as locally modified (dirty) and clears [syncedAt]
  /// to signal that the server copy is stale.
  Future<void> markLocallyModified(String id) =>
      (update(cachedTimetableSlots)..where((t) => t.id.equals(id))).write(
        const CachedTimetableSlotsCompanion(
          locallyModified: Value(true),
          syncedAt: Value(null),
        ),
      );

  /// Clears the dirty flag and records the sync timestamp for the given [ids]
  /// after they have been successfully uploaded to the server.
  Future<void> markAsSynced(List<String> ids) => batch((b) {
        for (final id in ids) {
          b.update(
            cachedTimetableSlots,
            CachedTimetableSlotsCompanion(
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
      (delete(cachedTimetableSlots)..where((t) => t.id.equals(id))).go();

  /// R64: fully REPLACE the cached timetable for [tenantId] with the fresh feed
  /// in one transaction — deletes the tenant's rows, then inserts [records].
  /// An upsert-only cache never evicted slots the server deleted/rescheduled, so
  /// they lingered as ghost/cancelled slots on the offline schedule forever.
  Future<void> replaceForTenant(
    String tenantId,
    List<CachedTimetableSlotsCompanion> records,
  ) =>
      transaction(() async {
        await (delete(cachedTimetableSlots)
              ..where((t) => t.tenantId.equals(tenantId)))
            .go();
        if (records.isNotEmpty) {
          await batch((b) {
            b.insertAllOnConflictUpdate(cachedTimetableSlots, records);
          });
        }
      });

  /// Replaces one user/role feed without deleting sibling feeds that happen
  /// to share the same tenant cache.
  Future<void> replaceForFeedScope(
    String tenantId,
    String feedScope,
    List<CachedTimetableSlotsCompanion> records,
  ) =>
      transaction(() async {
        await (delete(cachedTimetableSlots)
              ..where((t) =>
                  t.tenantId.equals(tenantId) & t.id.like('$feedScope::%'),))
            .go();
        if (records.isNotEmpty) {
          await batch((b) {
            b.insertAllOnConflictUpdate(cachedTimetableSlots, records);
          });
        }
      });
}
