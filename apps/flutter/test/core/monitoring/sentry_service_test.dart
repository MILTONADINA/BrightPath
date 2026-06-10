import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/monitoring/sentry_service.dart';

/// SentryService tests.
///
/// The real Sentry SDK requires a live DSN and platform channels that are
/// unavailable in a headless test runner.  We therefore test the observable
/// behaviour of SentryService that does NOT require Sentry to be initialised:
///   - isInitialised returns false before init (no DSN in test mode)
///   - all convenience methods degrade gracefully when uninitialised
///   - navigatorObserver returns a non-null observer in all code paths
void main() {
  group('SentryService — uninitialised (no DSN)', () {
    test('isInitialised is false when no DSN is configured', () {
      // In test mode SENTRY_DSN is never set via --dart-define, so
      // SentryService never calls SentryFlutter.init.
      expect(SentryService.isInitialised, isFalse);
    });

    test('captureException completes without throwing when uninitialised',
        () async {
      await expectLater(
        SentryService.captureException(Exception('test error')),
        completes,
      );
    });

    test('captureException with stackTrace completes without throwing',
        () async {
      await expectLater(
        SentryService.captureException(
          Exception('stack error'),
          stackTrace: StackTrace.current,
        ),
        completes,
      );
    });

    test('captureException with extras completes without throwing', () async {
      await expectLater(
        SentryService.captureException(
          Exception('extras error'),
          extras: {'key': 'value', 'count': 42},
        ),
        completes,
      );
    });

    test('captureException with screenName completes without throwing',
        () async {
      await expectLater(
        SentryService.captureException(
          Exception('screen error'),
          screenName: 'login_screen',
        ),
        completes,
      );
    });

    test('captureMessage completes without throwing when uninitialised',
        () async {
      await expectLater(
        SentryService.captureMessage('info message'),
        completes,
      );
    });

    test('captureMessage with extras completes without throwing', () async {
      await expectLater(
        SentryService.captureMessage(
          'warning message',
          extras: {'tenant': 'school-001'},
        ),
        completes,
      );
    });

    test('addBreadcrumb is a no-op when uninitialised — does not throw', () {
      expect(
        () => SentryService.addBreadcrumb(message: 'user tapped button'),
        returnsNormally,
      );
    });

    test('addBreadcrumb with category and data does not throw', () {
      expect(
        () => SentryService.addBreadcrumb(
          message: 'navigation',
          category: 'ui',
          data: {'route': '/grades'},
        ),
        returnsNormally,
      );
    });

    test('setUser is a no-op when uninitialised — does not throw', () {
      expect(
        () => SentryService.setUser(id: 'u1', email: 'test@school.ke'),
        returnsNormally,
      );
    });

    test('setUser with tenant and roles is a no-op when uninitialised', () {
      expect(
        () => SentryService.setUser(
          id: 'u1',
          email: 'test@school.ke',
          tenantId: 'tenant-1',
          roles: ['teacher', 'school_admin'],
        ),
        returnsNormally,
      );
    });

    test('setUser(null) is a no-op when uninitialised — does not throw', () {
      expect(
        () => SentryService.setUser(),
        returnsNormally,
      );
    });

    test('navigatorObserver returns a non-null observer', () {
      final observer = SentryService.navigatorObserver;
      expect(observer, isNotNull);
    });

    test('navigatorObserver is consistent across calls', () {
      // Each call constructs a fresh observer (no-op in test mode); both
      // must be non-null.
      final a = SentryService.navigatorObserver;
      final b = SentryService.navigatorObserver;
      expect(a, isNotNull);
      expect(b, isNotNull);
    });
  });

  group('SentryService.buildUserData — role segmentation (FLT-9)', () {
    test('joins roles into a comma string alongside tenant_id', () {
      final data = SentryService.buildUserData(
        tenantId: 'tenant-1',
        roles: ['teacher', 'nurse'],
      );
      expect(data, {'tenant_id': 'tenant-1', 'roles': 'teacher,nurse'});
    });

    test('keeps tenant_id alone when roles are empty or null', () {
      expect(
        SentryService.buildUserData(tenantId: 't1', roles: []),
        {'tenant_id': 't1'},
      );
      expect(
        SentryService.buildUserData(tenantId: 't1'),
        {'tenant_id': 't1'},
      );
    });

    test('keeps roles alone when tenant is null', () {
      expect(
        SentryService.buildUserData(roles: ['security_guard']),
        {'roles': 'security_guard'},
      );
    });

    test('returns null when nothing is set (preserves prior behaviour)', () {
      expect(SentryService.buildUserData(), isNull);
    });
  });
}
