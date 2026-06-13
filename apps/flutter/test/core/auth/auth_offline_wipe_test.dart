// test/core/auth/auth_offline_wipe_test.dart
//
// R7-20 regression: wipeOfflineData() must clear BOTH the persisted drift DB
// (cached PII) AND the sync queue (queued mutations) on logout, so a shared
// device never leaves the previous user's data behind for the next user.

import 'dart:convert';
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_offline_wipe.dart';
// Hide the drift-generated SyncOperation data class so the offline-queue
// SyncOperation (from sync_queue.dart) is the unambiguous one.
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

/// Provider that binds [wipeOfflineData] to the container's ref so the test can
/// invoke it the way [AuthNotifier] does (with a live [Ref]).
final _wipeProvider = Provider<Future<void> Function()>(
  (ref) => () => wipeOfflineData(ref),
);

CachedStudentsCompanion _student(String id) => CachedStudentsCompanion(
      id: Value(id),
      data: Value(jsonEncode({'name': 'Student $id'})),
      tenantId: const Value('tenant-1'),
      locallyModified: const Value(false),
    );

SyncOperation _op(String id) => SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'grades',
      entityId: 'entity-$id',
      data: const {'k': 'v'},
      tenantId: 'tenant-1',
      userId: 'user-1',
    );

void main() {
  late AppDatabase db;
  late SyncQueueManager queue;
  late ProviderContainer container;

  setUp(() async {
    db = AppDatabase(NativeDatabase.memory());
    queue = SyncQueueManager(storage: FakeSecureStorage());
    await queue.init();
    container = ProviderContainer(
      overrides: [
        appDatabaseProvider.overrideWithValue(db),
        syncQueueProvider.overrideWithValue(queue),
      ],
    );
  });

  tearDown(() async {
    container.dispose();
    await db.close();
  });

  test('wipeOfflineData clears cached drift rows on logout', () async {
    await db.studentsDao.upsertFromApi([_student('s1'), _student('s2')]);
    expect(await db.studentsDao.getAllForTenant('tenant-1'), isNotEmpty);

    await container.read(_wipeProvider)();

    expect(
      await db.studentsDao.getAllForTenant('tenant-1'),
      isEmpty,
      reason: 'previous user PII must not survive logout on a shared device',
    );
  });

  test('wipeOfflineData clears the persisted sync queue on logout', () async {
    await queue.enqueue(_op('op-1'));
    await queue.enqueue(_op('op-2'));
    expect(queue.pendingCount, 2);

    await container.read(_wipeProvider)();

    expect(
      queue.pendingCount,
      0,
      reason: 'queued mutations must not replay under the next user',
    );
    expect(queue.all, isEmpty);
  });

  test('wipeOfflineData wipes every cacheable table, not just students',
      () async {
    await db.studentsDao.upsertFromApi([_student('s1')]);
    await queue.enqueue(_op('op-1'));

    await container.read(_wipeProvider)();

    // Every drift table is emptied (allTables loop), and the queue is cleared.
    for (final table in db.allTables) {
      final count = await db
          .customSelect('SELECT COUNT(*) AS c FROM ${table.actualTableName}')
          .getSingle();
      expect(
        count.read<int>('c'),
        0,
        reason: '${table.actualTableName} should be empty after wipe',
      );
    }
    expect(queue.all, isEmpty);
  });
}
