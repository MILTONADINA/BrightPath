import 'package:brightpath/core/monitoring/crash_canary_denial.dart';
import 'package:brightpath/core/monitoring/crash_consent_queue.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// FR-005 / FR-011 (BP-ANALYTICS-EVENT-001, BP-CRASH-EVENT-001): withdrawal
/// stops capture at once, purges queued crash envelopes (zero replayed, also
/// when the device was offline) and never changes a business outcome.
SentryEnvelope _envelope() => SentryEnvelope.fromEvent(
      SentryEvent(eventId: SentryId.newId()),
      SdkVersion(name: 'sentry.dart', version: '8.14.2'),
      dsn: 'https://k@o.ingest/1',
    );

/// Inner transport that fails while [offline] and records what it sent.
class _FlakyTransport implements Transport {
  bool offline = false;
  final List<SentryEnvelope> sent = [];

  @override
  Future<SentryId?> send(SentryEnvelope envelope) async {
    if (offline) throw StateError('offline');
    sent.add(envelope);
    return SentryId.newId();
  }
}

/// Never read: the withdrawn gate returns before touching the transaction.
class _FakeTransaction extends Fake implements SentryTransaction {}

void main() {
  late CrashConsentQueue queue;
  late _FlakyTransport inner;
  late ConsentGatedTransport transport;
  late int closes;

  setUp(() {
    closes = 0;
    queue = CrashConsentQueue(close: () async => closes++, log: (_) {});
    inner = _FlakyTransport();
    transport = ConsentGatedTransport(inner, queue: queue);
  });

  test(
    'offline failures are held, then replayed while consent stands',
    () async {
      inner.offline = true;
      expect(await transport.send(_envelope()), isNull);
      expect(await transport.send(_envelope()), isNull);
      expect(queue.heldCount, 2);
      inner.offline = false;
      expect(await transport.replayHeld(), 2);
      expect(queue.heldCount, 0);
    },
  );

  test(
    'withdrawal while offline purges the queue: zero replayed on reconnect',
    () async {
      inner.offline = true;
      for (var i = 0; i < 3; i++) {
        await transport.send(_envelope());
      }
      expect(queue.heldCount, 3);

      expect(await queue.withdraw(), 3);
      expect(queue.heldCount, 0);
      expect(closes, 1);

      inner.offline = false;
      expect(await transport.replayHeld(), 0);
      expect(await transport.send(_envelope()), isNull);
      expect(inner.sent, isEmpty, reason: 'nothing may be replayed or sent');
      expect(queue.droppedTotal, 4);
    },
  );

  test(
    'after withdrawal beforeSend drops every new event and transaction',
    () async {
      final o = SentryFlutterOptions();
      applyCrashCollectionPolicy(o, queue: queue);
      final event = SentryEvent(
        eventId: SentryId.newId(),
        exceptions: [SentryException(type: 'StateError', value: '')],
      );
      expect(await o.beforeSend!(event, Hint()), isNotNull);
      await queue.withdraw();
      expect(await o.beforeSend!(event, Hint()), isNull);
      expect(
        await o.beforeSendTransaction!(_FakeTransaction(), Hint()),
        isNull,
      );
      expect(o.maxCacheItems, 0);
    },
  );

  test('the held queue is bounded; the oldest envelope drops first', () {
    final q = CrashConsentQueue(close: () async {}, log: (_) {}, maxHeld: 2);
    final a = _envelope(), b = _envelope(), c = _envelope();
    q
      ..hold(a)
      ..hold(b)
      ..hold(c);
    expect(q.takeReplay(), [b, c]);
    expect(q.droppedTotal, 1);
  });

  test(
    'withdrawal never changes the business outcome, even if close throws',
    () async {
      final failing = CrashConsentQueue(
        close: () async => throw StateError('provider outage'),
        log: (_) {},
      );
      Future<String> businessOperation() async {
        await failing.withdraw(); // e.g. the sign-out path
        return 'signed-out';
      }

      expect(await businessOperation(), 'signed-out');
      expect(await failing.withdraw(), 0, reason: 'idempotent');
      expect(failing.withdrawn, isTrue);
    },
  );

  test('a provider outage on send is absorbed, not thrown', () async {
    inner.offline = true;
    await expectLater(transport.send(_envelope()), completion(isNull));
  });
}
