// FR-007 (BP-OFFLINE-INTENT-001): a supported authored mutation is retained
// atomically with a stable intent_id, catalogue_operation_id, semantic
// request, scope and base/dependency versions before the UI says queued;
// process death, storage pressure, a duplicate gesture and key failure keep
// exactly one visible intent or refuse explicitly; a transport request_id is
// never the intent identity.

import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

void main() {
  test('retains intent id, operation, request, scope and versions', () async {
    final h = Harness();
    final dependency = await h.attendance(recordId: recordB);
    final intent = await h.author.author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordA,
      payload: attendancePayload(),
      baseVersion: '2026-11-12T08:00:00.000Z',
      dependencies: [dependency.intentId],
    );
    final stored = (await h.store.load(partitionA))
        .intents
        .singleWhere((i) => i.intentId == intent.intentId);
    expect(stored.operation.wireId, 'attendance_records.upsert');
    expect(stored.recordId, recordA);
    expect(stored.payload['class_id'], classA);
    expect(stored.partition, partitionA);
    expect(stored.baseVersion, '2026-11-12T08:00:00.000Z');
    expect(stored.dependencies, [dependency.intentId]);
    expect(stored.state, IntentState.queued);
    expect(stored.idempotencyKey, 'intent:${intent.intentId}');
  });

  test('a duplicate gesture keeps exactly one visible intent', () async {
    final h = Harness();
    final first = await h.attendance();
    final second = await h.attendance();
    expect(second.intentId, first.intentId);
    expect(await h.rowCount(), 1);
  });

  test('a changed request for the same record is a second intent', () async {
    final h = Harness();
    await h.attendance(status: 'present');
    await h.attendance(status: 'absent');
    expect(await h.rowCount(), 2);
  });

  test('a key failure refuses explicitly and stores nothing', () async {
    final h = Harness();
    h.sealer.failing = true;
    await expectLater(
      h.attendance(),
      throwsA(
        isA<IntentRefusal>().having(
          (r) => r.reason,
          'reason',
          IntentRefusalReason.sealUnavailable,
        ),
      ),
    );
    expect(await h.rowCount(), 0);
  });

  test('a storage failure refuses explicitly before any saved claim', () async {
    final h = Harness();
    // Drift reopens a closed in-memory executor on next use, so close() no
    // longer simulates a failing store. Dropping the table makes the atomic
    // write fail the same way (storage error / constraint failure).
    await h.db.customStatement(
      'DROP TABLE ${h.db.offlineIntents.actualTableName}',
    );
    await expectLater(
      h.attendance(),
      throwsA(
        isA<IntentRefusal>().having(
          (r) => r.reason,
          'reason',
          IntentRefusalReason.storageFailure,
        ),
      ),
    );
  });

  test('process death after retain keeps the same single intent', () async {
    final file = tempDbFile();
    final before = Harness(db: fileDb(file));
    final intent = await before.attendance();
    await before.db.close();

    final after = Harness(db: fileDb(file));
    final snapshot = await after.store.load(partitionA);
    expect(snapshot.intents, hasLength(1));
    final restored = snapshot.intents.single;
    expect(restored.intentId, intent.intentId);
    expect(restored.semanticDigest, intent.semanticDigest);
    expect(restored.idempotencyKey, intent.idempotencyKey);
    expect(restored.sequence, intent.sequence);
    // A duplicate gesture after restart still collapses onto it.
    await after.attendance();
    expect(await after.rowCount(), 1);
    await after.db.close();
  });

  test('a key lost after restart locks the row, never drops it', () async {
    final h = Harness();
    await h.attendance();
    h.sealer.failing = true;
    final snapshot = await h.store.load(partitionA);
    expect(snapshot.intents, isEmpty);
    expect(snapshot.locked, hasLength(1));
    expect(await h.rowCount(), 1);
  });

  test('the intent id is generated once and is not a request id', () async {
    final h = Harness();
    final intent = await h.attendance();
    await h.dispatcher.drain();
    final wire = h.transport.sentBatches.single.single;
    expect(wire['intent_id'], intent.intentId);
    expect(wire.containsKey('request_id'), isFalse);
    expect(wire.keys, isNot(contains('tenant_id')));
  });

  test('missing scope refuses before anything is stored', () async {
    final h = Harness();
    final author = IntentAuthor(store: h.store, gate: gateAll);
    await expectLater(
      author.author(
        partition: null,
        operationId: 'attendance_records.upsert',
        recordId: recordA,
        payload: attendancePayload(),
      ),
      throwsA(isA<IntentRefusal>()),
    );
    expect(await h.rowCount(), 0);
  });

  test('a dependency outside the partition is refused', () async {
    final h = Harness();
    final foreign = await h.attendance(partition: partitionB);
    await expectLater(
      h.attendance(recordId: recordB, dependencies: [foreign.intentId]),
      throwsA(
        isA<IntentRefusal>().having(
          (r) => r.reason,
          'reason',
          IntentRefusalReason.unknownDependency,
        ),
      ),
    );
    expect(await h.store.load(partitionA), isA<IntentSnapshot>());
  });
}
