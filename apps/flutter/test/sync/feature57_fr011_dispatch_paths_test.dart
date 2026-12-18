// Native row proof for feature 57 FR-011 (BP-OFFLINE-SEND-001).
//
// FR-011: dispatch is keyed by the stable intent_id under its bound
// idempotency_key, with dependency order and a catalogue-type-specific retry
// policy; a crash before/after send, distinct retry request ids, a lost
// response, a dependency failure, an authorization change and an
// indeterminate partial effect graph never create a semantically new intent
// or an extra effect node, never change the server-issued set and never
// discard the intent as success.
//
// feature57_native_rows_b_2_test.dart covers the dependency hold, the
// same-identity resend, the retry classes and the crash AFTER the send was
// claimed. This file adds the paths that were open there: a crash BEFORE any
// send, the per-request identity of the production Dio transport across a
// lost response, an authorization change (per item and whole batch), an
// indeterminate partial batch, and the dependency rules a planner mutation
// could break silently (a dependency earlier in the same batch, a merely
// pending dependency, a dependency that is no longer loadable).
//
// Every title carries a literal NOT_PROVEN: the harness seals intents with
// FakeSealer because production uses RefusingIntentSealer until the at-rest
// key decision is approved (feature57_native_custody_prerequisite_test.dart),
// and the server-issued effect set itself is server authority
// (backend-proven under the same row). Natively the proof is that the client
// never mints an effect or request identity, never resends a committed item and never turns
// an indeterminate item into success without the authenticated status read.
//
// Real code under test: core/offline/intent/* (author, store, dispatcher,
// planner, outcome application, DioIntentTransport). Only the HTTP boundary
// (FakeTransport, or a scripted HttpClientAdapter under the production
// DioIntentTransport) and the clock are faked.

import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/offline/intent/intent_dispatch_order.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/intent/intent_test_support.dart';

const _req = 'BP-OFFLINE-SEND-001';
const _hour = 3600000;

Future<IntentState> _state(Harness h, String id) async =>
    (await h.store.states(partitionA, [id]))[id]!;

Future<OperationIntent> _load(Harness h, String id) async =>
    (await h.store.load(partitionA))
        .intents
        .singleWhere((i) => i.intentId == id);

/// Scripted backend under the production DioIntentTransport: records every
/// request (path, headers, body) and answers from a queue of steps.
final class _Backend implements HttpClientAdapter {
  _Backend(this.steps);

  final List<ResponseBody Function(RequestOptions)> steps;
  final List<RequestOptions> requests = [];
  final List<Map<String, Object?>> bodies = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final data = options.data;
    bodies.add(
      data is Map ? Map<String, Object?>.from(data) : const <String, Object?>{},
    );
    return steps.removeAt(0)(options);
  }
}

ResponseBody _json(Object body, [int status = 200]) => ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: const {
        Headers.contentTypeHeader: ['application/json'],
      },
    );

ResponseBody _lost(RequestOptions options) => throw DioException(
      requestOptions: options,
      type: DioExceptionType.receiveTimeout,
      error: 'response lost after the request was sent',
    );

IntentDispatcher _dioDispatcher(Harness h, _Backend backend) =>
    IntentDispatcher(
      store: h.store,
      transport: DioIntentTransport(
        Dio(BaseOptions(baseUrl: 'https://api.brightpath.test'))
          ..httpClientAdapter = backend,
        clock: () => DateTime.fromMillisecondsSinceEpoch(h.now),
      ),
      gate: gateAll,
      partition: () => h.active,
      clock: () => h.now,
    );

void main() {
  test(
    '$_req FR-011 NOT_PROVEN (production at-rest intent sealer pending the native custody ADR, so the harness fakes the sealer as well as HTTP and clock; server-issued effect set is backend authority): a crash before any send leaves the authored intent queued; '
    'the next process sends that same intent once under its bound key',
    () async {
      final file = tempDbFile();
      final before = Harness(db: fileDb(file));
      final authored = await before.attendance();
      // Process death before the first drain: nothing was sent.
      expect(before.transport.sentBatches, isEmpty);
      await before.db.close();

      final after = Harness(db: fileDb(file));
      expect(await _state(after, authored.intentId), IntentState.queued);
      await after.dispatcher.drain();
      await after.dispatcher.drain();

      final batch = after.transport.sentBatches.single;
      expect(batch.single['intent_id'], authored.intentId);
      expect(batch.single['idempotency_key'], authored.idempotencyKey);
      expect(batch.single['semantic_digest'], authored.semanticDigest);
      expect(batch.single['sequence'], authored.sequence);
      expect(await after.rowCount(), 1);
      expect(await _state(after, authored.intentId), IntentState.committed);
      await after.db.close();
    },
  );

  test(
    '$_req FR-011 NOT_PROVEN (production at-rest intent sealer pending the native custody ADR, so the harness fakes the sealer as well as HTTP and clock; server-issued effect set is backend authority): a lost response over the production Dio transport is '
    'INDETERMINATE, resolved by authenticated status, and the resend after '
    'status NOT_FOUND is the same intent with no client request id',
    () async {
      final h = Harness();
      addTearDown(h.db.close);
      final intent = await h.attendance();
      final backend = _Backend([
        _lost,
        (_) => _json({'success': true, 'data': <String, Object?>{}}, 404),
        (o) => _json({
              'success': true,
              'data': [
                {'intent_id': intent.intentId, 'status': 'COMMITTED'},
              ],
            }),
      ]);
      final dispatcher = _dioDispatcher(h, backend);

      await dispatcher.drain();
      expect(await _state(h, intent.intentId), IntentState.indeterminate);

      // The next drain asks status first; NOT_FOUND means no effect, so the
      // SAME intent becomes dispatchable again and is resent.
      h.now += _hour;
      await dispatcher.drain();
      expect(await _state(h, intent.intentId), IntentState.committed);

      expect(
        backend.requests.map((r) => '${r.method} ${r.path}'),
        [
          'POST /sync/intents/batch',
          'GET /sync/intents/${intent.intentId}/status',
          'POST /sync/intents/batch',
        ],
      );
      final first = backend.bodies[0]['items']! as List;
      final second = backend.bodies[2]['items']! as List;
      for (final items in [first, second]) {
        final item = Map<String, Object?>.from(items.single as Map);
        expect(item['intent_id'], intent.intentId);
        expect(item['idempotency_key'], intent.idempotencyKey);
        expect(item['semantic_digest'], intent.semanticDigest);
        expect(item.containsKey('request_id'), isFalse);
        expect(item.containsKey('effect_id'), isFalse);
      }
      for (final request in backend.requests) {
        final names = request.headers.keys.map((k) => k.toLowerCase());
        expect(names, isNot(contains('x-request-id')));
        expect(names, isNot(contains('idempotency-key')));
      }
      expect(await h.rowCount(), 1);
    },
  );

  test(
    '$_req FR-011 NOT_PROVEN (production at-rest intent sealer pending the native custody ADR, so the harness fakes the sealer as well as HTTP and clock; server-issued effect set is backend authority): an authorization change per item or for the whole batch '
    'keeps the intent as attention, never success, never resent, and holds '
    'its dependent',
    () async {
      // Per item: the server reports SYNC.AUTHORITY.CHANGED.
      final transport = FakeTransport();
      final h = Harness(transport: transport);
      addTearDown(h.db.close);
      final parent = await h.attendance(recordId: recordB);
      final child = await h.attendance(dependencies: [parent.intentId]);
      // Both travel in one batch (the parent first); the server changes the
      // parent's authority and leaves the child PENDING.
      transport.onBatch = (intents) {
        expect(
          intents.map((i) => i.intentId),
          [parent.intentId, child.intentId],
        );
        return IntentBatchDelivered([
          IntentItemOutcome(
            parent.intentId,
            intentStateForWire('REJECTED', 'SYNC.AUTHORITY.CHANGED'),
            'SYNC.AUTHORITY.CHANGED',
          ),
          IntentItemOutcome(child.intentId, IntentState.pending),
        ]);
      };
      await h.dispatcher.drain();
      h.now += 24 * _hour;
      await h.dispatcher.drain();
      expect(transport.sentBatches, hasLength(1));
      final held = await _load(h, parent.intentId);
      expect(held.state, IntentState.changedAuthority);
      expect(held.state.needsAttention, isTrue);
      expect(held.idempotencyKey, parent.idempotencyKey);
      final heldChild = await _load(h, child.intentId);
      expect(heldChild.state, IntentState.pending);
      expect(heldChild.lastCode, intentDependencyBlockedCode);
      expect(await h.rowCount(), 2);
      // The hold is recorded once: later drains do not rewrite the held row.
      Future<int> childUpdatedAt() async => (await (h.db.select(
            h.db.offlineIntents,
          )..where((t) => t.intentId.equals(child.intentId)))
                  .getSingle())
              .updatedAt;
      final heldAt = await childUpdatedAt();
      h.now += 24 * _hour;
      await h.dispatcher.drain();
      expect(await childUpdatedAt(), heldAt);
      expect(transport.sentBatches, hasLength(1));

      // Whole batch: a 403 from the guard over the production Dio transport.
      final h2 = Harness();
      addTearDown(h2.db.close);
      final refused = await h2.attendance();
      final backend = _Backend([
        (_) => _json({'success': false, 'error': 'forbidden'}, 403),
      ]);
      final dispatcher = _dioDispatcher(h2, backend);
      await dispatcher.drain();
      h2.now += 24 * _hour;
      await dispatcher.drain();
      expect(backend.requests, hasLength(1));
      expect(await _state(h2, refused.intentId), IntentState.unauthorized);
      expect(await h2.rowCount(), 1);
    },
  );

  test(
    '$_req FR-011 NOT_PROVEN (production at-rest intent sealer pending the native custody ADR, so the harness fakes the sealer as well as HTTP and clock; server-issued effect set is backend authority): an indeterminate partial batch never becomes success: the '
    'committed item is never resent, the indeterminate one is resolved only '
    'by status and stays the same intent',
    () async {
      final statusAnswers = <IntentStatusAnswer>[
        const IntentStatusUnreadable(),
        const IntentStatusResolved(IntentState.committed),
      ];
      final transport = FakeTransport(
        onStatus: (_) => statusAnswers.removeAt(0),
      );
      final h = Harness(transport: transport);
      addTearDown(h.db.close);
      final first = await h.attendance(recordId: recordA);
      final second = await h.attendance(recordId: recordB);
      transport.onBatch = (intents) => IntentBatchDelivered([
            IntentItemOutcome(first.intentId, IntentState.committed),
            IntentItemOutcome(second.intentId, IntentState.indeterminate),
          ]);

      await h.dispatcher.drain();
      expect(await _state(h, first.intentId), IntentState.committed);
      expect(await _state(h, second.intentId), IntentState.indeterminate);

      // Status unreadable: still INDETERMINATE, not resent, not success.
      h.now += _hour;
      await h.dispatcher.drain();
      expect(await _state(h, second.intentId), IntentState.indeterminate);

      // Status COMMITTED: settled by the authenticated read alone.
      h.now += _hour;
      await h.dispatcher.drain();
      expect(await _state(h, second.intentId), IntentState.committed);

      expect(transport.sentBatches, hasLength(1));
      expect(transport.statusAsked, [second.intentId, second.intentId]);
      expect(await h.rowCount(), 2);
      final keys = {
        for (final i in (await h.store.load(partitionA)).intents)
          i.intentId: i.idempotencyKey,
      };
      expect(keys, {
        first.intentId: first.idempotencyKey,
        second.intentId: second.idempotencyKey,
      });
    },
  );

  test(
    '$_req FR-011 NOT_PROVEN (production at-rest intent sealer pending the native custody ADR, so the harness fakes the sealer as well as HTTP and clock; server-issued effect set is backend authority): dependency order: a dependency earlier in the same batch '
    'travels with its dependent; a merely pending dependency holds without '
    'attention; a dependency that is no longer loadable blocks',
    () async {
      // Same batch, parent first.
      final h = Harness();
      addTearDown(h.db.close);
      final parent = await h.attendance(recordId: recordB);
      final child = await h.attendance(dependencies: [parent.intentId]);
      await h.dispatcher.drain();
      expect(
        h.transport.sentBatches.single.map((w) => w['intent_id']),
        [parent.intentId, child.intentId],
      );

      // A pending (backed-off) parent holds the child, which keeps no
      // blocked code and is sent with its own identity once the parent
      // commits.
      final transport = FakeTransport();
      final p = Harness(transport: transport);
      addTearDown(p.db.close);
      final pendingParent = await p.attendance(recordId: recordB);
      transport.onBatch =
          (intents) => FakeTransport.replyAll(intents, IntentState.pending);
      await p.dispatcher.drain();
      final dependent = await p.attendance(
        dependencies: [pendingParent.intentId],
      );
      final plan = planIntentDispatch(
        (await p.store.load(partitionA)).intents,
        now: p.now,
        admitted: (_) => true,
      );
      expect(plan.send, isEmpty, reason: 'the parent is still backing off');
      expect(plan.blockedByDependency, isEmpty);
      transport.onBatch = FakeTransport.committedReply;
      p.now += 24 * _hour;
      await p.dispatcher.drain();
      expect(
        transport.sentBatches.last.map((w) => w['intent_id']),
        [pendingParent.intentId, dependent.intentId],
      );
      expect((await _load(p, dependent.intentId)).lastCode, isNull);
      expect(await _state(p, dependent.intentId), IntentState.committed);

      // A dependent held by its dependency still occupies its record: a
      // later edit of the same record never overtakes it.
      final q = Harness(transport: FakeTransport());
      addTearDown(q.db.close);
      q.transport.onBatch =
          (intents) => FakeTransport.replyAll(intents, IntentState.pending);
      final slowParent = await q.attendance(recordId: recordB);
      await q.dispatcher.drain();
      final heldEdit = await q.attendance(
        dependencies: [slowParent.intentId],
      );
      final laterEdit = await q.attendance(status: 'absent');
      final recordPlan = planIntentDispatch(
        (await q.store.load(partitionA)).intents,
        now: q.now,
        admitted: (_) => true,
      );
      expect(
        recordPlan.send.map((i) => i.intentId),
        isNot(contains(laterEdit.intentId)),
      );
      expect(
        recordPlan.send.map((i) => i.intentId),
        isNot(contains(heldEdit.intentId)),
      );

      // A dependency missing from the loaded set (for example locked after a
      // custody change) blocks the dependent; it is kept, not sent.
      final m = Harness();
      addTearDown(m.db.close);
      final lockedParent = await m.attendance(recordId: recordB);
      final orphan = await m.attendance(dependencies: [lockedParent.intentId]);
      final orphanPlan = planIntentDispatch(
        [await _load(m, orphan.intentId)],
        now: m.now,
        admitted: (_) => true,
      );
      expect(orphanPlan.send, isEmpty);
      expect(
        orphanPlan.blockedByDependency.map((i) => i.intentId),
        [orphan.intentId],
      );
    },
  );
}
