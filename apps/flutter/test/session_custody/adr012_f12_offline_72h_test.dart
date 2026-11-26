// ADR-012 F12 — 72-hour offline run.
//
// Falsifier: "Fake clock, no network. Fail if the app signs out or clears
// anything, if capture continues past lease expiry, if clock rollback extends
// the lease, or if any intent is not delivered on reconnect. With O10 built,
// also fail if an intent captured before a re-authentication of the same
// principal and scope is not delivered after the NestJS re-check; without
// O10, fail if any such intent exists and the profile does not count it in
// the RPO."
//
// Proved here against lib/: the no-sign-out / nothing-cleared / delivered-on-
// reconnect conditions, with a negative control showing the custody check
// does detect a clearing (an explicit provider rejection).
//
// NOT_PROVEN: the offline lease (none is issued or stored, so expiry and
// rollback cannot be exercised) and O10 (a typed intent records no capture
// generation and no RPO count exists).

import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart';

const _quarterHour = 15 * 60 * 1000;
const _eightHours = 8 * 60 * 60 * 1000;
const _hours72 = 72 * 60 * 60 * 1000;
const _day = 24 * 60 * 60 * 1000;

String _record(int n) =>
    '44444444-4444-4444-8444-${n.toString().padLeft(12, '0')}';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F12: 72 h on a fake clock with no network signs nothing out, '
      'clears nothing, and delivers every intent on reconnect', () async {
    final stack = CustodyStack(backend: backendUnreachable);
    final start = stack.now;
    var captured = 0;
    while (stack.now - start < _hours72) {
      if ((stack.now - start) % _eightHours == 0) {
        final intent = await stack.capture(recordId: _record(captured++));
        expect(intent.state, IntentState.queued);
      }
      await stack.dispatcher.drain();
      expect(
        stack.custodyIntact,
        isTrue,
        reason: 'custody changed at +${stack.now - start} ms',
      );
      expect(await stack.authority.accessTokenForTransport(), 'access-1');
      stack.now += _quarterHour;
    }
    expect(captured, 9);
    expect(stack.provider.requests, isEmpty);
    expect(stack.batchSends, greaterThan(0));
    final offline = await stack.intents();
    expect(offline.map((i) => i.state), everyElement(IntentState.queued));
    expect(offline.map((i) => i.attempts), everyElement(0));

    stack.backend.respond = batchReplying('COMMITTED');
    stack.now += _quarterHour;
    await stack.dispatcher.drain();
    final online = await stack.intents();
    expect(online, hasLength(captured));
    expect(online.map((i) => i.state), everyElement(IntentState.committed));
  });

  test(
      'ADR-012 F12: negative control — an explicit provider rejection does '
      'clear custody, so the custody check above can detect a sign-out',
      () async {
    final stack = CustodyStack(
      backend: backendUnauthorized,
      provider: (_) async =>
          jsonBody(400, {'error_code': 'refresh_token_not_found'}),
    );
    await stack.capture();
    expect(stack.custodyIntact, isTrue);
    await stack.dispatcher.drain();
    expect(stack.provider.requests, isNotEmpty);
    expect(stack.custodyIntact, isFalse);
  });

  test(
    'NOT_PROVEN ADR-012 F12: no offline capture lease is issued or stored, so '
    'capture past lease expiry and a clock rollback cannot be refused',
    () async {
      final stack = CustodyStack(backend: backendUnreachable);
      stack.now += 8 * _day;
      // ADR-012 section 6: capture past lease expiry fails closed. Fails today.
      await expectLater(stack.capture(), throwsA(anything));
      stack.now -= 30 * _day;
      await expectLater(stack.capture(recordId: _record(99)), throwsA(anything));
    },
    skip: 'ADR-012 F12 offline lease is absent from lib/: no lease is issued, '
        'stored or charged',
  );

  test(
    'NOT_PROVEN ADR-012 F12: O10 is not built and no profile RPO count exists, '
    'so an intent captured before a same-principal re-authentication is '
    're-bound on reconnect without the NestJS re-check',
    () async {
      final stack = CustodyStack(backend: backendUnreachable);
      await stack.capture();
      await stack.storage.write(
        key: nativeSessionPersistKey(),
        value: withSessionGeneration(adapterValue('new-refresh'), 'gen-b'),
      );
      stack.authority.adoptSession(session('teacher-a', 'access-2'));
      stack.backend.respond = batchReplying('COMMITTED');
      await stack.dispatcher.drain();
      // Without O10 the intent must be quarantined and counted, not re-bound.
      // Fails today: it commits under the new generation.
      expect(
        (await stack.intents()).single.state,
        isNot(IntentState.committed),
      );
    },
    skip: 'ADR-012 F12 O10 re-bind and RPO count are absent from lib/: typed '
        'intents record no capture generation',
  );
}
