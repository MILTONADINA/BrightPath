// test/core/auth/auth_offline_wipe_test.dart
//
// R7-20 regression: wipeOfflineData() clears the persisted drift DB (cached
// read PII) on logout so a shared device never leaves the previous user's
// cached records behind. R45: it MUST NOT clear the unsynced sync queue — that
// runs on INVOLUNTARY token expiry too and would destroy a teacher's whole day
// of unsynced attendance/grades; the F-008 per-user fence keeps the queue safe.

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
import '../../helpers/isolated_sync_queue.dart';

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
    queue = isolatedSyncQueue(storage: FakeSecureStorage());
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

  test('wipeOfflineData PRESERVES the unsynced sync queue (no data loss)',
      () async {
    await queue.enqueue(_op('op-1'));
    await queue.enqueue(_op('op-2'));
    expect(queue.pendingCount, 2);

    await container.read(_wipeProvider)();

    // The queue survives logout/involuntary-expiry: destroying it here lost a
    // teacher's whole day of offline attendance/grades. The F-008 per-user fence
    // (drain does nothing while sessionUser is null; ops replay only under their
    // creator) keeps unsynced work safe until it syncs or is explicitly discarded.
    expect(
      queue.pendingCount,
      2,
      reason: 'unsynced mutations must NOT be destroyed on session loss',
    );
    expect(queue.all, hasLength(2));
  });

  test('wipeOfflineData wipes every cacheable table, not just students',
      () async {
    await db.studentsDao.upsertFromApi([_student('s1')]);
    await queue.enqueue(_op('op-1'));

    await container.read(_wipeProvider)();

    // Every drift table is emptied (allTables loop); the queue is UNTOUCHED.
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
    expect(queue.all, hasLength(1), reason: 'unsynced queue must survive');
  });

  // R48: the Drift sync_operations queue table must ALSO survive the wipe — the
  // F-008 invariant forbids destroying unsynced work on an involuntary sign-out,
  // and the allTables loop would otherwise delete it.
  test('wipeOfflineData PRESERVES the Drift sync_operations queue table',
      () async {
    await db.into(db.syncOperations).insert(
          SyncOperationsCompanion.insert(
            id: 'op-1',
            entityType: 'attendance',
            entityId: 'e1',
            operation: 'create',
            payload: '{}',
          ),
        );

    await container.read(_wipeProvider)();

    final rows = await db.select(db.syncOperations).get();
    expect(
      rows,
      hasLength(1),
      reason: 'unsynced Drift ops must NOT be destroyed on logout',
    );
  });
}
