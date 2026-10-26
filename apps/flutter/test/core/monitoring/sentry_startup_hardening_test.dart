import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// Round-13 hardening of the Sentry channel (INV-SEC-042): native SDK paths,
/// malformed DSN, start-up ordering, pinned risky options, fail-closed hint.
SentryFlutterOptions _configured() {
  final options = SentryFlutterOptions();
  configureSentryOptions(
    options,
    dsn: 'https://k@o.ingest/1',
    environment: 'production',
    dropAll: false,
  );
  return options;
}

/// A hint whose attachment list cannot be cleared.
class _StuckHint extends Hint {
  final List<SentryAttachment> _stuck =
      List.unmodifiable([SentryAttachment.fromIntList([1], 'a.bin')]);

  @override
  List<SentryAttachment> get attachments => _stuck;
}

void main() {
  group('options pinned by the init wiring', () {
    test('native sessions, hang and watchdog events are off', () {
      // The SDK defaults are true; start from them to prove the override.
      final fresh = SentryFlutterOptions();
      expect(fresh.enableAutoSessionTracking, isTrue);
      final o = _configured();
      expect(o.enableAutoSessionTracking, isFalse);
      expect(o.enableAppHangTracking, isFalse);
      expect(o.enableWatchdogTerminationTracking, isFalse);
    });

    test('threads, failed requests, replay and profiling are off', () {
      final o = _configured();
      expect(o.attachThreads, isFalse);
      expect(o.captureFailedRequests, isFalse);
      final dynamic loose = o;
      expect(loose.experimental.replay.sessionSampleRate, 0.0);
      expect(loose.experimental.replay.onErrorSampleRate, 0.0);
      expect(loose.profilesSampleRate, isNull);
    });

    test('user interaction tracing is an explicit choice', () {
      // Interaction transactions carry only a scrubbed, route-safe name.
      expect(_configured().enableUserInteractionTracing, isTrue);
    });
  });

  group('startSentry failure and ordering', () {
    test('a throwing initializer (malformed DSN) still runs the app once',
        () async {
      final logs = <String>[];
      var runs = 0;
      final state = await startSentry(
        dsn: ' not a dsn',
        environment: 'production',
        appRunner: () => runs++,
        initializer: (cfg, {appRunner}) async =>
            throw const FormatException('secret-dsn-text'),
        log: logs.add,
      );
      expect(state, SentryInitState.disabledInitFailed);
      expect(runs, 1);
      expect(logs.last, contains('FormatException'));
      expect(logs.last, contains('DISABLED'));
      expect(logs.join(), isNot(contains('secret-dsn-text')));
    });

    test('a failure inside the app after start-up is not swallowed', () async {
      var runs = 0;
      await expectLater(
        startSentry(
          dsn: 'https://k@o/1',
          environment: 'production',
          appRunner: () {
            runs++;
            throw StateError('app');
          },
          initializer: (cfg, {appRunner}) async => appRunner?.call(),
          log: (_) {},
        ),
        throwsStateError,
      );
      expect(runs, 1);
    });

    test('onActive fires before the app runner', () async {
      final order = <String>[];
      await startSentry(
        dsn: 'https://k@o/1',
        environment: 'production',
        appRunner: () => order.add('app'),
        initializer: (cfg, {appRunner}) async => appRunner?.call(),
        onActive: () => order.add('active'),
        log: (_) {},
      );
      expect(order, ['active', 'app']);
    });

    test('SentryService is initialised while the app runner executes',
        () async {
      addTearDown(() => SentryService.initialisedForTest = false);
      bool? during;
      await SentryService.init(
        appRunner: () => during = SentryService.isInitialised,
        dsn: 'https://k@o.ingest/1',
        initializer: (cfg, {appRunner}) async => appRunner?.call(),
        log: (_) {},
      );
      expect(during, isTrue);
    });

    test('SentryService stays uninitialised after a failed init', () async {
      var ran = false;
      await SentryService.init(
        appRunner: () => ran = true,
        dsn: 'bad dsn',
        initializer: (cfg, {appRunner}) async => throw ArgumentError('x'),
        log: (_) {},
      );
      expect(ran, isTrue);
      expect(SentryService.lastInitState, SentryInitState.disabledInitFailed);
      expect(SentryService.isInitialised, isFalse);
    });
  });

  group('beforeSend fails closed on the hint', () {
    test('a hint whose attachments cannot be cleared drops the event',
        () async {
      final hint = _StuckHint();
      final out = await _configured().beforeSend!(SentryEvent(), hint);
      expect(out, isNull);
    });

    test('a normal hint is cleared and the event survives scrubbing',
        () async {
      final hint = Hint.withAttachment(
        SentryAttachment.fromIntList([1], 'a.bin'),
      );
      final out = await _configured().beforeSend!(SentryEvent(), hint);
      expect(hint.attachments, isEmpty);
      expect(out, isNotNull);
    });
  });
}
