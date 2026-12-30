// integration_test/auth_flow_test.dart
//
// E2E-FLUTTER-AUTH: Login flow smoke test.
//
// Verifies the login screen renders with email/password fields and that
// submitting with empty fields triggers client-side validation. Uses a
// fake AuthNotifier so Supabase is never touched.
//
// These files live under integration_test/ as the per-journey E2E suite.
// Because Flutter's tool forces device-build mode for anything under
// integration_test/, the test bodies are exposed via [runAuthFlowTests]
// so they can be re-run as widget tests from test/integration/
// without requiring a device or desktop toolchain on CI.
//
// Running:
//   On a device/emulator:
//     flutter drive --driver=test_driver/integration_test.dart \
//         --target=integration_test/auth_flow_test.dart
//   As a widget test (CI-friendly, no device):
//     flutter test test/integration/auth_flow_integration_test.dart

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/auth/screens/login_screen.dart';

// ---------------------------------------------------------------------------
// Fake AuthNotifier — records sign-in invocations so we can assert on them
// without any network or platform-channel calls.
// ---------------------------------------------------------------------------
class _FakeAuthNotifier extends AuthNotifier {
  final List<Map<String, String>> signInCalls = [];

  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);

  @override
  Future<void> signIn({
    required String email,
    required String password,
  }) async {
    signInCalls.add({'email': email, 'password': password});
    state = state.copyWith(status: AuthStatus.authenticated);
  }
}

Widget _buildAuthHarness(_FakeAuthNotifier notifier) {
  return ProviderScope(
    overrides: [
      authProvider.overrideWith(() => notifier),
    ],
    child: const MaterialApp(home: LoginScreen()),
  );
}

/// Registers the E2E-FLUTTER-AUTH test group. Exposed so the same bodies
/// can run either as an on-device integration test (via this file's main)
/// or as a widget test (via test/integration/auth_flow_integration_test.dart).
void runAuthFlowTests() {
  group('E2E-FLUTTER-AUTH', () {
    testWidgets('login screen renders with email and password fields',
        (tester) async {
      final notifier = _FakeAuthNotifier();
      await tester.pumpWidget(_buildAuthHarness(notifier));
      await tester.pumpAndSettle();

      // Branding + form affordances are visible.
      expect(find.text('BrightPath'), findsOneWidget);
      expect(find.byType(TextFormField), findsNWidgets(2));
      expect(find.text('Email'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Sign In'), findsOneWidget);
    });

    testWidgets('tapping Sign In with empty fields shows validation',
        (tester) async {
      final notifier = _FakeAuthNotifier();
      await tester.pumpWidget(_buildAuthHarness(notifier));
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pump();

      // Email required error surfaces; signIn is NOT invoked.
      expect(find.text('Email is required'), findsOneWidget);
      expect(notifier.signInCalls, isEmpty);
    });

    testWidgets('valid credentials invoke signIn and transition to authenticated',
        (tester) async {
      final notifier = _FakeAuthNotifier();
      await tester.pumpWidget(_buildAuthHarness(notifier));
      await tester.pumpAndSettle();

      await tester.enterText(
        find.byType(TextFormField).first,
        'teacher@school.ke',
      );
      await tester.enterText(
        find.byType(TextFormField).last,
        'secret123',
      );
      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pumpAndSettle();

      expect(notifier.signInCalls, hasLength(1));
      expect(notifier.signInCalls.first['email'], 'teacher@school.ke');
      expect(notifier.signInCalls.first['password'], 'secret123');
    });
  });
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  runAuthFlowTests();
}
