import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';
import 'package:brightpath/core/monitoring/error_handlers.dart';
import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';

/// INV-SEC-042: the global error handlers never write exception text to the
/// device log in release builds, and the real release-mode defaults of
/// startSentry hold. Run the second group in release with
/// `flutter test --dart-define=dart.vm.product=true`.
const _secret = 'student Jane Doe 0712345678';

void main() {
  group('flutterErrorHandler', () {
    test('release logs the type only and does not present', () {
      final logs = <String>[];
      var presented = 0;
      Object? captured;
      final handler = flutterErrorHandler(
        releaseMode: true,
        log: logs.add,
        present: (_) => presented++,
        capture: (e, _) => captured = e,
      );
      handler(const FlutterErrorDetails(exception: FormatException(_secret)));
      expect(logs.join(), isNot(contains('Jane')));
      expect(logs.join(), contains('FormatException'));
      expect(presented, 0);
      expect(captured, isA<FormatException>());
    });

    test('debug presents the full error', () {
      var presented = 0;
      flutterErrorHandler(
        releaseMode: false,
        log: (_) {},
        present: (_) => presented++,
        capture: (_, __) {},
      )(const FlutterErrorDetails(exception: FormatException(_secret)));
      expect(presented, 1);
    });
  });

  group('platformErrorHandler', () {
    test('never logs exception text, in any mode', () {
      for (final release in [true, false]) {
        final logs = <String>[];
        final handled = platformErrorHandler(
          releaseMode: release,
          log: logs.add,
          capture: (_, __) {},
        )(StateError(_secret), StackTrace.current);
        expect(handled, isTrue);
        expect(
          logs.join(),
          isNot(contains('Jane')),
          reason: 'release=$release',
        );
        expect(logs.join(), contains('StateError'));
      }
    });

    test('release omits the stack trace', () {
      final logs = <String>[];
      platformErrorHandler(
        releaseMode: true,
        log: logs.add,
        capture: (_, __) {},
      )(StateError('x'), StackTrace.current);
      expect(logs.join(), isNot(contains('error_handlers_test')));
    });
  });

  group('startSentry build-mode defaults', () {
    test('defaults follow the real build mode', () async {
      // Missing DSN: state and log line.
      final logs = <String>[];
      final state = await startSentry(
        dsn: '',
        environment: 'production',
        appRunner: () {},
        initializer: (c, {appRunner}) async {},
        log: logs.add,
      );
      expect(
        state,
        kReleaseMode
            ? SentryInitState.disabledMissingDsnRelease
            : SentryInitState.disabledDebug,
      );
      expect(
        logs.join(),
        kReleaseMode ? contains('DISABLED') : contains('disabled'),
      );

      // DSN present: dropAll default is on in debug/profile, off in release.
      final options = SentryFlutterOptions();
      await startSentry(
        dsn: 'https://k@o.ingest/1',
        environment: 'production',
        appRunner: () {},
        initializer: (c, {appRunner}) async => c(options),
        log: (_) {},
      );
      final sent = options.beforeSend!(SentryEvent(), Hint());
      expect(await Future.value(sent) == null, !kReleaseMode);
    });
  });
}
