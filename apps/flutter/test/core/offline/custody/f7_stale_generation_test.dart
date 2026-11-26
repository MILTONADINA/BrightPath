// ADR-012 F7 — a stale session generation authorizes nothing
// (NATIVE-SESSION-AC-003).
//
// Typed intents now carry the capture generation (stored locally beside the
// FR-013 tuple, never sent) and the dispatcher fences on it; the legacy
// queued-operation paths are fenced in f7_dispatch_paths_test.dart. This file
// proves, through the real dispatcher, transport, interceptor and Drift store,
// the (principal, tenant, school) partition fence and the generation fence.
// Push wake-up and deep-link generation checks are outside this slice.

import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:flutter_test/flutter_test.dart';

import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'F7 NATIVE-SESSION-AC-003 partial: after re-login as another principal '
      "the old principal's queued intent never dispatches", () async {
    final stack = CustodyStack();
    final oldIntent = await stack.capture();
    stack.active = partitionB;
    await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
    // The new principal's partition neither lists nor locks A's row.
    final asB = await stack.store.load(partitionB);
    expect(asB.intents, isEmpty);
    expect(asB.locked, isEmpty);
    stack.active = partitionOtherSchool;
    await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
    final retained = (await stack.intents(partitionA)).single;
    expect(retained.intentId, oldIntent.intentId);
    expect(retained.state, IntentState.queued);
  });

  test(
      'F7 NATIVE-SESSION-AC-003 partial: a session switch between claim and '
      'send delivers nothing and returns the intent to the queue', () async {
    final stack = CustodyStack();
    await stack.capture();
    final switching = _SwitchOnSecondRead(stack);
    final dispatcher = switching.dispatcher();
    await dispatcher.drain();
    expect(stack.batchSends, 0);
    final retained = (await stack.intents(partitionA)).single;
    expect(retained.state, IntentState.queued);
    expect(retained.attempts, 0);
  });

  test(
      'F7 control: a new access token in the same generation still '
      'dispatches the typed intent', () async {
    final stack = CustodyStack();
    final before = await stack.capture();
    stack.authority.adoptSession(session('teacher-a', 'access-relogin'));
    await stack.dispatcher.drain();
    final sent = stack.backend.to('/sync/intents/batch').single;
    expect(sent.headers['Authorization'], 'Bearer access-relogin');
    expect((sent.data as Map)['items'].single['intent_id'], before.intentId);
  });

  test(
      'F7: a same-principal re-login that changes the generation never '
      'dispatches the typed intent captured before it', () async {
    final stack = CustodyStack(storage: storageUnder('gen-A'));
    final before = await stack.capture();
    await stack.reLogin('gen-B');
    await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
    final kept = (await stack.intents()).single;
    expect(kept.intentId, before.intentId);
    expect(kept.state, IntentState.changedAuthority);
    expect(kept.captureGeneration, 'gen-A');
  });
}

/// Resolves partition A for planning, then another principal at send time.
class _SwitchOnSecondRead {
  _SwitchOnSecondRead(this.stack);
  final CustodyStack stack;
  int _reads = 0;

  IntentPartition? _resolve() => _reads++ == 0 ? partitionA : partitionB;

  /// The real dispatcher on the real store/transport, whose session changes
  /// between planning and sending.
  IntentDispatcher dispatcher() => stack.dispatcherWith(_resolve);
}
