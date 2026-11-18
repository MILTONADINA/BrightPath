// test/accessibility/native_semantics_fr008_test.dart
//
// Feature 35 FR-008 (BP-BLUEPRINT-0006-001): native accessibility is tested
// separately from web accessibility; passing the portal's Playwright suite
// (apps/portal/e2e/accessibility.spec.ts) never satisfies this file, and this
// file never satisfies the web suite. The backend ratchet
// (backend/src/common/surface-repo-conformance.spec.ts) tracks the two as
// distinct evidence entries through surface-structure.helper.ts.
//
// Screens: LoginScreen (the unauthenticated entry every native user reaches)
// and IdentityUnavailableScreen (the reachable recovery surface when the
// tenant/role identity cannot load). Checks: Flutter semantics labels, the
// Android/iOS tap-target guidelines and the labeled-tap-target guideline.

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/auth/screens/identity_unavailable_screen.dart';
import 'package:brightpath/features/auth/screens/login_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _StaticAuthNotifier extends AuthNotifier {
  _StaticAuthNotifier(this._initial);

  final AuthState _initial;

  @override
  AuthState build() => _initial;

  @override
  Future<void> refreshIdentityAfterCompliance() async {}

  @override
  Future<void> signOut() async {}
}

Widget _host(Widget screen, AuthStatus status) {
  return ProviderScope(
    overrides: [
      authProvider.overrideWith(
        () => _StaticAuthNotifier(AuthState(status: status)),
      ),
    ],
    child: MaterialApp(home: screen),
  );
}

Future<void> _expectNativeTapTargets(WidgetTester tester) async {
  await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
  await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
  await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
}

void main() {
  group('FR-008 native semantics (separate from web a11y)', () {
    testWidgets('FR-008 LoginScreen exposes labelled native semantics', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(const LoginScreen(), AuthStatus.unauthenticated),
      );
      await tester.pumpAndSettle();

      // Text fields announce their purpose to TalkBack/VoiceOver.
      expect(find.bySemanticsLabel('Email'), findsWidgets);
      expect(find.bySemanticsLabel('Password'), findsWidgets);
      // The icon-only visibility toggle carries its tooltip as its label.
      expect(find.byTooltip('Show password'), findsOneWidget);
      expect(
        tester.getSemantics(find.widgetWithText(FilledButton, 'Sign In')),
        containsSemantics(label: 'Sign In', isButton: true),
      );
      handle.dispose();
    });

    testWidgets('FR-008 LoginScreen meets native tap-target guidelines', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(const LoginScreen(), AuthStatus.unauthenticated),
      );
      await tester.pumpAndSettle();
      await _expectNativeTapTargets(tester);
      handle.dispose();
    });

    testWidgets('FR-008 IdentityUnavailableScreen meets native guidelines', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(const IdentityUnavailableScreen(), AuthStatus.authenticated),
      );
      await tester.pumpAndSettle();

      expect(
        tester.getSemantics(find.byType(FilledButton)),
        containsSemantics(isButton: true, isEnabled: true),
      );
      expect(
        tester.getSemantics(find.byType(TextButton)),
        containsSemantics(isButton: true, isEnabled: true),
      );
      await _expectNativeTapTargets(tester);
      handle.dispose();
    });

    testWidgets('FR-008 a toggled control keeps its native label', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(const LoginScreen(), AuthStatus.unauthenticated),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Show password'));
      await tester.pumpAndSettle();
      expect(find.byTooltip('Hide password'), findsOneWidget);
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      handle.dispose();
    });
  });
}
