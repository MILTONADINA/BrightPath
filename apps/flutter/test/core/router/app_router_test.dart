import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/core/router/auth_compliance_routes.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

/// app_router.dart tests.
///
/// GoRouter requires a full platform environment to actually navigate.
/// We test the pure-Dart helpers that live alongside the router:
///   - matchesRoute (route-matching helper, exposed via @visibleForTesting).
///   - the compatibility roleGuards table grants nothing.
///   - AppShell is re-exported correctly (it is the sole export from the file).
void main() {
  group('matchesRoute — exact match', () {
    test('exact same path returns true', () {
      expect(matchesRoute('/attendance', '/attendance'), isTrue);
    });

    test('different path returns false', () {
      expect(matchesRoute('/grades', '/attendance'), isFalse);
    });

    test('/home does not match /home/extra as pattern', () {
      expect(matchesRoute('/home', '/home/extra'), isFalse);
    });
  });

  group('matchesRoute — sub-route matching', () {
    test('child path matches parent pattern', () {
      expect(matchesRoute('/payments/fees/123', '/payments'), isTrue);
    });

    test('/attendance/mark matches /attendance', () {
      expect(matchesRoute('/attendance/mark', '/attendance'), isTrue);
    });

    test('/grades/entry matches /grades/entry exactly', () {
      expect(matchesRoute('/grades/entry', '/grades/entry'), isTrue);
    });

    test('/grades does not match /grades/entry as pattern', () {
      expect(matchesRoute('/grades', '/grades/entry'), isFalse);
    });

    test('deep nested path matches shallow pattern', () {
      expect(matchesRoute('/payments/fees/123/details', '/payments'), isTrue);
    });
  });

  group('AppShell export', () {
    test('AppShell type is accessible from app_router.dart export', () {
      // AppShell is exported via `export` in app_router.dart.
      // If the export is missing this test file will not compile.
      expect(AppShell, isNotNull);
    });
  });

  group('routerProvider', () {
    test('routerProvider is accessible', () {
      expect(routerProvider, isNotNull);
    });
  });

  group('roleGuards table', () {
    test('no route has role-label authority', () {
      expect(roleGuards, isNot(contains('/attendance')));
      expect(roleGuards, isNot(contains('/attendance/mark')));
      expect(roleGuards, isNot(contains('/grades/entry')));
      expect(roleGuards, isNot(contains('/payments')));
    });

    test('attendance routes defer to operation admission', () {
      expect(roleGuards['/attendance'], isNull);
      expect(
        roleGuards['/attendance/mark'],
        isNull,
      );
    });

    test('principal-only sessions defer attendance to capability admission',
        () {
      const principal = AuthState(
        status: AuthStatus.authenticated,
        roles: ['principal'],
      );

      expect(redirectForAuthState(principal, '/attendance'), isNull);
      expect(redirectForAuthState(principal, '/attendance/mark'), isNull);
    });

    test('grades/entry has no role-label guard', () {
      expect(
        roleGuards['/grades/entry'],
        isNull,
      );
    });

    test('payments has no role-label guard', () {
      expect(roleGuards['/payments'], isNull);
    });

    // Even an implied role label cannot decide route admission.
    test('a form teacher defers attendance and grades to operation admission',
        () {
      const formTeacher = AuthState(
        status: AuthStatus.authenticated,
        roles: ['class_teacher'],
      );

      expect(redirectForAuthState(formTeacher, '/attendance'), isNull);
      expect(redirectForAuthState(formTeacher, '/attendance/mark'), isNull);
      expect(redirectForAuthState(formTeacher, '/grades/entry'), isNull);
    });

    test('unrelated screens also defer to operation admission', () {
      const formTeacher = AuthState(
        status: AuthStatus.authenticated,
        roles: ['class_teacher'],
      );

      expect(redirectForAuthState(formTeacher, '/clinic'), isNull);
      expect(redirectForAuthState(formTeacher, '/security'), isNull);
      expect(redirectForAuthState(formTeacher, '/payments'), isNull);
    });

    test('an unknown role has the same authentication decision', () {
      const stranger = AuthState(
        status: AuthStatus.authenticated,
        roles: ['class_teacher_assistant'],
      );
      expect(redirectForAuthState(stranger, '/attendance'), isNull);
    });
  });

  group('compliance redirects', () {
    test('identity fetch failure has a retry route, never a student home', () {
      const unavailable = AuthState(status: AuthStatus.identityUnavailable);
      expect(
        redirectForAuthState(unavailable, '/home'),
        '/account/identity-unavailable',
      );
      expect(
        redirectForAuthState(unavailable, '/account/identity-unavailable'),
        isNull,
      );
    });

    test('identity retry stays on its error route while session hydrates', () {
      const hydrating = AuthState(
        status: AuthStatus.unknown,
        user: User(
          id: 'user-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-21T00:00:00Z',
        ),
      );

      expect(
        redirectForAuthState(hydrating, '/account/identity-unavailable'),
        isNull,
      );
    });

    test('forced-password session can reach only its native change screen', () {
      const blocked = AuthState(status: AuthStatus.passwordChangeRequired);
      expect(
        redirectForAuthState(blocked, '/home'),
        passwordChangeRequiredRoute,
      );
      expect(
        redirectForAuthState(blocked, passwordChangeRequiredRoute),
        isNull,
      );
      expect(
        redirectForAuthState(blocked, mfaRequiredRoute),
        passwordChangeRequiredRoute,
      );
    });

    test('mandatory-MFA session can reach only its native challenge screen',
        () {
      const blocked = AuthState(status: AuthStatus.mfaRequired);
      expect(redirectForAuthState(blocked, '/messages'), mfaRequiredRoute);
      expect(redirectForAuthState(blocked, mfaRequiredRoute), isNull);
    });

    test('ordinary sessions cannot reopen a stale compliance route', () {
      expect(
        redirectForAuthState(
          const AuthState(status: AuthStatus.authenticated),
          mfaRequiredRoute,
        ),
        '/home',
      );
      expect(
        redirectForAuthState(
          const AuthState(status: AuthStatus.unauthenticated),
          passwordChangeRequiredRoute,
        ),
        '/login',
      );
    });
  });

  group('matchesRoute — additional edge cases (production helper)', () {
    test('treats prefix-but-not-child as no match', () {
      // '/paymentsx' starts with '/payments' but is not a child route.
      expect(matchesRoute('/paymentsx', '/payments'), isFalse);
    });

    test('shorter location does not match longer pattern', () {
      expect(matchesRoute('/pay', '/payments'), isFalse);
    });

    test('root pattern only matches itself (not descendants)', () {
      // The helper does `location.startsWith('$pattern/')`, so for pattern='/'
      // the prefix check becomes startsWith('//'), which is never true.
      // Document that intentional behaviour: '/' is not used as a guarded
      // pattern, only fully-qualified paths like '/attendance'.
      expect(matchesRoute('/', '/'), isTrue);
      expect(matchesRoute('/anything', '/'), isFalse);
    });
  });
}
