// ADR-012 F7 on the production Drift queue (found by the D2 device run,
// docs/evidence/native/adr-012-device-tier-20261127.md).
//
// The F7 tests prove the stale-generation quarantine on the secure-storage
// queue. On the Drift queue the record state `quarantined` was written as the
// enum name 'quarantined', which the table's CHECK constraint rejects (the
// column vocabulary is 'quarantine'), so the drain threw SqliteException(275)
// instead of retaining the intent. A row stored as 'quarantine' did not
// restore either (the restore looked the column up as an enum name), so it was
// dropped as "outside the allowlist" on the next load.
//
// Real: Drift (in memory), SyncQueueDriftStore, SyncQueueManager,
// runQueueFlush. Fake: the secure-storage channel and the NestJS boundary.

import 'dart:convert';

import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/offline_operation_record_rows.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

String _entry(String refresh, String generation) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
      sessionGenerationField: generation,
    });

SyncQueueManager _queue(AppDatabase db, FakeSecureStorage storage) =>
    SyncQueueManager(
      persistence: SyncQueueDriftStore(
        database: db,
        legacyStorage: storage,
        mayReplay: (id) => id == NativeCatalogueOperation.messageSend,
      ),
      lock: SyncQueueLock(database: db),
      currentGeneration: () => persistedSessionGeneration(storage),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F7 (Drift queue): an intent captured before a re-login is '
      'quarantined, persisted and retained under its owner, never sent',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final storage = FakeSecureStorage()
      ..seed(nativeSessionPersistKey(), _entry('refresh-A', 'gen-A'));
    final queue = _queue(db, storage);
    await queue.init();
    await queue.enqueue(
      SyncOperation(
        id: 'msg-1',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'conversation-1',
        tenantId: 'tenant-1',
        userId: 'teacher-a',
        organizationId: 'school-1',
        data: const {
          'conversationId': 'conversation-1',
          'content': 'fever',
          'clientMessageId': 'msg-1',
          'contentType': 'text',
        },
      ),
    );
    expect(queue.pending.single.captureGeneration, 'gen-A');

    // Same principal signs in again: a new generation.
    storage.seed(nativeSessionPersistKey(), _entry('refresh-B', 'gen-B'));
    final api = RecordingApiClient();
    final sent = await runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => 'teacher-a',
      currentTenantId: () => 'tenant-1',
      currentGeneration: () => persistedSessionGeneration(storage),
    );

    expect(sent, 0);
    expect(api.calls, isEmpty);
    expect(queue.quarantined.single.userId, 'teacher-a');
    final rows = await db.offlineOperationRecordsDao.allRecords();
    expect(rows.single.state, 'quarantine');

    // A restart reloads the quarantined intent; it is not dropped.
    final reloaded = _queue(db, storage);
    await reloaded.init();
    expect(reloaded.quarantined.single.captureGeneration, 'gen-A');
    expect(reloaded.all, hasLength(1));
  });

  test('the row codec maps every record state onto the CHECKed column', () {
    for (final state in OfflineRecordState.values) {
      final column = offlineRecordStateColumn(state);
      expect(offlineRecordStateOfColumn(column), state);
    }
    expect(
      offlineRecordStateColumn(OfflineRecordState.quarantined),
      'quarantine',
    );
    expect(offlineRecordStateOfColumn('quarantined'), isNull);
  });
}
