import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// INV-SEC-035: telemetry privacy.
void main() {
  group('applySentryPrivacyOptions', () {
    test('disables screenshots, view hierarchy and default PII', () {
      final options = SentryFlutterOptions()
        ..attachScreenshot = true
        ..sendDefaultPii = true;
      applySentryPrivacyOptions(options);
      expect(options.attachScreenshot, isFalse);
      // ignore: experimental_member_use
      expect(options.attachViewHierarchy, isFalse);
      expect(options.sendDefaultPii, isFalse);
    });
  });

  group('scrubSentryEvent', () {
    final event = SentryEvent(
      user: SentryUser(
        id: 'opaque-1',
        email: 'parent@school.ke',
        username: 'jane',
        name: 'Jane Student',
        ipAddress: '10.0.0.1',
        data: {'tenant_id': 't1', 'roles': 'teacher', 'phone': '+254700'},
      ),
    );

    test('keeps only the opaque id and allow-listed triage data', () {
      final user = scrubSentryEvent(event).user!;
      expect(user.id, 'opaque-1');
      expect(user.email, isNull);
      expect(user.username, isNull);
      expect(user.name, isNull);
      expect(user.ipAddress, isNull);
      expect(user.data, {'tenant_id': 't1', 'roles': 'teacher'});
    });

    test('event without a user passes through', () {
      final bare = SentryEvent();
      expect(scrubSentryEvent(bare).user, isNull);
    });
  });

  group('filterSentryEvent', () {
    test('drops all events in debug/profile', () {
      expect(filterSentryEvent(SentryEvent(), dropAll: true), isNull);
    });

    test('drops connectivity noise and scrubs the rest', () {
      expect(
        filterSentryEvent(
          SentryEvent(throwable: Exception('SocketException: x')),
          dropAll: false,
        ),
        isNull,
      );
      final out = filterSentryEvent(
        SentryEvent(user: SentryUser(id: 'u', email: 'a@b.c')),
        dropAll: false,
      );
      expect(out!.user!.email, isNull);
      expect(out.user!.id, 'u');
    });
  });

  group('DSN-missing state', () {
    test('debug without DSN is disabledDebug', () {
      expect(
        resolveSentryInitState(dsn: '', isReleaseBuild: false),
        SentryInitState.disabledDebug,
      );
    });

    test('release without DSN is an explicit, logged state', () {
      final state = resolveSentryInitState(dsn: '', isReleaseBuild: true);
      expect(state, SentryInitState.disabledMissingDsnRelease);
      expect(sentryInitMessage(state), contains('DISABLED'));
    });

    test('DSN present is enabled in any build', () {
      for (final release in [true, false]) {
        expect(
          resolveSentryInitState(
            dsn: 'https://k@o.ingest/1',
            isReleaseBuild: release,
          ),
          SentryInitState.enabled,
        );
      }
    });
  });
}
