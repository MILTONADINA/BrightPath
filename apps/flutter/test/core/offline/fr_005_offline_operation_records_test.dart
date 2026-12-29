// Feature 27 FR-005 (BP-NATIVE-OFFLINE-BOUNDARY-001): offline records are
// generated, allowlisted operation records with durable intent, explicit
// conflict and indeterminate states and custody-aware quarantine or purge;
// arbitrary HTTP mutations are never queued.

import 'dart:convert';

import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';

import '../../helpers/fake_secure_storage.dart';

final _now = DateTime.utc(2026, 11, 12, 9);

SyncOperation _attendance({
  String id = 'intent-1',
  String owner = 'teacher-a',
  String org = 'org-a',
  SyncStatus status = SyncStatus.pending,
}) =>
    SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: owner,
    ).copyWith(id: id, organizationId: org, status: status);

SyncOperation _arbitrary() => SyncOperation(
      id: 'intent-arbitrary',
      type: SyncOperationType.create,
      table: 'api/v1/anything',
      entityId: 'x',
      data: const {
        'headers': {'Authorization': 'Bearer t'},
      },
      tenantId: 'tenant-a',
      userId: 'teacher-a',
      organizationId: 'org-a',
    );

void main() {
  late AppDatabase db;
  late FakeSecureStorage storage;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    storage = FakeSecureStorage();
  });
  tearDown(() => db.close());

  SyncQueueDriftStore store({bool admitAll = false}) => SyncQueueDriftStore(
        database: db,
        legacyStorage: storage,
        mayReplay: admitAll ? (_) => true : null,
        clock: () => _now,
      );

  test(
      'FR-005 a record is built only for a catalogue operation and its '
      'allowlisted fields', () {
    final record = OfflineOperationRecordBuilder.fromSyncOperation(
      _attendance(),
      updatedAt: _now,
    );
    expect(
      record.catalogueOperationId,
      NativeCatalogueOperation.attendanceCommit,
    );
    expect(record.state, OfflineRecordState.queued);
    expect(record.organizationId, 'org-a');

    Matcher refused() => throwsA(isA<OfflineRecordNotAllowlisted>());
    expect(
      () => OfflineOperationRecordBuilder.fromSyncOperation(
        _arbitrary(),
        updatedAt: _now,
      ),
      refused(),
    );
    final withHeader = _attendance()..data['Authorization'] = 'Bearer t';
    expect(
      () => OfflineOperationRecordBuilder.fromSyncOperation(
        withHeader,
        updatedAt: _now,
      ),
      refused(),
    );
    final wrongType = _attendance()..data['date'] = 20261112;
    expect(
      () => OfflineOperationRecordBuilder.fromSyncOperation(
        wrongType,
        updatedAt: _now,
      ),
      refused(),
    );
  });

  test('FR-005 persist refuses an arbitrary mutation and writes nothing',
      () async {
    final drift = store(admitAll: true);
    await drift.persist([_attendance()]);
    await expectLater(
      drift.persist([_attendance(), _arbitrary()]),
      throwsA(isA<OfflineRecordNotAllowlisted>()),
    );
    final load = await drift.load();
    expect(load.operations.map((op) => op.id), ['intent-1']);
  });

  test('FR-005 explicit states survive a round trip with a unique intent',
      () async {
    final drift = store(admitAll: true);
    final statuses = {
      'q': SyncStatus.pending,
      's': SyncStatus.syncing,
      'c': SyncStatus.conflicted,
      'i': SyncStatus.indeterminate,
      'a': SyncStatus.failed,
      'k': SyncStatus.committed,
    };
    await drift.persist([
      for (final e in statuses.entries) _attendance(id: e.key, status: e.value),
    ]);
    final loaded = {
      for (final op in (await drift.load()).operations) op.id: op.status,
    };
    expect(loaded, statuses);
    final states = (await db.offlineOperationRecordsDao.allRecords())
        .map((row) => row.state)
        .toSet();
    expect(
      states,
      {'queued', 'syncing', 'conflict', 'indeterminate', 'attention'},
    );
  });

  test('FR-005 waiting work of an unadmitted operation is held, not replayed',
      () async {
    final v1 = store();
    await v1.persist([_attendance(), _attendance(id: 'unbound', org: '')]);
    final ops = (await v1.load()).operations;
    expect(ops.every((op) => op.status == SyncStatus.failed), isTrue);
    expect(ops.first.lastError, offlineRecordHeldMessage);

    final admitted = store(admitAll: true);
    final byId = {
      for (final op in (await admitted.load()).operations) op.id: op.status,
    };
    expect(byId['intent-1'], SyncStatus.pending);
    expect(byId['unbound'], SyncStatus.failed);
  });

  test('FR-005 a row edited outside the builder is quarantined and dropped',
      () async {
    final drift = store(admitAll: true);
    await drift.persist([_attendance()]);
    await db.offlineOperationRecordsDao.insertMissing([
      OfflineOperationRecordsCompanion.insert(
        intentId: 'tampered',
        ownerPrincipal: 'teacher-a',
        tenantId: 'tenant-a',
        organizationId: 'org-a',
        catalogueOperationId: NativeCatalogueOperation.attendanceCommit,
        entityId: 'e',
        state: 'queued',
        payloadFields: jsonEncode({'headers': 'Bearer t'}),
        createdAt: _now,
        updatedAt: _now,
      ),
    ]);
    final load = await drift.load();
    expect(load.operations.map((op) => op.id), ['intent-1']);
    expect(load.corruptCount, 1);
    final note = await drift.readQuarantine();
    expect(note, isNot(contains('Bearer')));
  });

  test('FR-005 the legacy secure-storage queue migrates once and is deleted',
      () async {
    storage
      ..seed(
        'sync_queue',
        jsonEncode([_attendance().toJson(), _arbitrary().toJson()]),
      )
      ..seed('sync_queue_corrupt', '{"raw":"Bearer leaked"}');
    final drift = store();
    final load = await drift.load();
    expect(load.operations.map((op) => op.id), ['intent-1']);
    expect(load.operations.single.status, SyncStatus.failed);
    expect(storage.rawRead('sync_queue'), isNull);
    expect(storage.rawRead('sync_queue_backup'), isNull);
    expect(storage.rawRead('sync_queue_corrupt'), isNull);
    final note = await drift.readQuarantine();
    expect(note, isNot(contains('Bearer')));
    expect(jsonDecode(note!)['count'], 1);
  });

  test('FR-005 sign-out purge removes only the owner\'s records', () async {
    final queue = SyncQueueManager(
      persistence: store(admitAll: true),
      lock: SyncQueueLock(database: db),
    );
    await queue.init();
    await queue.enqueue(_attendance(id: 'mine'));
    await queue.enqueue(
      _attendance(id: 'theirs', owner: 'teacher-b').copyWith(entityId: 'e-b'),
    );
    expect(
      await queue.purgeOwner(userId: 'teacher-a', tenantId: 'tenant-a'),
      1,
    );
    final rows = await db.offlineOperationRecordsDao.allRecords();
    expect(rows.map((row) => row.intentId), ['theirs']);
  });

  test('FR-005 the table has no raw body, header or token column', () {
    final columns = {
      for (final column in db.offlineOperationRecords.$columns) column.name,
    };
    for (final forbidden in ['data', 'body', 'headers', 'payload', 'token']) {
      expect(columns, isNot(contains(forbidden)));
    }
    expect(
      columns,
      containsAll([
        'owner_principal',
        'tenant_id',
        'organization_id',
        'capture_generation',
        'intent_id',
        'catalogue_operation_id',
        'state',
        'created_at',
        'updated_at',
      ]),
    );
    expect(db.schemaVersion, 10);
  });
}
