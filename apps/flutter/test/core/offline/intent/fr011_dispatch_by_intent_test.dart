// FR-011 (BP-OFFLINE-SEND-001): dispatch is keyed by the stable intent_id
// under its bound idempotency key, in dependency order, with a
// catalogue-type-specific retry policy; crash before/after send, retries, a
// lost response and dependency failure never create a new intent or discard
// one as success.

import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/core/offline/intent/intent_retry_policy.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

Future<IntentState> stateOf(Harness h, String id) async =>
    (await h.store.states(partitionA, [id]))[id]!;

void main() {
  test('a disabled release profile never sends', () async {
    final h = Harness(gate: const IntentReleaseGate.disabled());
    final report = await h.dispatcher.drain();
    expect(report.ran, isFalse);
    expect(h.transport.sentBatches, isEmpty);
  });

  test('a dependent waits until its dependency commits', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.pending),
    );
    final h = Harness(transport: transport);
    final parent = await h.attendance(recordId: recordB);
    final child = await h.attendance(dependencies: [parent.intentId]);
    await h.dispatcher.drain();
    // Both may travel together, parent first; the server answers in order.
    expect(
      transport.sentBatches.single.map((w) => w['intent_id']),
      [parent.intentId, child.intentId],
    );
    // Parent pending (backoff): the child must not be sent alone next time.
    transport.onBatch = FakeTransport.committedReply;
    h.now += 1;
    await h.dispatcher.drain();
    expect(transport.sentBatches, hasLength(1));
  });

  test('a later edit of the same record waits for the earlier one', () async {
    final h = Harness();
    final first = await h.attendance(status: 'present');
    final second = await h.attendance(status: 'absent');
    await h.dispatcher.drain();
    expect(h.transport.sentBatches.single.single['intent_id'], first.intentId);
    await h.dispatcher.drain();
    expect(h.transport.sentBatches.last.single['intent_id'], second.intentId);
  });

  test('a failed dependency blocks without discarding the dependent', () async {
    late String parentId;
    final transport = FakeTransport();
    final h = Harness(transport: transport);
    final parent = await h.attendance(recordId: recordB);
    parentId = parent.intentId;
    final child = await h.attendance(dependencies: [parent.intentId]);
    // The server rejects the parent and defers the child (dependency missing).
    transport.onBatch = (intents) => IntentBatchDelivered([
          for (final i in intents)
            IntentItemOutcome(
              i.intentId,
              i.intentId == parentId
                  ? IntentState.rejected
                  : IntentState.pending,
            ),
        ]);
    await h.dispatcher.drain();
    h.now += 3600000;
    await h.dispatcher.drain();
    expect(transport.sentBatches, hasLength(1));
    expect(await stateOf(h, parent.intentId), IntentState.rejected);
    final stored = (await h.store.load(partitionA))
        .intents
        .singleWhere((i) => i.intentId == child.intentId);
    expect(stored.state, IntentState.pending);
    expect(stored.lastCode, intentDependencyBlockedCode);
    expect(await h.rowCount(), 2);
  });

  test('every resend carries the same intent id and key', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.pending),
    );
    final h = Harness(transport: transport);
    final intent = await h.attendance();
    for (var i = 0; i < 3; i++) {
      await h.dispatcher.drain();
      h.now += 3600000;
    }
    expect(transport.sentBatches, hasLength(3));
    for (final batch in transport.sentBatches) {
      expect(batch.single['intent_id'], intent.intentId);
      expect(batch.single['idempotency_key'], intent.idempotencyKey);
      expect(batch.single['semantic_digest'], intent.semanticDigest);
    }
    expect(await h.rowCount(), 1);
  });

  test('a send that never left the device costs no attempt', () async {
    final transport = FakeTransport(
      onBatch: (_) => const IntentBatchNotDelivered(),
    );
    final h = Harness(transport: transport);
    final intent = await h.attendance();
    await h.dispatcher.drain();
    final stored = (await h.store.load(partitionA)).intents.single;
    expect(stored.state, IntentState.queued);
    expect(stored.attempts, 0);
    expect(stored.intentId, intent.intentId);
  });

  test('a crash after claim is recovered as indeterminate', () async {
    final h = Harness();
    final intent = await h.attendance();
    await h.store.claimForSend(partitionA, [intent.intentId]);
    // Process death here: next drain must not resend blindly.
    await h.dispatcher.drain();
    expect(h.transport.sentBatches, isEmpty);
    expect(h.transport.statusAsked, [intent.intentId]);
    expect(await stateOf(h, intent.intentId), IntentState.indeterminate);
  });

  test('retry budgets are catalogue-type specific', () {
    final removal = IntentRetryPolicy.scheduleFor(IntentRetryClass.removal);
    final roster =
        IntentRetryPolicy.scheduleFor(IntentRetryClass.attendanceRoster);
    expect(removal.automaticBudget, lessThan(roster.automaticBudget));
    expect(
      IntentOperationId.studentDelete.retryClass,
      IntentRetryClass.removal,
    );
    expect(
      IntentOperationId.attendanceUpsert.retryClass,
      IntentRetryClass.attendanceRoster,
    );
  });

  test('an exhausted budget keeps the intent and waits for the user', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.pending),
    );
    final h = Harness(transport: transport);
    final intent = await h.author.author(
      partition: partitionA,
      operationId: 'grades.delete',
      recordId: recordA,
    );
    for (var i = 0; i < 6; i++) {
      await h.dispatcher.drain();
      h.now += 3600000;
    }
    expect(transport.sentBatches, hasLength(3));
    final stored = (await h.store.load(partitionA)).intents.single;
    expect(stored.state, IntentState.pending);
    expect(stored.lastCode, intentRetryExhaustedCode);
    expect(await h.store.retryExhausted(partitionA, intent.intentId), isTrue);
    await h.dispatcher.drain();
    expect(transport.sentBatches, hasLength(4));
    expect(transport.sentBatches.last.single['intent_id'], intent.intentId);
  });
}
