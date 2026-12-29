// FR-010 (BP-OFFLINE-STORAGE-ARCHITECTURE-001): offline storage is a
// structured, partitioned Drift database; committed local intent survives
// restart; nothing is read or sent across (principal, tenant, school).

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:drift/drift.dart' hide isNull, isNotNull;
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

void main() {
  test('schema version 10 registers the partitioned tables', () async {
    final db = memoryDb();
    expect(db.schemaVersion, 10);
    expect(
      db.allTables.map((t) => t.actualTableName),
      containsAll([
        'offline_intents',
        'sync_pull_checkpoints',
        'offline_dataset_descriptors',
      ]),
    );
    expect(
      db.syncPullCheckpoints.primaryKey.map((c) => c.name).toSet(),
      {'partition_key'},
    );
    expect(
      db.offlineDatasetDescriptors.primaryKey.map((c) => c.name).toSet(),
      {'partition_key'},
    );
    await db.close();
  });

  test('a partition never sees or sends another partition', () async {
    final h = Harness(active: partitionB);
    await h.attendance(partition: partitionA);
    await h.attendance(partition: partitionOtherSchool);
    expect((await h.store.load(partitionB)).intents, isEmpty);
    expect((await h.store.load(partitionA)).intents, hasLength(1));
    expect((await h.store.load(partitionOtherSchool)).intents, hasLength(1));

    await h.dispatcher.drain();
    expect(h.transport.sentBatches, isEmpty);

    h.active = partitionA;
    await h.dispatcher.drain();
    expect(h.transport.sentPartitions, [partitionA]);
    expect(h.transport.sentBatches.single, hasLength(1));
  });

  test('sequences are allocated per partition', () async {
    final h = Harness();
    final a1 = await h.attendance(partition: partitionA);
    final b1 = await h.attendance(partition: partitionB);
    final a2 = await h.attendance(partition: partitionA, recordId: recordB);
    expect(a1.sequence, 0);
    expect(b1.sequence, 0);
    expect(a2.sequence, 1);
  });

  test('the semantic request is stored sealed, never as plaintext', () async {
    final h = Harness();
    await h.attendance();
    final row = (await h.db.select(h.db.offlineIntents).get()).single;
    expect(row.sealedRequest, isNot(contains(studentA)));
  });

  test('a sealed request does not open under another partition', () async {
    final h = Harness();
    await h.attendance(partition: partitionA);
    // Simulate a row whose partition columns were rewritten on disk.
    await (h.db.update(h.db.offlineIntents)).write(
      const OfflineIntentsCompanion(principalId: Value('teacher-b')),
    );
    final snapshot = await h.store.load(partitionB);
    expect(snapshot.intents, isEmpty);
    expect(snapshot.locked, hasLength(1));
  });

  test('a retained intent survives restart in its partition', () async {
    final file = tempDbFile();
    final before = Harness(db: fileDb(file));
    final intent = await before.attendance();
    await before.db.close();
    final after = Harness(db: fileDb(file));
    final restored = (await after.store.load(partitionA)).intents.single;
    expect(restored.intentId, intent.intentId);
    expect(restored.state, IntentState.queued);
    expect((await after.store.load(partitionB)).intents, isEmpty);
    await after.db.close();
  });

  test('pull checkpoints are keyed by the full partition', () async {
    final db = memoryDb();
    for (final school in ['school-1', 'school-2']) {
      await db.into(db.syncPullCheckpoints).insert(
            SyncPullCheckpointsCompanion.insert(
              partitionKey: 'teacher-a|tenant-1|$school|attendance.roster|1',
              principalId: 'teacher-a',
              tenantId: 'tenant-1',
              schoolId: school,
              datasetId: 'attendance.roster',
              schemaVersion: 1,
              cursor: Value('c-$school'),
              updatedAt: DateTime.utc(2026, 11, 12),
            ),
          );
    }
    expect(await db.select(db.syncPullCheckpoints).get(), hasLength(2));
    await db.close();
  });
}
