// test/features/sync_repair/reset_path_commit_test.dart
//
// BP-OFFLINE-REPAIR-001 (FR-023): a queue write that fails at commit deletes
// nothing, and the queue in memory must not say otherwise. Real Drift store
// and database lock; only the commit is made to fail.

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _FailingCommitLock extends SyncQueueLock {
  _FailingCommitLock(this.db) : super(database: db);

  final AppDatabase db;
  bool fail = false;

  @override
  Future<T> synchronized<T>(Future<T> Function() action) =>
      db.transaction(() async {
        final result = await super.synchronized(action);
        if (fail) throw StateError('commit failed');
        return result;
      });
}

SyncOperation _attendance(String id, {String classId = 'class-1'}) =>
    SyncPayloads.attendanceOp(
      classId: classId,
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: 'teacher-a',
      recordId: id,
    ).copyWith(id: id, organizationId: 'org-a');

void main() {
  late AppDatabase db;
  late _FailingCommitLock lock;
  late SyncQueueManager queue;

  setUp(() async {
    db = AppDatabase(NativeDatabase.memory());
    lock = _FailingCommitLock(db);
    queue = SyncQueueManager(
      persistence: SyncQueueDriftStore(
        database: db,
        legacyStorage: FakeSecureStorage(),
        mayReplay: (_) => true,
      ),
      lock: lock,
    );
    await queue.init();
    await queue.enqueue(_attendance('own-failed'));
    await queue.markFailed('own-failed', 'rejected', permanent: true);
    lock.fail = true;
  });

  tearDown(() => db.close());

  Future<Set<String>> stored() async => {
        for (final row in await db.offlineOperationRecordsDao.allRecords())
          row.intentId,
      };

  Set<String> inMemory() => queue.all.map((op) => op.id).toSet();

  Future<void> expectUnchanged(Future<Object?> Function() write) async {
    var notified = 0;
    queue.addListener(() => notified++);
    await expectLater(write(), throwsStateError);
    expect(await stored(), {'own-failed'});
    expect(inMemory(), {'own-failed'});
    expect(queue.failedCount, 1);
    expect(notified, 0);
  }

  test('a delete whose commit throws leaves memory equal to storage', () async {
    await expectUnchanged(
      () => queue.discardFailed(userId: 'teacher-a', tenantId: 'tenant-a'),
    );
  });

  test('an enqueue whose commit throws leaves memory equal to storage',
      () async {
    await expectUnchanged(
      () async => queue.enqueue(_attendance('later', classId: 'class-2')),
    );
  });

  test('a clear whose commit throws leaves memory equal to storage', () async {
    await expectUnchanged(() async => queue.clearAll());
  });

  test('a committed write is in memory when its future completes', () async {
    lock.fail = false;
    final first = queue.enqueue(_attendance('second', classId: 'class-2'));
    final next = queue.enqueue(_attendance('third', classId: 'class-3'));
    await Future.wait([first, next]);

    expect(inMemory(), {'own-failed', 'second', 'third'});
    expect(await stored(), inMemory());
  });
}
