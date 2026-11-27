import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../auth/app_secure_storage.dart';
import '../auth/refresh_only_session.dart';
import '../database/app_database.dart' show AppDatabase;
import '../database/daos/offline_operation_records_dao.dart';
import 'native_offline_boundary.dart';
import 'offline_operation_record.dart';
import 'offline_operation_record_rows.dart';
import 'sync_operation.dart';
import 'sync_queue.dart' show SyncQueueManager;
import 'sync_queue_legacy_migration.dart';
import 'sync_queue_lock.dart';
import 'sync_queue_store.dart';

/// Message on a record that may not replay automatically in this release.
const offlineRecordHeldMessage =
    'Not available offline in this release. Discard it, or reconnect and '
    'enter it again.';

/// The queue store over allowlisted Drift operation records (feature 27
/// FR-005, BP-NATIVE-OFFLINE-BOUNDARY-001).
///
/// * Only records built by `OfflineOperationRecordBuilder` are written; an
///   operation outside the catalogue or a field outside its allowlist makes
///   [persist] throw [OfflineRecordNotAllowlisted] before any write, so an
///   arbitrary HTTP mutation is never stored.
/// * Each generation is replaced in one transaction (no torn writes, so the
///   secure-storage backup generation is not needed).
/// * Custody: a stored row that no longer validates is quarantined (dropped,
///   counted, never replayed). A waiting record whose operation the release
///   profile does not admit, or that is not bound to a leaf school, is held
///   in `attention` instead of replaying; the user can discard it.
/// * The legacy secure-storage blob is read once, migrated and deleted.
class SyncQueueDriftStore implements SyncQueueStore {
  SyncQueueDriftStore({
    required AppDatabase database,
    FlutterSecureStorage? legacyStorage,
    bool Function(String catalogueOperationId)? mayReplay,
    DateTime Function()? clock,
  })  : _dao = database.offlineOperationRecordsDao,
        _legacyStorage = legacyStorage ?? appSecureStorage,
        _mayReplay =
            mayReplay ?? NativeOfflineBoundary.firstSchoolPortalV1.mayQueue,
        _clock = clock ?? DateTime.now;

  /// Metadata-only quarantine note (counts and reason, never a payload).
  static const quarantineKey = 'offline_operation_records_quarantine';

  final OfflineOperationRecordsDao _dao;
  final FlutterSecureStorage _legacyStorage;
  final bool Function(String catalogueOperationId) _mayReplay;
  final DateTime Function() _clock;
  bool _legacyMigrated = false;

  @override
  Future<SyncQueueLoad> load() async {
    var rejected = 0;
    if (!_legacyMigrated) {
      final migration = await migrateLegacySecureQueue(
        storage: _legacyStorage,
        dao: _dao,
        now: _clock(),
      );
      _legacyMigrated = true;
      rejected += migration.rejected;
    }
    final operations = <SyncOperation>[];
    var dropped = 0;
    for (final row in await _dao.allRecords()) {
      final record = offlineRecordOfRow(row);
      if (record == null) {
        dropped++;
        continue;
      }
      operations.add(_withCustody(record));
    }
    rejected += dropped;
    if (rejected > 0) {
      await _noteQuarantine(
        '$rejected offline record(s) outside the allowlist were not kept',
        rejected,
      );
    }
    // A dropped row is still stored; corruptCount makes init re-persist the
    // valid generation, which removes it.
    return SyncQueueLoad(operations: operations, corruptCount: dropped);
  }

  @override
  Future<void> persist(List<SyncOperation> queue) async {
    final now = _clock();
    final rows = [
      for (final operation in queue)
        offlineRecordCompanion(
          OfflineOperationRecordBuilder.fromSyncOperation(
            operation,
            updatedAt: now,
          ),
        ),
    ];
    await _dao.replaceAll(rows);
  }

  @override
  Future<void> delete() async {
    await _dao.deleteAll();
  }

  @override
  Future<String?> readQuarantine() => _legacyStorage.read(key: quarantineKey);

  /// Removes one owner's records (explicit sign-out, revocation, withdrawal).
  Future<int> purgeOwner({
    required String ownerPrincipal,
    required String tenantId,
  }) =>
      _dao.purgeOwner(ownerPrincipal: ownerPrincipal, tenantId: tenantId);

  SyncOperation _withCustody(OfflineOperationRecord record) {
    final operation = record.toSyncOperation();
    final waiting = operation.status == SyncStatus.pending ||
        operation.status == SyncStatus.indeterminate;
    final replayable = _mayReplay(record.catalogueOperationId) &&
        record.organizationId.isNotEmpty;
    if (!waiting || replayable) return operation;
    return operation
      ..status = SyncStatus.failed
      ..lastError = offlineRecordHeldMessage;
  }

  Future<void> _noteQuarantine(String reason, int count) async {
    await _legacyStorage.write(
      key: quarantineKey,
      value: jsonEncode({
        'capturedAt': _clock().toUtc().toIso8601String(),
        'reason': reason,
        'count': count,
      }),
    );
  }
}

/// The production queue: allowlisted Drift records under the database lock.
SyncQueueManager driftSyncQueue(
  AppDatabase database, {
  FlutterSecureStorage? legacyStorage,
}) =>
    SyncQueueManager(
      persistence: SyncQueueDriftStore(
        database: database,
        legacyStorage: legacyStorage,
      ),
      lock: SyncQueueLock(database: database),
      // ADR-012 F7: enqueues record the generation in the same custody entry
      // this store migrates from, so a background isolate reads it here too.
      currentGeneration: () =>
          persistedSessionGeneration(legacyStorage ?? appSecureStorage),
    );
