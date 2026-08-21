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
///   - roleGuards table values are correct.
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
    test('exposes the expected route → roles map', () {
      expect(roleGuards, contains('/attendance'));
      expect(roleGuards, contains('/attendance/mark'));
      expect(roleGuards, contains('/grades/entry'));
      expect(roleGuards, contains('/payments'));
    });

    test('attendance routes require teacher or admin', () {
      expect(roleGuards['/attendance'], unorderedEquals(['teacher', 'admin']));
      expect(
        roleGuards['/attendance/mark'],
        unorderedEquals(['teacher', 'admin']),
      );
    });

    test('principal-only sessions cannot enter backend-forbidden attendance',
        () {
      const principal = AuthState(
        status: AuthStatus.authenticated,
        roles: ['principal'],
      );

      expect(redirectForAuthState(principal, '/attendance'), '/home');
      expect(redirectForAuthState(principal, '/attendance/mark'), '/home');
    });

    test('grades/entry restricted to teacher and admin', () {
      expect(
        roleGuards['/grades/entry'],
        unorderedEquals(['teacher', 'admin']),
      );
    });

    test('payments restricted to parent and student', () {
      expect(roleGuards['/payments'], unorderedEquals(['parent', 'student']));
    });

    // GET /auth/roles returns the roles a tenant ASSIGNED; the backend expands
    // class_teacher -> teacher (app-roles.ts ROLE_IMPLICATIONS) before it
    // evaluates @Roles(...). Matching the raw list here bounced a form teacher
    // off the two screens the app exists for, on requests the backend would
    // have served.
    test('REGRESSION: a form teacher may mark attendance and enter grades', () {
      const formTeacher = AuthState(
        status: AuthStatus.authenticated,
        roles: ['class_teacher'],
      );

      expect(redirectForAuthState(formTeacher, '/attendance'), isNull);
      expect(redirectForAuthState(formTeacher, '/attendance/mark'), isNull);
      expect(redirectForAuthState(formTeacher, '/grades/entry'), isNull);
    });

    test('expansion does not hand a form teacher unrelated screens', () {
      const formTeacher = AuthState(
        status: AuthStatus.authenticated,
        roles: ['class_teacher'],
      );

      // teacher is not on the clinic, security or payments guards, so the
      // implication must widen exactly one role and nothing else.
      expect(redirectForAuthState(formTeacher, '/clinic'), '/home');
      expect(redirectForAuthState(formTeacher, '/security'), '/home');
      expect(redirectForAuthState(formTeacher, '/payments'), '/home');
    });

    test('an unknown role is still refused', () {
      const stranger = AuthState(
        status: AuthStatus.authenticated,
        roles: ['class_teacher_assistant'],
      );
      expect(redirectForAuthState(stranger, '/attendance'), '/home');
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
      final hydrating = AuthState(
        status: AuthStatus.unknown,
        user: User(
          id: 'user-1',
          appMetadata: const {},
          userMetadata: const {},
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
