// FR-012 (BP-OFFLINE-SEND-001): a batch returns a typed result per item
// (COMMITTED, REJECTED, PENDING, CONFLICTED, INDETERMINATE, UNAUTHORIZED,
// UNSUPPORTED_VERSION, plus CHANGED_AUTHORITY); no credential enters a
// durable payload; connection loss, a malformed proxy response and process
// death after a possible effect keep the same INDETERMINATE operation,
// resolvable only by authenticated status.

import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:flutter_test/flutter_test.dart';

import 'intent_test_support.dart';

/// Provider-key-shaped text assembled at runtime (no literal in source).
final _providerKeyShape = ['sk', 'live', 'abcdefghijkl'].join('_');

void main() {
  group('per-item mapping', () {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    final body = {
      'success': true,
      'data': [
        {'intent_id': 'a', 'status': 'COMMITTED'},
        {'intent_id': 'b', 'status': 'REJECTED', 'code': 'SYNC.X'},
        {'intent_id': 'c', 'status': 'PENDING'},
        {'intent_id': 'd', 'status': 'CONFLICTED'},
        {'intent_id': 'e', 'status': 'INDETERMINATE'},
        {'intent_id': 'f', 'status': 'UNAUTHORIZED'},
        {'intent_id': 'g', 'status': 'UNSUPPORTED_VERSION'},
        {'intent_id': 'h', 'status': 'CHANGED_AUTHORITY'},
      ],
    };

    test('every typed status maps to its own state', () {
      final outcomes = parseBatchOutcomes(body, ids);
      expect(outcomes.map((o) => o.state), [
        IntentState.committed,
        IntentState.rejected,
        IntentState.pending,
        IntentState.conflicted,
        IntentState.indeterminate,
        IntentState.unauthorized,
        IntentState.unsupportedVersion,
        IntentState.changedAuthority,
      ]);
      expect(outcomes[1].code, 'SYNC.X');
    });

    test('the changed-authority code wins over its HTTP class', () {
      final outcome = parseBatchOutcomes({
        'success': true,
        'data': [
          {
            'intent_id': 'a',
            'status': 'UNAUTHORIZED',
            'code': 'SYNC.AUTHORITY.CHANGED',
          },
        ],
      }, [
        'a',
      ]).single;
      expect(outcome.state, IntentState.changedAuthority);
    });

    test('malformed, missing, foreign or duplicated items are unknown', () {
      expect(
        parseBatchOutcomes('<html>proxy</html>', ['a']).single.state,
        IntentState.indeterminate,
      );
      final outcomes = parseBatchOutcomes([
        {'intent_id': 'zzz', 'status': 'COMMITTED'},
        {'intent_id': 'b', 'status': 'COMMITTED'},
        {'intent_id': 'b', 'status': 'COMMITTED'},
        {'intent_id': 'c', 'status': 'SOMETHING_NEW'},
      ], [
        'a',
        'b',
        'c',
      ]);
      expect(
        outcomes.map((o) => o.state),
        everyElement(IntentState.indeterminate),
      );
    });
  });

  test('an unknown outcome is resolved only by authenticated status', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.indeterminate),
    );
    final h = Harness(transport: transport);
    final intent = await h.attendance();
    await h.dispatcher.drain();
    expect(
      (await h.store.states(partitionA, [intent.intentId]))[intent.intentId],
      IntentState.indeterminate,
    );
    // Not resent blindly while the status is unreadable.
    await h.dispatcher.drain();
    expect(transport.sentBatches, hasLength(1));
    expect(transport.statusAsked, [intent.intentId]);

    transport.onStatus =
        (_) => const IntentStatusResolved(IntentState.committed);
    h.now += 3600000;
    await h.dispatcher.drain();
    expect(
      (await h.store.states(partitionA, [intent.intentId]))[intent.intentId],
      IntentState.committed,
    );
    expect(transport.sentBatches, hasLength(1));
  });

  test('a status 404 resends the same intent under the same key', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.indeterminate),
      onStatus: (_) => const IntentStatusNotFound(),
    );
    final h = Harness(transport: transport);
    final intent = await h.attendance();
    await h.dispatcher.drain();
    transport.onBatch = FakeTransport.committedReply;
    h.now += 3600000;
    await h.dispatcher.drain();
    expect(transport.sentBatches, hasLength(2));
    expect(transport.sentBatches.last.single['intent_id'], intent.intentId);
    expect(
      transport.sentBatches.last.single['idempotency_key'],
      intent.idempotencyKey,
    );
  });

  test('a conflicted status keeps the server conflict id', () async {
    final transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.indeterminate),
      onStatus: (_) => const IntentStatusResolved(
        IntentState.conflicted,
        '66666666-6666-4666-8666-666666666666',
      ),
    );
    final h = Harness(transport: transport);
    await h.attendance();
    await h.dispatcher.drain();
    h.now += 3600000;
    await h.dispatcher.drain();
    final row = (await h.db.select(h.db.offlineIntents).get()).single;
    expect(row.state, 'conflicted');
    expect(row.conflictId, '66666666-6666-4666-8666-666666666666');
  });

  test('status answers are trusted only for the asked intent', () {
    expect(
      parseStatusAnswer({'intent_id': 'other', 'status': 'COMMITTED'}, 'a'),
      isA<IntentStatusUnreadable>(),
    );
    expect(
      parseStatusAnswer(
        {
          'success': true,
          'data': {'intent_id': 'a', 'status': 'COMMITTED'},
        },
        'a',
      ),
      isA<IntentStatusResolved>(),
    );
  });

  test('no credential can enter a durable payload', () async {
    final h = Harness();
    await expectLater(
      h.author.author(
        partition: partitionA,
        operationId: 'security_rounds.upsert',
        recordId: recordA,
        payload: {'checkpoint': 'Gate 1', 'notes': _providerKeyShape},
      ),
      throwsA(isA<IntentRefusal>()),
    );
    expect(await h.rowCount(), 0);
  });

  test('connection loss before send leaves the intent queued', () async {
    final transport =
        FakeTransport(onBatch: (_) => const IntentBatchNotDelivered());
    final h = Harness(transport: transport);
    final intent = await h.attendance();
    await h.dispatcher.drain();
    expect(
      (await h.store.states(partitionA, [intent.intentId]))[intent.intentId],
      IntentState.queued,
    );
  });
}
