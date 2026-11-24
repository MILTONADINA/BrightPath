// ADR-012 F12 — 72-hour offline run (ADR-012 section 6, feature 57 FR-024,
// INV-SEC-025).
//
// Fake clock, no network. Two runs: the provider unreachable, and a reachable
// backend whose session refresh answers 503. Fails if the app signs out or
// clears anything at any point of the run, if a capture is lost or locked, or
// if any queued intent is not delivered on reconnect.
//
// The lease and O10 clauses are NOT_PROVEN: NestJS issues no offline lease and
// nothing charges one, and a typed intent records no capture generation or RPO
// count, so neither lease expiry nor clock rollback nor an O10 re-bind can be
// exercised.

import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:flutter_test/flutter_test.dart';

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
      'F12 NOT_PROVEN (offline capture lease: ADR-012 section 6 says NestJS '
      'issues a lease at bind that is charged on read and fails closed on '
      'clock rollback; no lease is issued or stored, so neither boundary '
      'exists to falsify) — today capture is still accepted after 8 days '
      'offline and after a 30-day clock rollback', () async {
    final stack = CustodyStack(backend: backendUnreachable);
    final storedColumns =
        stack.db.offlineIntents.$columns.map((c) => c.name).toList();
    expect(
      storedColumns.where((name) => name.contains('lease')),
      isEmpty,
      reason: 'no stored lease for capture to expire against',
    );

    stack.now += 8 * 24 * 60 * 60 * 1000;
    final late = await stack.capture();
    expect(late.state, IntentState.queued);

    // Clock rollback is not detected by capture either, so it cannot extend a
    // lease that does not exist.
    stack.now -= 30 * 24 * 60 * 60 * 1000;
    final rolledBack = await stack.capture(recordId: _record(99));
    expect(rolledBack.state, IntentState.queued);
  });

  test(
      'F12 NOT_PROVEN (O10: a typed intent records no capture generation and '
      'no profile RPO count, so an intent captured before a re-authentication '
      'of the same principal and scope is re-bound on reconnect instead of '
      'being quarantined and counted, and the NestJS re-check the clause '
      'requires is not called) — today a new generation still delivers it',
      () async {
    final stack = CustodyStack(backend: backendUnreachable);
    final captured = await stack.capture();
    expect(
      stack.db.offlineIntents.$columns
          .map((c) => c.name)
          .where((name) => name.contains('generation')),
      isEmpty,
      reason: 'a generation change cannot be detected at dispatch',
    );

    // The same principal and scope sign in again: the custody entry carries a
    // new generation and the authority a new access token.
    await stack.storage.write(
      key: nativeSessionPersistKey(),
      value: withSessionGeneration(adapterValue('new-refresh'), 'gen-b'),
    );
    stack.authority.adoptSession(session('teacher-a', 'access-2'));
    stack.backend.respond = batchReplying('COMMITTED');
    await stack.dispatcher.drain();

    final after = await stack.intents();
    expect(after.single.intentId, captured.intentId);
    expect(after.single.state, IntentState.committed);
  });
}
