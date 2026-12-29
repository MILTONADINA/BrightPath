// FR-020 (BP-OFFLINE-CONFLICT-001): conflicts are domain-declared; no
// timestamp, server-wins or client-wins rule erases evidence. A conflicted
// intent is retained as CONFLICTED for the conflict UI, never resent, never
// resolved locally and never deleted.

import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

void main() {
  test('a CONFLICTED result is retained with both versions intact', () async {
    final transport = FakeTransport(
      onBatch: (intents) => FakeTransport.replyAll(
        intents,
        IntentState.conflicted,
        'SYNC.BASE_VERSION.STALE',
      ),
    );
    final h = Harness(transport: transport);
    final intent = await h.author.author(
      partition: partitionA,
      operationId: 'attendance_records.upsert',
      recordId: recordA,
      payload: attendancePayload(status: 'absent'),
      baseVersion: '2026-11-12T08:00:00.000Z',
    );
    await h.dispatcher.drain();
    final stored = (await h.store.load(partitionA)).intents.single;
    expect(stored.state, IntentState.conflicted);
    expect(stored.lastCode, 'SYNC.BASE_VERSION.STALE');
    // The authored version and its base survive for the conflict UI.
    expect(stored.payload, intent.payload);
    expect(stored.baseVersion, '2026-11-12T08:00:00.000Z');
  });

  test('a conflict is never resent or auto-resolved by later drains', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.conflicted),
    );
    final h = Harness(transport: transport);
    await h.attendance();
    await h.dispatcher.drain();
    for (var i = 0; i < 3; i++) {
      h.now += 3600000;
      await h.dispatcher.drain();
    }
    expect(transport.sentBatches, hasLength(1));
    expect(transport.statusAsked, isEmpty);
    expect(await h.rowCount(), 1);
  });

  test('a later edit of a conflicted record waits behind it', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.conflicted),
    );
    final h = Harness(transport: transport);
    await h.attendance(status: 'present');
    await h.attendance(status: 'absent');
    await h.dispatcher.drain();
    h.now += 3600000;
    await h.dispatcher.drain();
    // The newer edit does not overtake (and silently replace) the conflict.
    expect(transport.sentBatches, hasLength(1));
  });

  test('the conflict UI stream surfaces the conflicted intent', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.conflicted),
    );
    final h = Harness(transport: transport);
    final intent = await h.attendance();
    await h.dispatcher.drain();
    final attention = await h.store.watchAttention(partitionA).first;
    expect(attention.single.intentId, intent.intentId);
    expect(attention.single.state, 'conflicted');
    expect(await h.store.watchAttention(partitionB).first, isEmpty);
  });

  test('legacy queue operations are held for review, never a timestamp win',
      () {
    final op = SyncOperation(
      id: 'legacy-1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'm-1',
      data: const {},
      tenantId: 'tenant-1',
    );
    expect(op.conflict.resolution, isNull);
    expect(op.toJson()['conflictStrategy'], 'held');
    final decoded = SyncOperation.fromJson({
      ...op.toJson(),
      'conflictStrategy': null,
    });
    expect(decoded.conflict.resolution, isNull);
    expect(decoded.toJson()['conflictStrategy'], 'held');
  });
}
