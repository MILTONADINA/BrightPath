// [BP-OFFLINE-CONFLICT-001] FR-020: rows stored in the old form load with
// their data intact and follow the held-for-review rule. No row is rewritten
// by loading it.

import 'dart:convert';

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'conflict_resolution_fake_server.dart';
import 'sync_service_test_helpers.dart'
    show InMemorySyncQueueLock, kTestEnabledLegacyReplays;

/// What keep mine wrote before this rule: no base, an overwrite intent.
Map<String, dynamic> _oldKeptGrade() =>
    {...gradeFields('grade-1', 71), '_client_intent': 'overwrite'};

OfflineOperationRecordsCompanion _row(
  String intentId, {
  String? stored,
  String state = 'queued',
  Map<String, dynamic>? fields,
}) =>
    OfflineOperationRecordsCompanion.insert(
      intentId: intentId,
      ownerPrincipal: 'teacher-1',
      tenantId: 'tenant-1',
      organizationId: 'school-1',
      catalogueOperationId: NativeCatalogueOperation.gradeRecord,
      entityId: 'grade-1',
      state: state,
      payloadFields: jsonEncode(fields ?? gradeFields('grade-1', 71)),
      conflictStrategy: stored == null ? const Value.absent() : Value(stored),
      createdAt: DateTime.utc(2026, 7, 31),
      updatedAt: DateTime.utc(2026, 7, 31),
    );

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  Future<SyncQueueManager> load(
    List<OfflineOperationRecordsCompanion> rows,
  ) async {
    await db.offlineOperationRecordsDao.replaceAll(rows);
    final queue = SyncQueueManager(
      persistence: SyncQueueDriftStore(
        database: db,
        legacyStorage: FakeSecureStorage(),
        mayReplay: (_) => true,
      ),
      lock: InMemorySyncQueueLock(),
      currentGeneration: () async => null,
    );
    await queue.init();
    return queue;
  }

  Future<List<String>> storedValues() async => [
        for (final row in await db.offlineOperationRecordsDao.allRecords())
          row.conflictStrategy,
      ];

  SyncService service(FakeSyncServer server, SyncQueueManager queue) =>
      SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: server,
        queue: queue,
      );

  test('AC2: a row inserted without a mode is held for review', () async {
    await db.offlineOperationRecordsDao.replaceAll([_row('op-1')]);

    expect(await storedValues(), ['held']);
  });

  for (final old in ['lastWriteWins', 'serverWins', 'manual']) {
    test('AC4: a $old row loads intact, waits, and is not rewritten', () async {
      final queue = await load([_row('op-1', stored: old)]);

      final row = queue.all.single;
      expect(row.status, SyncStatus.pending);
      expect(row.data, gradeFields('grade-1', 71));
      expect(row.toJson()['conflictStrategy'], 'held');
      expect(await storedValues(), [old]);
    });
  }

  for (final state in ['queued', 'syncing', 'attention']) {
    test('AC4: a $state clientWins row returns to review, data intact',
        () async {
      final queue = await load([
        _row(
          'op-1',
          stored: 'clientWins',
          state: state,
          fields: _oldKeptGrade(),
        ),
      ]);

      final row = queue.all.single;
      expect(row.status, SyncStatus.conflicted);
      expect(row.data, _oldKeptGrade());
      expect(row.lastError, contains('could not be confirmed'));
      expect(await storedValues(), ['clientWins']);
    });
  }

  for (final old in ['lastWriteWins', 'serverWins', 'clientWins', 'manual']) {
    test(
        'AC4: a $old row held before this change has no known server version '
        'and stays in review', () async {
      final server = FakeSyncServer()
        ..write('grade-1', gradeFields('grade-1', 55));
      final queue = await load([
        _row('op-1', stored: old, state: 'conflict', fields: _oldKeptGrade()),
      ]);

      expect(
        await queue.requeueConflictById(
          'op-1',
          userId: 'teacher-1',
          tenantId: 'tenant-1',
        ),
        isFalse,
      );
      await service(server, queue).processQueue(force: true);

      expect(server.sent, isEmpty);
      expect(queue.all.single.status, SyncStatus.conflicted);
      expect(queue.all.single.data, _oldKeptGrade());
      // The attempt is an ordinary queue write, which stores the same meaning
      // in the current form: held, no server version.
      expect(await storedValues(), ['held']);
    });
  }

  test('AC4: an indeterminate old keep mine is held before it is sent',
      () async {
    final server = FakeSyncServer()
      ..write('grade-1', gradeFields('grade-1', 55));
    final queue = await load([
      _row(
        'op-1',
        stored: 'clientWins',
        state: 'indeterminate',
        fields: _oldKeptGrade(),
      ),
    ]);

    await service(server, queue).processQueue(force: true);

    expect(server.sent, isEmpty);
    expect(queue.all.single.status, SyncStatus.conflicted);
    expect(queue.all.single.data, _oldKeptGrade());
  });

  test('AC2: an overwrite intent with no recorded choice is never sent',
      () async {
    final server = FakeSyncServer()
      ..write('grade-1', gradeFields('grade-1', 55));
    final queue = await load(
      [_row('op-1', stored: 'manual', fields: _oldKeptGrade())],
    );

    await service(server, queue).processQueue(force: true);

    expect(server.sent, isEmpty);
    expect(queue.all.single.status, SyncStatus.conflicted);
  });

  test('a record may carry the server conflict id, and no unknown field',
      () async {
    SyncOperation op(Map<String, dynamic> extra) => SyncOperation(
          id: 'op-1',
          type: SyncOperationType.create,
          table: 'grades',
          entityId: 'grade-1',
          data: {...gradeFields('grade-1', 71), ...extra},
          tenantId: 'tenant-1',
          userId: 'teacher-1',
        );
    OfflineOperationRecord record(Map<String, dynamic> extra) =>
        OfflineOperationRecordBuilder.fromSyncOperation(
          op(extra),
          updatedAt: DateTime.utc(2026, 7, 31),
        );

    expect(
      record({'_conflict_id': 'conflict-1'}).fields['_conflict_id'],
      'conflict-1',
    );
    for (final refused in <Map<String, dynamic>>[
      {'_conflict_note': 'x'},
      {'_conflict_id': 7},
    ]) {
      expect(
        () => record(refused),
        throwsA(isA<OfflineRecordNotAllowlisted>()),
      );
    }
  });

  test('a 409 naming a server conflict is stored on the device row', () async {
    final server = FakeSyncServer()..conflictId = 'conflict-9';
    server.write('grade-1', gradeFields('grade-1', 55));
    final queue = await load([_row('op-1')]);

    await service(server, queue).processQueue(force: true);

    // Read back from the store itself: the allowlist accepted the field.
    final stored = (await db.offlineOperationRecordsDao.allRecords()).single;
    expect(stored.state, 'conflict');
    expect(
      (jsonDecode(stored.payloadFields) as Map)['_conflict_id'],
      'conflict-9',
    );
  });

  test('AC4: an unreadable stored value loads held, not dropped', () async {
    final queue = await load([_row('op-1', stored: '{not json')]);

    expect(queue.all.single.data, gradeFields('grade-1', 71));
    expect(queue.all.single.toJson()['conflictStrategy'], 'held');
  });

  for (final old in ['lastWriteWins', 'serverWins', 'clientWins']) {
    test('AC4: a $old entry in the legacy queue blob loads intact', () async {
      final storage = FakeSecureStorage();
      await storage.write(
        key: 'sync_queue',
        value: jsonEncode([
          {
            'id': 'op-1',
            'type': 'create',
            'table': 'grades',
            'entityId': 'grade-1',
            'data': _oldKeptGrade(),
            'timestamp': 1,
            'status': 'pending',
            'conflictStrategy': old,
            'tenantId': 'tenant-1',
            'userId': 'teacher-1',
          },
        ]),
      );
      final queue = SyncQueueManager(
        storage: storage,
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();

      final row = queue.all.single;
      expect(row.data, _oldKeptGrade());
      expect(row.toJson()['conflictStrategy'], 'held');
      expect(
        row.status,
        old == 'clientWins' ? SyncStatus.conflicted : SyncStatus.pending,
      );
      expect(
        row.lastError,
        old == 'clientWins' ? contains('could not be confirmed') : isNull,
      );
    });
  }
}
