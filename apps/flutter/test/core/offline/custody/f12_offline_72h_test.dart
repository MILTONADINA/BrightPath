// ADR-012 F12 — 72-hour offline run (feature 57 FR-024, INV-SEC-025).
//
// Fake clock, no network (and, separately, a reachable backend whose session
// refresh is down). Fails if the app signs out, clears anything, burns the
// retry budget into an attention state, or fails to deliver every intent on
// reconnect. The lease and O10 parts are NOT_PROVEN.

import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:flutter_test/flutter_test.dart';

import 'custody_stack.dart';

const _quarterHour = 15 * 60 * 1000;
const _hours72 = 72 * 60 * 60 * 1000;

String _record(int n) =>
    '44444444-4444-4444-8444-${n.toString().padLeft(12, '0')}';

/// Drains every 15 minutes for 72 hours, capturing one intent every 8 hours.
Future<int> _run72h(CustodyStack stack) async {
  final start = stack.now;
  var captured = 0;
  while (stack.now - start < _hours72) {
    if ((stack.now - start) % (8 * 60 * 60 * 1000) == 0) {
      await stack.capture(recordId: _record(captured++));
    }
    await stack.dispatcher.drain();
    stack.now += _quarterHour;
  }
  return captured;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'F12 BP-OFFLINE-REPAIR-001 INV-SEC-025 72 h with no network: no sign-out, nothing '
      'cleared, no budget burned, every intent delivered on reconnect',
      () async {
    final stack = CustodyStack(backend: backendUnreachable);
    final captured = await _run72h(stack);
    expect(captured, 9);
    expect(stack.custodyIntact, isTrue);
    expect(stack.provider.requests, isEmpty);
    final offline = await stack.intents();
    expect(offline, hasLength(captured));
    expect(offline.map((i) => i.state), everyElement(IntentState.queued));
    expect(offline.map((i) => i.attempts), everyElement(0));
    expect(offline.map((i) => i.lastCode), everyElement(isNull));

    stack.backend.respond = batchReplying('COMMITTED');
    stack.now += _quarterHour;
    await stack.dispatcher.drain();
    final online = await stack.intents();
    expect(online.map((i) => i.state), everyElement(IntentState.committed));
    expect(online.map((i) => i.intentId), offline.map((i) => i.intentId));
  });

  test(
      'F12 BP-OFFLINE-REPAIR-001 INV-SEC-025 72 h with the refresh endpoint down: no '
      'sign-out, nothing cleared, all delivered once refresh recovers',
      () async {
    final stack = CustodyStack(backend: backendUnauthorized);
    final captured = await _run72h(stack);
    expect(stack.provider.requests, isNotEmpty);
    expect(stack.custodyIntact, isTrue);
    final waiting = await stack.intents();
    expect(waiting, hasLength(captured));
    expect(waiting.map((i) => i.state), everyElement(IntentState.queued));
    expect(waiting.map((i) => i.attempts), everyElement(0));

    stack.provider.respond = providerRotates;
    stack.backend.respond = (options) async =>
        options.headers['Authorization'] == 'Bearer access-2'
            ? batchReplying('COMMITTED')(options)
            : jsonBody(401, {'code': 'AUTH.TOKEN.EXPIRED'});
    for (var i = 0; i < 2; i++) {
      stack.now += _quarterHour;
      await stack.dispatcher.drain();
    }
    final online = await stack.intents();
    expect(online.map((i) => i.state), everyElement(IntentState.committed));
  });

  test(
      'F12 NOT_PROVEN (backend-issued offline capture lease: NestJS issues '
      'none and IntentAuthor has no lease check, so capture past lease expiry '
      'and clock rollback are unbounded; O10 same-principal re-bind is '
      'undecided in code) — today capture is still accepted after 8 days',
      () async {
    final stack = CustodyStack(backend: backendUnreachable);
    stack.now += 8 * 24 * 60 * 60 * 1000;
    final late = await stack.capture();
    expect(late.state, IntentState.queued);
    // Clock rollback is not detected by capture either.
    stack.now -= 30 * 24 * 60 * 60 * 1000;
    final rolledBack = await stack.capture(recordId: _record(99));
    expect(rolledBack.state, IntentState.queued);
  });
}
