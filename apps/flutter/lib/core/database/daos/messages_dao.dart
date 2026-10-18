import 'dart:convert';

import 'package:drift/drift.dart';

import '../app_database.dart';
import '../tables.dart';

// ---------------------------------------------------------------------------
// Generated code reference
// Run:  flutter pub run build_runner build --delete-conflicting-outputs
// ---------------------------------------------------------------------------

part 'messages_dao.g.dart';

/// Data access object for [CachedMessages].
///
/// All database interactions for messages go through this DAO — screens and
/// repositories must never touch the table directly.
@DriftAccessor(tables: [CachedMessages])
class MessagesDao extends DatabaseAccessor<AppDatabase>
    with _$MessagesDaoMixin {
  MessagesDao(super.db);

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------

  /// Returns every cached message record that belongs to [tenantId],
  /// ordered by [id] for stable list rendering.
  Future<List<CachedMessage>> getAllForTenant(String tenantId) =>
      (select(cachedMessages)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .get();

  /// Watches cached message records for [tenantId] as a reactive stream.
  /// Use this in Riverpod StreamProviders so the UI updates automatically
  /// when records are inserted or updated during a background sync.
  Stream<List<CachedMessage>> watchAllForTenant(String tenantId) =>
      (select(cachedMessages)
            ..where((t) => t.tenantId.equals(tenantId))
            ..orderBy([(t) => OrderingTerm.asc(t.id)]))
          .watch();

  /// Returns all records that have been mutated locally and need to be
  /// uploaded to the server on the next sync cycle.
  Future<List<CachedMessage>> getLocallyModified() =>
      (select(cachedMessages)..where((t) => t.locallyModified.equals(true)))
          .get();

  /// Returns all unread messages for a [tenantId].
  ///
  /// The read status is stored inside the JSON [data] blob (as `read`,
  /// `isRead`, or `is_read`). This method fetches all tenant records and
  /// filters in Dart. For large datasets consider adding an indexed column
  /// in a future migration.
  Future<List<CachedMessage>> getUnread(String tenantId) async {
    final all = await getAllForTenant(tenantId);
    return all.where((message) {
      try {
        final decoded = jsonDecode(message.data) as Map<String, dynamic>;
        final isRead =
            decoded['isRead'] ?? decoded['is_read'] ?? decoded['read'];
        if (isRead == null) return true; // assume unread if field is absent
        if (isRead is bool) return !isRead;
        return isRead.toString().toLowerCase() != 'true';
      } catch (_) {
        return false;
      }
    }).toList();
  }

  // ---------------------------------------------------------------------------
  // Writes
  // ---------------------------------------------------------------------------

  /// Inserts or replaces a batch of message records received from the API.
  ///
  /// Each [record] is a [CachedMessagesCompanion] built from the API response
  /// JSON. Existing rows are fully replaced (upsert semantics) so callers do
  /// not need to diff before saving.
  Future<void> upsertFromApi(List<CachedMessagesCompanion> records) =>
      batch((b) {
        b.insertAllOnConflictUpdate(cachedMessages, records);
      });

  /// Atomically replaces one owner/conversation read-model scope. The encoded
  /// prefix contains tenant, user, and conversation, so pruning cannot cross
  /// account or thread boundaries.
  Future<void> replaceHistoryScope(
    String tenantId,
    String scopePrefix,
    List<CachedMessagesCompanion> records,
  ) =>
      transaction(() async {
        await (delete(cachedMessages)
              ..where(
                (row) =>
                    row.tenantId.equals(tenantId) &
                    row.id.like('$scopePrefix%'),
              ))
            .go();
        await upsertFromApi(records);
      });

  /// Marks a single record as locally modified (dirty) and clears [syncedAt]
  /// to signal that the server copy is stale.
  Future<void> markLocallyModified(String id) =>
      (update(cachedMessages)..where((t) => t.id.equals(id))).write(
        const CachedMessagesCompanion(
          locallyModified: Value(true),
          syncedAt: Value(null),
        ),
      );

  /// Clears the dirty flag and records the sync timestamp for the given [ids]
  /// after they have been successfully uploaded to the server.
  Future<void> markAsSynced(List<String> ids) => batch((b) {
        for (final id in ids) {
          b.update(
            cachedMessages,
            CachedMessagesCompanion(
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
      (delete(cachedMessages)..where((t) => t.id.equals(id))).go();
}
