// INV-VERIFY-024-CLASS: Enumerates every Dart file under lib and asserts new records are appended to the queue only by its own stamped entries.
// test/features/sync_repair/school_binding_test.dart
//
// Feature 27 FR-005, school binding (ruled 2026-12-23): the device queue binds
// every new record to the signed-in school, or refuses it and stores nothing.
// A record with no school is never sent.

import 'dart:io';

import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_school_stamp.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';

final _keys = FakeSecureStorage();

Future<void> _signIn({String? school = 'org-a'}) async {
  await writeSyncSessionUserFence(_keys, 'user-a');
  await writeSyncSessionTenantFence(_keys, 'tenant-1');
  await writeSyncSessionOrganizationFence(_keys, school);
}

/// A new record as an online writer builds it: its owner, and no school.
SyncOperation journalOp(
  String id, {
  String userId = 'user-a',
  String tenantId = 'tenant-1',
  String school = '',
}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'security_incident:$id',
      tenantId: tenantId,
      organizationId: school,
      userId: userId,
      data: {'id': id, 'offline_action': 'create_security_incident'},
    );

Future<SyncQueueManager> _queue() async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  return queue;
}

/// Every way a new record enters the queue.
final _ways = <String, Future<void> Function(SyncQueueManager, SyncOperation)>{
  'enqueue': (queue, op) => queue.enqueue(op),
  'enqueueBatch': (queue, op) => queue.enqueueBatch([op]),
  'enqueueClaimed': (queue, op) => queue.enqueueClaimed(op),
};

void main() {
  setUp(_signIn);
  tearDownAll(() => clearSyncSessionFence(_keys));

  for (final MapEntry(key: name, value: add) in _ways.entries) {
    test('$name stamps the signed-in school on the record', () async {
      final queue = await _queue();
      await add(queue, journalOp('r-1'));

      expect(queue.all.single.organizationId, 'org-a');
    });

    test('$name refuses a record when no school is known, and stores nothing',
        () async {
      await _signIn(school: null);
      final queue = await _queue();

      await expectLater(
        add(queue, journalOp('r-1')),
        throwsA(isA<SyncSchoolUnconfirmed>()),
      );
      expect(queue.all, isEmpty);
    });
  }

  for (final (who, userId, tenantId) in const [
    ('another person', 'user-b', 'tenant-1'),
    ('another tenant', 'user-a', 'tenant-2'),
  ]) {
    test("a record of $who is not given the signed-in person's school",
        () async {
      final queue = await _queue();

      await expectLater(
        queue.enqueue(journalOp('r-1', userId: userId, tenantId: tenantId)),
        throwsA(isA<SyncSchoolUnconfirmed>()),
      );
      expect(queue.all, isEmpty);
    });
  }

  test('a record while the session is still restoring is refused', () async {
    markSyncSessionFenceHydrating();
    final queue = await _queue();

    await expectLater(
      queue.enqueue(journalOp('r-1')),
      throwsA(isA<SyncSchoolUnconfirmed>()),
    );
    expect(queue.all, isEmpty);
  });

  test('one unbindable record refuses its whole batch', () async {
    final queue = await _queue();

    await expectLater(
      queue.enqueueBatch(
        [journalOp('r-1'), journalOp('r-2', userId: 'user-b')],
      ),
      throwsA(isA<SyncSchoolUnconfirmed>()),
    );
    expect(queue.all, isEmpty);
  });

  test('a record that already names its school keeps it', () async {
    final queue = await _queue();
    await queue.enqueue(journalOp('r-1', school: 'org-b'));

    expect(queue.all.single.organizationId, 'org-b');
  });

  group('a record already on the device with no school', () {
    late AppDatabase db;

    /// Written past the queue, as an earlier version of the app left it, into
    /// a release that would replay the operation.
    Future<SyncQueueManager> legacy() async {
      db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      SyncQueueDriftStore store() => SyncQueueDriftStore(
            database: db,
            legacyStorage: FakeSecureStorage(),
            mayReplay: (_) => true,
          );
      await store().persist([
        SyncPayloads.attendanceOp(
          classId: 'class-1',
          date: '2026-11-12',
          studentStatuses: const {'stu-1': 'present'},
          tenantId: 'tenant-1',
          userId: 'user-a',
          recordId: 'old-row',
        ).copyWith(id: 'old-1'),
      ]);
      final queue = SyncQueueManager(
        persistence: store(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      return queue;
    }

    test('is held, and no drain can claim it', () async {
      final queue = await legacy();

      expect(queue.pending, isEmpty);
      expect(await queue.claim('old-1'), isFalse);
      expect(queue.all.single.organizationId, isEmpty);
    });

    test('is still not claimable after Retry', () async {
      final queue = await legacy();
      await queue.requeueFailed(userId: 'user-a', tenantId: 'tenant-1');

      expect(await queue.claim('old-1'), isFalse);
      expect(queue.all.single.status, SyncStatus.failed);
      expect(queue.all.single.organizationId, isEmpty);
    });
  });

  test('only the queue adds a new record, at its three stamped entries', () {
    final append = RegExp(r'SyncQueueMutations\.enqueue(Batch)?\(');
    final productionSources = Directory('lib').listSync(recursive: true);
    final callers = [
      for (final entry in productionSources)
        if (entry is File &&
            entry.path.endsWith('.dart') &&
            append.hasMatch(entry.readAsStringSync()))
          entry.path,
    ]..sort();

    expect(callers, [
      'lib/core/offline/sync_queue.dart',
      'lib/core/offline/sync_queue_scoped_ops.dart',
    ]);
  });
}
