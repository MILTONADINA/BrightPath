// Feature 80 US-80.5 / FR-018 / FR-019: the 'Security & connection' screen is
// mounted under the authenticated shell and reachable by every signed-in role;
// every biometric branch offers password sign-in (unlock stays disabled by
// default); the device-integrity notice grants and denies nothing; the
// transport state is shown with icon plus text, never colour alone.
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/core/security/transport_trust_interceptor.dart';
import 'package:brightpath/features/security_trust/security_trust_copy.dart';
import 'package:brightpath/features/security_trust/security_trust_screen.dart';
import 'package:brightpath/features/security_trust/transport_trust_providers.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

const _allBranches = [
  BiometricResult.success,
  BiometricResult.unavailable,
  BiometricResult.failed,
  BiometricResult.cancelled,
  BiometricResult.lockedOut,
  BiometricResult.factorChanged,
];

const _roles = ['teacher', 'parent', 'student', 'nurse', 'security', 'admin'];

Widget _host(Widget child, TransportTrustMonitor monitor) => ProviderScope(
      overrides: [transportTrustMonitorProvider.overrideWithValue(monitor)],
      child: MaterialApp(theme: ThemeData(useMaterial3: true), home: child),
    );

class _SignedOutAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);
}

bool _routeDeclared(List<RouteBase> routes, String path) => routes.any(
      (r) => (r is GoRoute && r.path == path) || _routeDeclared(r.routes, path),
    );

void main() {
  group('route is reachable', () {
    test('the route is declared in the authenticated shell', () {
      // Never touches Supabase: the auth notifier is a fixed fake.
      final container = ProviderContainer(
        overrides: [authProvider.overrideWith(_SignedOutAuth.new)],
      );
      addTearDown(container.dispose);
      final router = container.read(routerProvider);
      final shell = router.configuration.routes.whereType<ShellRoute>();
      expect(shell, isNotEmpty);
      expect(
        shell.any((s) => _routeDeclared(s.routes, securityTrustRoute)),
        isTrue,
      );
    });

    test('it is not behind the campus-security role guard', () {
      for (final guard in roleGuards.keys) {
        expect(matchesRoute(securityTrustRoute, guard), isFalse, reason: guard);
      }
    });

    test('every signed-in role passes the redirect', () {
      for (final role in _roles) {
        final state = AuthState(
          status: AuthStatus.authenticated,
          roles: [role],
        );
        expect(redirectForAuthState(state, securityTrustRoute), isNull);
      }
    });

    test('a signed-out user is sent to sign in', () {
      const state = AuthState(status: AuthStatus.unauthenticated);
      expect(redirectForAuthState(state, securityTrustRoute), '/login');
    });
  });

  group('every biometric branch offers password sign-in', () {
    for (final raw in _allBranches) {
      testWidgets('$raw', (tester) async {
        var passwordTaps = 0;
        await tester.pumpWidget(
          _host(
            SecurityTrustScreen(
              biometricResult: raw,
              onPasswordSignIn: () => passwordTaps++,
            ),
            TransportTrustMonitor(),
          ),
        );
        // Unlock is disabled by default: every branch, including a spoofed
        // success, is presented as unavailable and unlocks nothing.
        expect(
          find.text(SecurityTrustCopy.biometricUnavailable),
          findsOneWidget,
        );
        final button = find.byKey(const Key('biometric-password-sign-in'));
        await tester.scrollUntilVisible(button, 100);
        expect(tester.getSize(button).height, greaterThanOrEqualTo(48));
        await tester.tap(button);
        expect(passwordTaps, 1);
      });
    }

    test('the password sign-in destination is the login route', () {
      expect(securityTrustPasswordSignInRoute, '/login');
    });
  });

  group('the integrity notice grants nothing', () {
    for (final signal in DeviceIntegritySignal.values) {
      test('$signal neither grants nor denies', () {
        final notice = DeviceIntegrityNotice(signal);
        expect(notice.grantsAccess, isFalse);
        expect(notice.deniesAccess, isFalse);
        expect(notice.grantsTelemetryPermission, isFalse);
      });
    }

    testWidgets('a suspected device shows advice and keeps password', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          const SecurityTrustScreen(
            integritySignal: DeviceIntegritySignal.compromisedSuspected,
          ),
          TransportTrustMonitor(),
        ),
      );
      expect(find.text(SecurityTrustCopy.deviceIntegrityBody), findsOneWidget);
      expect(
        find.byKey(const Key('biometric-password-sign-in')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('device-integrity-dismiss')));
      await tester.pump();
      expect(find.text(SecurityTrustCopy.deviceIntegrityBody), findsNothing);
      expect(
        find.byKey(const Key('biometric-password-sign-in')),
        findsOneWidget,
      );
    });

    testWidgets('a clean signal is never shown as a guarantee', (tester) async {
      await tester.pumpWidget(
        _host(
          const SecurityTrustScreen(
            integritySignal: DeviceIntegritySignal.clean,
          ),
          TransportTrustMonitor(),
        ),
      );
      expect(find.text(SecurityTrustScreenCopy.noDeviceNotice), findsOneWidget);
    });
  });

  group('transport state', () {
    testWidgets('a TLS failure shows the exact spec copy with an icon', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final monitor = TransportTrustMonitor()
        ..value = const TransportTrustResult(
          TransportOutcome.unavailable,
          TransportFailureClass.tlsUntrusted,
        );
      await tester.pumpWidget(_host(const SecurityTrustScreen(), monitor));
      expect(
        find.text(SecurityTrustCopy.secureConnectionUnavailable),
        findsOneWidget,
      );
      expect(
        find.bySemanticsLabel(RegExp(RegExp.escape(SecurityTrustCopy.secureConnectionIconLabel))),
        findsOneWidget,
      );
      semantics.dispose();
    });

    testWidgets('no result yet is shown as not checked', (tester) async {
      await tester.pumpWidget(
        _host(const SecurityTrustScreen(), TransportTrustMonitor()),
      );
      expect(
        find.byKey(const Key('security-trust-connection-not-checked')),
        findsOneWidget,
      );
    });
  });
}
