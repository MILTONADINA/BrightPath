import 'package:brightpath/core/monitoring/crash_inventory_gate.dart';
import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// Round-13 hardening of the Sentry channel (INV-SEC-045): native SDK paths,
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
  final List<SentryAttachment> _stuck = List.unmodifiable([
    SentryAttachment.fromIntList([1], 'a.bin'),
  ]);

  @override
  List<SentryAttachment> get attachments => _stuck;
}

/// Stands in for an SDK that no longer has some members: records every
/// assignment and throws NoSuchMethodError for the names in [missing].
class _LooseOptions {
  _LooseOptions(this.missing);
  final Set<String> missing;
  final List<String> assigned = [];

  @override
  dynamic noSuchMethod(Invocation invocation) {
    if (invocation.isGetter) return this;
    final name = invocation.memberName.toString();
    final member = RegExp(r'"(.*)="').firstMatch(name)!.group(1)!;
    if (missing.contains(member)) {
      throw NoSuchMethodError.withInvocation(this, invocation);
    }
    assigned.add(member);
    return null;
  }
}

void main() {
  group('pins are proven from a flipped starting value', () {
    test('threads, view hierarchy and replay rates are switched off', () {
      final o = SentryFlutterOptions()
        ..attachThreads = true
        ..attachViewHierarchy = true;
      o.replay
        ..sessionSampleRate = 1.0
        ..onErrorSampleRate = 1.0;
      applySentryPrivacyOptions(o);
      expect(o.attachThreads, isFalse);
      expect(o.attachViewHierarchy, isFalse);
      expect(o.replay.sessionSampleRate, 0.0);
      expect(o.replay.onErrorSampleRate, 0.0);
    });

    test('profiling cannot be enabled: 10.x removed the option', () {
      // 10.0 removed SDK profiling, so there is no rate left to pin; the
      // privacy property is that no such member exists (INV-SEC-045).
      final dynamic loose = SentryFlutterOptions();
      expect(() => loose.profilesSampleRate = 1.0, throwsNoSuchMethodError);
    });

    test('a member removed by the SDK does not skip the others', () {
      final fake = _LooseOptions({'attachViewHierarchy'});
      applySentryPrivacyOptions(SentryFlutterOptions(), looseOptions: fake);
      expect(fake.assigned, [
        'sessionSampleRate',
        'onErrorSampleRate',
      ]);
    });

    test('a removed replay member skips only itself', () {
      final fake = _LooseOptions({'sessionSampleRate'});
      applySentryPrivacyOptions(SentryFlutterOptions(), looseOptions: fake);
      expect(fake.assigned, [
        'attachViewHierarchy',
        'onErrorSampleRate',
      ]);
    });

    test('SDK debug logging is never on in a release build', () {
      SentryFlutterOptions build(bool release, String env) {
        final o = SentryFlutterOptions();
        configureSentryOptions(
          o,
          dsn: 'https://k@o.ingest/1',
          environment: env,
          dropAll: false,
          releaseMode: release,
        );
        return o;
      }

      expect(build(true, 'development').debug, isFalse);
      expect(build(false, 'development').debug, isTrue);
      expect(build(false, 'production').debug, isFalse);
    });
  });

  group('startSentry edges', () {
    test('a throwing onActive still starts the app once', () async {
      final logs = <String>[];
      var runs = 0;
      final state = await startSentry(
        crash: CrashInventoryAdmission.admittedForTest,
        dsn: 'https://k@o/1',
        environment: 'production',
        appRunner: () => runs++,
        initializer: (cfg, {appRunner}) async => appRunner?.call(),
        onActive: () => throw StateError('secret-active-text'),
        log: logs.add,
      );
      expect(state, SentryInitState.enabled);
      expect(runs, 1);
      expect(logs.join(), contains('StateError'));
      expect(logs.join(), isNot(contains('secret-active-text')));
    });

    test('an SDK error after the app started is rethrown, app not re-run',
        () async {
      var runs = 0;
      await expectLater(
        startSentry(
          crash: CrashInventoryAdmission.admittedForTest,
          dsn: 'https://k@o/1',
          environment: 'production',
          appRunner: () => runs++,
          initializer: (cfg, {appRunner}) async {
            await appRunner?.call();
            throw StateError('sdk');
          },
          log: (_) {},
        ),
        throwsStateError,
      );
      expect(runs, 1);
    });

    test('a second appRunner call from the SDK does not rerun the app',
        () async {
      var runs = 0;
      var active = 0;
      await startSentry(
        crash: CrashInventoryAdmission.admittedForTest,
        dsn: 'https://k@o/1',
        environment: 'production',
        appRunner: () => runs++,
        initializer: (cfg, {appRunner}) async {
          await appRunner?.call();
          await appRunner?.call();
        },
        onActive: () => active++,
        log: (_) {},
      );
      expect(runs, 1);
      expect(active, 1);
    });
  });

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
      expect(o.replay.sessionSampleRate, 0.0);
      expect(o.replay.onErrorSampleRate, 0.0);
      final dynamic loose = o;
      expect(() => loose.profilesSampleRate = 1.0, throwsNoSuchMethodError);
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
        crash: CrashInventoryAdmission.admittedForTest,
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
          crash: CrashInventoryAdmission.admittedForTest,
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
        crash: CrashInventoryAdmission.admittedForTest,
        dsn: 'https://k@o/1',
        environment: 'production',
        appRunner: () => order.add('app'),
        initializer: (cfg, {appRunner}) async => appRunner?.call(),
        onActive: () => order.add('active'),
        log: (_) {},
      );
      expect(order, ['active', 'app']);
    });

    test('SentryService stays disabled in the app runner without an inventory',
        () async {
      addTearDown(() => SentryService.initialisedForTest = false);
      bool? during;
      await SentryService.init(
        appRunner: () => during = SentryService.isInitialised,
        dsn: 'https://k@o.ingest/1',
        initializer: (cfg, {appRunner}) async => appRunner?.call(),
        log: (_) {},
      );
      expect(during, isFalse);
      expect(
        SentryService.lastInitState,
        SentryInitState.disabledCrashInventory,
      );
    });

    test('SentryService refuses SDK init without a crash inventory', () async {
      var ran = false;
      var initializations = 0;
      await SentryService.init(
        appRunner: () => ran = true,
        dsn: 'bad dsn',
        initializer: (cfg, {appRunner}) async {
          initializations++;
          throw ArgumentError('x');
        },
        log: (_) {},
      );
      expect(ran, isTrue);
      expect(initializations, 0);
      expect(
        SentryService.lastInitState,
        SentryInitState.disabledCrashInventory,
      );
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

    test('a normal hint is cleared and the event survives scrubbing', () async {
      final hint = Hint.withAttachment(
        SentryAttachment.fromIntList([1], 'a.bin'),
      );
      final out = await _configured().beforeSend!(SentryEvent(), hint);
      expect(hint.attachments, isEmpty);
      expect(out, isNotNull);
    });
  });
}
