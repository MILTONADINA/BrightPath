import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../database/app_database.dart';
import '../database/daos/offline_operation_records_dao.dart';
import 'offline_operation_record.dart';
import 'offline_operation_record_rows.dart';
import 'sync_queue_persistence.dart';

/// Outcome of the one-time secure-storage migration.
class LegacyQueueMigration {
  const LegacyQueueMigration({this.migrated = 0, this.rejected = 0});

  final int migrated;

  /// Legacy entries that are not allowlisted records; they are not kept.
  final int rejected;
}

/// Moves the legacy secure-storage queue blob into allowlisted Drift records
/// once, then deletes the blob, its backup and its raw quarantine copy
/// (feature 27 FR-005). The secure-storage data is read only here.
///
/// An entry that cannot be built as an allowlisted record (unknown kind,
/// unknown field, unbound owner) is not migrated: it is counted and its raw
/// payload is purged, never re-stored. Re-running after a crash is safe
/// because inserts ignore an intent that is already stored.
Future<LegacyQueueMigration> migrateLegacySecureQueue({
  required FlutterSecureStorage storage,
  required OfflineOperationRecordsDao dao,
  required DateTime now,
}) async {
  final legacy = SyncQueuePersistence(
    storage: storage,
    // The raw corrupt blob is purged below; nothing is reported upstream.
    capture: (error, {stackTrace, extras}) async {},
  );
  final load = await legacy.load();
  var rejected = load.corruptCount;
  final rows = <OfflineOperationRecordsCompanion>[];
  for (final operation in load.operations) {
    try {
      final record = OfflineOperationRecordBuilder.fromSyncOperation(
        operation,
        updatedAt: now,
      );
      rows.add(offlineRecordCompanion(record));
    } on OfflineRecordNotAllowlisted {
      rejected++;
    }
  }
  await dao.insertMissing(rows);
  await legacy.delete();
  await storage.delete(key: SyncQueuePersistence.quarantineKey);
  return LegacyQueueMigration(migrated: rows.length, rejected: rejected);
}
