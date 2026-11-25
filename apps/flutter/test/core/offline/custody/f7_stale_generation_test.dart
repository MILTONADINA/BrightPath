// ADR-012 F7 — a stale session generation authorizes nothing
// (NATIVE-SESSION-AC-003).
//
// The typed-intent path still has no generation dimension: no session
// generation id reaches the authority, codec or refresher here (threat model
// G11), the OfflineIntents table has no generation column, and neither push
// wake-up nor the deep-link router checks one. The legacy queued-operation
// dispatch paths ARE generation-fenced (f7_dispatch_paths_test.dart, the
// WorkManager drain and the foreground dispatcher); what this file proves for
// typed intents is the (principal, tenant, school) partition fence, through
// the real dispatcher, transport, interceptor and Drift store.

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
      'F7 NOT_PROVEN for typed intents (interceptor owned by core slice; no '
      'session generation reaches NativeSessionAuthority / native_session_refresh '
      '(TM G11), no generation column on OfflineIntents (schema owned by '
      'lib/core/database), no generation check in push wake-up or the deep-link '
      'router) — today a same-principal re-login dispatches typed intents '
      'captured under the earlier session', () async {
    final stack = CustodyStack();
    final before = await stack.capture();
    // A re-login of the same principal and scope: new access token, same
    // partition. Nothing can tell the generations apart, so it is sent.
    stack.authority.adoptSession(session('teacher-a', 'access-relogin'));
    await stack.dispatcher.drain();
    final sent = stack.backend.to('/sync/intents/batch').single;
    expect(sent.headers['Authorization'], 'Bearer access-relogin');
    expect((sent.data as Map)['items'].single['intent_id'], before.intentId);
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
