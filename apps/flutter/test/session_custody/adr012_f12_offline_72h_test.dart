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
// Every test here drives a fake clock through days of offline time, so the
// whole file carries an explicit generous timeout: a loaded host must not
// turn a slow run into a false failure.
//
// Proved here against lib/: the no-sign-out / nothing-cleared / delivered-on-
// reconnect conditions under a server-issued capture lease, with a negative
// control showing the custody check does detect a clearing (an explicit
// provider rejection); capture refused at lease expiry, after a clock
// rollback (which stays locked when the clock runs forward again), with no
// lease, and with a lease of another generation; and both O10 branches: the
// default (denied) quarantines and counts the stale intent in the RPO, the
// enabled branch re-binds and delivers it only through the NestJS re-check,
// and never across principals.
@Timeout(Duration(minutes: 10))
library;

import 'package:brightpath/core/offline/intent/intent_bind_lease.dart';
import 'package:brightpath/core/offline/intent/intent_capture_lease.dart';
import 'package:brightpath/core/offline/intent/intent_generation_fence.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart';
import '../core/offline/intent/intent_test_support.dart';

const _quarterHour = 15 * 60 * 1000;
const _eightHours = 8 * 60 * 60 * 1000;
const _hours72 = 72 * 60 * 60 * 1000;
const _day = 24 * 60 * 60 * 1000;

/// The lease length is the server's; seven days stands in for the profile's
/// measured value (ADR-012 O3: "a lease measured in days").
const _leaseDays = 7;

String _record(int n) =>
    '44444444-4444-4444-8444-${n.toString().padLeft(12, '0')}';

/// A stack under gen-A whose capture lease is charged on the fake clock.
(CustodyStack, IntentCaptureLease) _leased({
  IntentGenerationRebind rebind = IntentGenerationRebind.denied,
}) {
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
    rebind: rebind,
  );
  return (stack, lease);
}

/// What a successful bind would hand over: a lease scoped to [generation].
Future<void> _bind(
  CustodyStack stack,
  IntentCaptureLease lease, {
  String generation = 'gen-A',
  IntentPartition? partition,
}) {
  final at = DateTime.fromMillisecondsSinceEpoch(stack.now, isUtc: true);
  return lease.observe(
    partition: partition ?? partitionA,
    generation: generation,
    lease: LeaseSummary(
      leaseId: 'lease-$generation-${stack.now}',
      state: LeaseState.active,
      issuedAt: at,
      expiresAt: at.add(const Duration(days: _leaseDays)),
      token: null,
    ),
    serverObservedAt: at,
  );
}

Matcher _refusedFor(String reason) => throwsA(
      isA<IntentRefusal>()
          .having(
            (r) => r.reason,
            'reason',
            IntentRefusalReason.captureLeaseUnavailable,
          )
          .having((r) => r.detail, 'detail', reason),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F12: 72 h on a fake clock with no network signs nothing out, '
      'clears nothing, and delivers every intent on reconnect', () async {
    final (stack, lease) = _leased();
    await _bind(stack, lease);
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
      'ADR-012 F12: capture stops at lease expiry and stores nothing; a live '
      'renewal admits it again', () async {
    final (stack, lease) = _leased();
    await _bind(stack, lease);
    stack.now += (_leaseDays - 1) * _day;
    await stack.capture(); // Control: inside the lease.
    stack.now += 2 * _day;
    await expectLater(
      stack.capture(recordId: _record(1)),
      _refusedFor('LEASE_EXPIRED'),
    );
    expect(await stack.intents(), hasLength(1));
    expect(stack.custodyIntact, isTrue);
    await _bind(stack, lease);
    await stack.capture(recordId: _record(2));
    expect(await stack.intents(), hasLength(2));
  });

  test(
      'ADR-012 F12: the lease a NestJS bind response carries is the one '
      'charged — 72 h offline inside it, refused past its server expiry',
      () async {
    final (stack, lease) = _leased();
    final at = DateTime.fromMillisecondsSinceEpoch(stack.now, isUtc: true);
    final reason = await observeBindCaptureLease(
      lease: lease,
      bindData: {
        'sessionId': 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
        'revocationCapability': 'opaque',
        'captureLease': {
          'leaseId': '99999999-9999-4999-8999-999999999999',
          'state': 'active',
          'principalId': partitionA.principalId,
          'tenantId': partitionA.tenantId,
          'schoolId': partitionA.schoolId,
          'generation': 'gen-A',
          'issuedAt': at.toIso8601String(),
          'expiresAt': at.add(const Duration(days: 4)).toIso8601String(),
        },
      },
      partition: partitionA,
      generation: 'gen-A',
    );
    expect(reason, isNull);
    stack.now += _hours72;
    await stack.capture();
    expect(stack.custodyIntact, isTrue);
    stack.now += 2 * _day;
    await expectLater(
      stack.capture(recordId: _record(1)),
      _refusedFor('LEASE_EXPIRED'),
    );
    expect(await stack.intents(), hasLength(1));
  });

  test(
      'ADR-012 F12: a clock rollback does not extend the lease — capture is '
      'refused, and stays refused when the clock runs forward again', () async {
    final (stack, lease) = _leased();
    await _bind(stack, lease);
    stack.now += 6 * _day;
    await stack.capture();
    stack.now -= 4 * _day;
    await expectLater(
      stack.capture(recordId: _record(1)),
      _refusedFor('CLOCK_ROLLBACK'),
    );
    stack.now += _day;
    await expectLater(
      stack.capture(recordId: _record(2)),
      _refusedFor('CLOCK_ROLLBACK'),
    );
    expect(await stack.intents(), hasLength(1));
  });

  test(
      'ADR-012 F12: with no lease, or a lease of an earlier generation, '
      'capture is refused (deny by default)', () async {
    final (stack, lease) = _leased();
    await expectLater(stack.capture(), _refusedFor(captureLeaseMissing));
    await _bind(stack, lease);
    await stack.reLogin('gen-B');
    await expectLater(
      stack.capture(),
      _refusedFor(captureLeaseGenerationStale),
    );
    expect(await stack.intents(), isEmpty);
    await _bind(stack, lease, generation: 'gen-B');
    expect((await stack.capture()).captureGeneration, 'gen-B');
  });

  test(
      'ADR-012 F12 without O10 (default): an intent captured before a '
      'same-principal re-authentication is not sent, is retained and is '
      'counted in the RPO', () async {
    final (stack, lease) = _leased();
    await _bind(stack, lease);
    await stack.capture();
    await stack.reLogin('gen-B');
    stack.backend.respond = batchReplying('COMMITTED');
    final report = await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
    final kept = (await stack.intents()).single;
    expect(kept.state, isNot(IntentState.committed));
    expect(kept.lastCode, intentStaleGenerationCode);
    expect(report.staleUndeliverable, 1);
    expect(await stack.store.staleGenerationCount(partitionA), 1);
  });

  test(
      'ADR-012 F12 with O10: the same intent is re-bound and delivered after '
      'the NestJS re-check, and is no longer counted', () async {
    final (stack, lease) = _leased(
      rebind: IntentGenerationRebind.samePrincipalAndScope,
    );
    await _bind(stack, lease);
    final captured = await stack.capture();
    await stack.reLogin('gen-B');
    stack.backend.respond = batchReplying('COMMITTED');
    final report = await stack.dispatcher.drain();
    expect(stack.batchSends, 1);
    final sent = stack.backend.to('/sync/intents/batch').single;
    expect(sent.headers['Authorization'], 'Bearer access-2');
    final delivered = (await stack.intents()).single;
    expect(delivered.intentId, captured.intentId);
    expect(delivered.idempotencyKey, captured.idempotencyKey);
    expect(delivered.state, IntentState.committed);
    expect(delivered.captureGeneration, 'gen-B');
    expect(report.staleUndeliverable, 0);
  });

  test(
      'ADR-012 F12 with O10: the re-bind grants nothing — a NestJS re-check '
      'refusal is recorded, never treated as delivered', () async {
    final (stack, lease) = _leased(
      rebind: IntentGenerationRebind.samePrincipalAndScope,
    );
    await _bind(stack, lease);
    await stack.capture();
    await stack.reLogin('gen-B');
    stack.backend.respond = batchReplying('UNAUTHORIZED');
    await stack.dispatcher.drain();
    expect(stack.batchSends, 1);
    expect((await stack.intents()).single.state, IntentState.unauthorized);
  });

  test(
      'ADR-012 F12 with O10: never across principals — another principal '
      'signing in sends nothing of the first principal', () async {
    final (stack, lease) = _leased(
      rebind: IntentGenerationRebind.samePrincipalAndScope,
    );
    await _bind(stack, lease);
    await stack.capture();
    await stack.reLogin('gen-B', owner: 'teacher-b');
    stack.active = partitionB;
    stack.backend.respond = batchReplying('COMMITTED');
    await stack.dispatcher.drain();
    expect(stack.batchSends, 0);
    final kept = (await stack.intents(partitionA)).single;
    expect(kept.state, IntentState.queued);
    expect(kept.captureGeneration, 'gen-A');
  });
}
