// ADR-012 7.1: SyncQueueManager.purgeCounted, the legacy queue's sign-out
// delete. Only the named ids of this owner and tenant, in one atomic write.
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:drift/native.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_custody_test_support.dart';

Future<(AppDatabase, SyncQueueManager)> _queue() async {
  FlutterSecureStorage.setMockInitialValues({});
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final queue = driftSyncQueue(db);
  await queue.init();
  await queue.enqueueBatch([
    legacyOp('counted-1'),
    legacyOp('counted-2'),
    legacyOp('later'),
    legacyOp('other-user', user: 'teacher-b'),
    legacyOp('other-tenant').copyWith(tenantId: 'tenant-2'),
  ]);
  return (db, queue);
}

/// What a freshly loaded queue holds, so nothing is read from memory.
Future<List<String>> _stored(AppDatabase db) async {
  final fresh = driftSyncQueue(db);
  await fresh.init();
  return [for (final operation in fresh.all) operation.id]..sort();
}

const _all = [
  'counted-1',
  'counted-2',
  'later',
  'other-tenant',
  'other-user',
];

void main() {
  test(
      'ADR-012 7.1 intent custody AC4: purgeCounted removes exactly the named '
      'ids and leaves a row added after the count', () async {
    final (db, queue) = await _queue();

    final removed = await queue.purgeCounted(
      userId: owner,
      tenantId: tenant,
      ids: {'counted-1', 'counted-2'},
    );

    expect(removed, 2);
    expect(await _stored(db), ['later', 'other-tenant', 'other-user']);
  });

  test(
      'ADR-012 7.1 intent custody AC4: purgeCounted ignores a named id owned '
      'by another user or tenant', () async {
    final (db, queue) = await _queue();

    final removed = await queue.purgeCounted(
      userId: owner,
      tenantId: tenant,
      ids: {'other-user', 'other-tenant', 'no-such-id'},
    );

    expect(removed, 0);
    expect(await _stored(db), _all);
  });

  test(
      'ADR-012 7.1 intent custody AC4: purgeCounted removes nothing when its '
      'write fails part way', () async {
    final (db, queue) = await _queue();
    // The store replaces the table: deletes, then inserts what remains.
    await db.customStatement(
      'CREATE TRIGGER refuse_insert BEFORE INSERT ON offline_operation_records '
      "BEGIN SELECT RAISE(ABORT, 'disk full'); END",
    );

    await expectLater(
      queue.purgeCounted(
        userId: owner,
        tenantId: tenant,
        ids: {'counted-1'},
      ),
      throwsA(anything),
    );

    await db.customStatement('DROP TRIGGER refuse_insert');
    expect(await _stored(db), _all);
    expect(queue.all, hasLength(5));
  });
}
