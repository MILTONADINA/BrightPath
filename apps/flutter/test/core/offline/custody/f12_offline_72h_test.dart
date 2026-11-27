// ADR-012 F12 — 72-hour offline run (ADR-012 section 6, feature 57 FR-024,
// INV-SEC-025).
//
// Fake clock, no network. Two runs: the provider unreachable, and a reachable
// backend whose session refresh answers 503. Fails if the app signs out or
// clears anything at any point of the run, if a capture is lost or locked, or
// if any queued intent is not delivered on reconnect.
//
// The lease and O10 clauses: a wired IntentCaptureLease refuses capture past
// expiry and after a clock rollback, and without O10 an intent captured
// before a same-principal re-authentication is quarantined and counted in the
// RPO instead of being delivered. The full set, including O10 enabled, is in
// test/session_custody/adr012_f12_offline_72h_test.dart.
//
// The 72-hour runs step a fake clock through thousands of drains, so the file
// carries an explicit generous timeout: a loaded host must not turn a slow
// run into a false failure.
@Timeout(Duration(minutes: 10))
library;

import 'package:brightpath/core/offline/intent/intent_capture_lease.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:flutter_test/flutter_test.dart';

import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

const _quarterHour = 15 * 60 * 1000;
const _eightHours = 8 * 60 * 60 * 1000;
const _hours72 = 72 * 60 * 60 * 1000;

String _record(int n) =>
    '44444444-4444-4444-8444-${n.toString().padLeft(12, '0')}';

/// Drains every 15 minutes for 72 hours, capturing one intent every 8 hours.
/// After every step it checks that the credential entry and the sync fence are
/// exactly as seeded and that the authority still holds its access token, so a
/// step that signed out or cleared anything fails where it happened rather than
/// only at the end of the run.
Future<int> _run72h(CustodyStack stack) async {
  final start = stack.now;
  var captured = 0;
  while (stack.now - start < _hours72) {
    if ((stack.now - start) % _eightHours == 0) {
      final intent = await stack.capture(recordId: _record(captured++));
      expect(intent.state, IntentState.queued);
      expect(await stack.authority.accessTokenForTransport(), 'access-1');
    }
    await stack.dispatcher.drain();
    expect(
      stack.custodyIntact,
      isTrue,
      reason: 'custody changed at +${stack.now - start} ms of the run',
    );
    stack.now += _quarterHour;
  }
  return captured;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'F12 ADR-012-S6 BP-OFFLINE-REPAIR-001 INV-SEC-025 72 h with no network: no sign-out, nothing '
      'cleared, no budget burned, every intent delivered on reconnect',
      () async {
    final stack = CustodyStack(backend: backendUnreachable);
    final start = stack.now;
    final captured = await _run72h(stack);

    expect(stack.now - start, _hours72);
    expect(captured, 9);
    // The run was genuinely offline and genuinely tried to send.
    expect(stack.provider.requests, isEmpty);
    expect(stack.batchSends, greaterThan(0));

    final offline = await stack.intents();
    expect(offline, hasLength(captured));
    expect(offline.map((i) => i.state), everyElement(IntentState.queued));
    expect(offline.map((i) => i.attempts), everyElement(0));
    expect(offline.map((i) => i.lastCode), everyElement(isNull));
    // Every sealed payload still opens: the outage cleared no stored work.
    expect(offline.map((i) => i.payload), everyElement(isNotEmpty));

    stack.backend.respond = batchReplying('COMMITTED');
    stack.now += _quarterHour;
    await stack.dispatcher.drain();
    final online = await stack.intents();
    expect(online.map((i) => i.state), everyElement(IntentState.committed));
    expect(online.map((i) => i.intentId), offline.map((i) => i.intentId));
    expect(stack.batchSends, greaterThan(1));
  });

  test(
      'F12 ADR-012-S6 BP-OFFLINE-REPAIR-001 INV-SEC-025 72 h with the refresh endpoint down: no '
      'sign-out, nothing cleared, all delivered once refresh recovers',
      () async {
    final stack = CustodyStack(backend: backendUnauthorized);
    final captured = await _run72h(stack);

    expect(stack.provider.requests, isNotEmpty);
    final waiting = await stack.intents();
    expect(waiting, hasLength(captured));
    expect(waiting.map((i) => i.state), everyElement(IntentState.queued));
    expect(waiting.map((i) => i.attempts), everyElement(0));
    expect(waiting.map((i) => i.lastCode), everyElement(isNull));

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
    expect(online.map((i) => i.intentId), waiting.map((i) => i.intentId));
    expect(await stack.authority.accessTokenForTransport(), 'access-2');
  });

  test(
      'F12 lease: capture is refused after 8 days offline on a 7-day lease, '
      'and after a 30-day clock rollback', () async {
    late final CustodyStack stack;
    final lease = IntentCaptureLease(
      store: MemoryCaptureLeaseStore(),
      wallClock: () =>
          DateTime.fromMillisecondsSinceEpoch(stack.now, isUtc: true),
    );
    stack = CustodyStack(
      backend: backendUnreachable,
      storage: storageUnder('gen-A'),
      captureLease: lease,
    );
    final at = DateTime.fromMillisecondsSinceEpoch(stack.now, isUtc: true);
    await lease.observe(
      partition: partitionA,
      generation: 'gen-A',
      lease: LeaseSummary(
        leaseId: 'lease-1',
        state: LeaseState.active,
        issuedAt: at,
        expiresAt: at.add(const Duration(days: 7)),
        token: null,
      ),
      serverObservedAt: at,
    );
    expect((await stack.capture()).state, IntentState.queued);

    stack.now += 8 * 24 * 60 * 60 * 1000;
    await expectLater(
      stack.capture(recordId: _record(98)),
      throwsA(isA<IntentRefusal>()),
    );
    stack.now -= 30 * 24 * 60 * 60 * 1000;
    await expectLater(
      stack.capture(recordId: _record(99)),
      throwsA(isA<IntentRefusal>()),
    );
    expect(await stack.intents(), hasLength(1));
  });

  test(
      'F12 without O10: an intent captured before a re-authentication of the '
      'same principal and scope is quarantined and counted in the RPO, not '
      'delivered under the new generation', () async {
    final stack = CustodyStack(
      backend: backendUnreachable,
      storage: storageUnder('gen-A'),
    );
    final captured = await stack.capture();
    await stack.reLogin('gen-b');
    stack.backend.respond = batchReplying('COMMITTED');
    await stack.dispatcher.drain();

    final after = await stack.intents();
    expect(after.single.intentId, captured.intentId);
    expect(after.single.state, isNot(IntentState.committed));
    expect(after.single.lastCode, intentStaleGenerationCode);
    expect(await stack.store.staleGenerationCount(partitionA), 1);
    expect(stack.batchSends, 0);
  });
}
