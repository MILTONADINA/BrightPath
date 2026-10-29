import 'package:brightpath/core/monitoring/sentry_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

const _tenant = '0b9f6a3e-5c1d-4e7a-9f20-3d8a1c6b7e42';
const _uid = '7c1e2d4f-8a3b-4c5d-9e6f-1a2b3c4d5e6f';

/// SentryService tests (INV-SEC-045).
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
        SentryService.captureMessage(),
        completes,
      );
    });

    test('captureMessage with extras completes without throwing', () async {
      await expectLater(
        SentryService.captureMessage(
          extras: {'tenant': 'school-001'},
        ),
        completes,
      );
    });

    test('addBreadcrumb is a no-op when uninitialised — does not throw', () {
      expect(
        () => SentryService.addBreadcrumb(category: 'user'),
        returnsNormally,
      );
    });

    test('addBreadcrumb with category and level does not throw', () {
      expect(
        () => SentryService.addBreadcrumb(
          category: 'ui.click',
          level: SentryLevel.warning,
        ),
        returnsNormally,
      );
    });

    test('setUser is a no-op when uninitialised — does not throw', () {
      expect(
        () => SentryService.setUser(id: _uid),
        returnsNormally,
      );
    });

    test('setUser with tenant and roles is a no-op when uninitialised', () {
      expect(
        () => SentryService.setUser(
          id: _uid,
          tenantId: _tenant,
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

    test('navigatorObserver is a plain no-op observer when uninitialised', () {
      final a = SentryService.navigatorObserver;
      expect(a, isNot(isA<SentryNavigatorObserver>()));
      // A fresh no-op each call; none is shared mutable state.
      expect(identical(a, SentryService.navigatorObserver), isFalse);
    });

    test('navigatorObserver is the Sentry observer once initialised', () {
      SentryService.initialisedForTest = true;
      SentryService.navigatorHub =
          Hub(SentryOptions(dsn: 'https://k@o.ingest/1'));
      addTearDown(() {
        SentryService.initialisedForTest = false;
        SentryService.navigatorHub = null;
      });
      expect(SentryService.navigatorObserver, isA<SentryNavigatorObserver>());
    });
  });

  group('SentryService.buildUserData — role segmentation (FLT-9)', () {
    test('joins roles into a comma string alongside tenant_id', () {
      final data = SentryService.buildUserData(
        tenantId: _tenant,
        roles: ['teacher', 'nurse'],
      );
      expect(data, {'tenant_id': _tenant, 'roles': 'teacher,nurse'});
    });

    test('keeps tenant_id alone when roles are empty or null', () {
      expect(
        SentryService.buildUserData(tenantId: _tenant, roles: []),
        {'tenant_id': _tenant},
      );
      expect(
        SentryService.buildUserData(tenantId: _tenant),
        {'tenant_id': _tenant},
      );
    });

    test('keeps roles alone when tenant is null', () {
      expect(
        SentryService.buildUserData(roles: ['security']),
        {'roles': 'security'},
      );
    });

    test('returns null when nothing is set (preserves prior behaviour)', () {
      expect(SentryService.buildUserData(), isNull);
    });
  });
}
