// Feature 93 US-93.2 D4 anchor (BP-BLUEPRINT-0488-AC-001), native half.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/release/release_gated_controls.dart';
import 'package:brightpath/features/auth/screens/login_screen.dart';

class _FakeAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);
}

Widget _host(List<Widget> children) => MaterialApp(
      theme: ThemeData(useMaterial3: true),
      home: Scaffold(body: Column(children: children)),
    );

void main() {
  group('release gated auth controls', () {
    testWidgets(
        'BP-BLUEPRINT-0488-AC-001 omits a control with no approved operation from native navigation instead of greying it',
        (tester) async {
      // Default profile: nothing is enabled, so the control is absent.
      expect(kEnabledNativeAuthOperationIds, isEmpty);
      await tester.pumpWidget(_host([
        ...releaseGatedControls(
          'account.identity.link',
          () => TextButton(
            onPressed: () {},
            child: const Text('Link another sign-in'),
          ),
        ),
        ReleaseGatedControl(
          operationId: 'account.identity.link',
          builder: (_) => FilledButton(
            onPressed: () {},
            child: const Text('Link account'),
          ),
        ),
        const Text('anchor'),
      ]),);
      expect(find.text('Link another sign-in'), findsNothing);
      expect(find.text('Link account'), findsNothing);
      // Not greyed: no disabled button stands in for it.
      expect(find.byType(TextButton), findsNothing);
      expect(find.byType(FilledButton), findsNothing);
      expect(find.text('anchor'), findsOneWidget);

      // A label, flag or uncatalogued id can never enable a control.
      for (final id in ['SAAS', 'account.*', 'auth.passkey', 'auth.sign_up']) {
        expect(
          isNativeAuthOperationEnabled(id, enabledOperations: {id}),
          isFalse,
        );
      }

      // Only an exact catalogue id that the profile enables shows it.
      await tester.pumpWidget(_host([
        ...releaseGatedControls(
          'account.identity.link',
          () => TextButton(
            onPressed: () {},
            child: const Text('Link another sign-in'),
          ),
          enabledOperations: const {'account.identity.link'},
        ),
      ]),);
      expect(find.text('Link another sign-in'), findsOneWidget);
    });

    testWidgets('US-93.2 the login screen offers no account, link, passkey or sign-up control',
        (tester) async {
      await tester.pumpWidget(ProviderScope(
        overrides: [authProvider.overrideWith(() => _FakeAuthNotifier())],
        child: const MaterialApp(home: LoginScreen()),
      ),);
      for (final pattern in [
        RegExp('link', caseSensitive: false),
        RegExp('passkey', caseSensitive: false),
        RegExp(r'sign\s?up|create account|register', caseSensitive: false),
      ]) {
        expect(find.textContaining(pattern), findsNothing);
      }
      // Password sign-in and safe recovery remain.
      expect(find.text('Sign In'), findsOneWidget);
      expect(find.text('Forgot password?'), findsOneWidget);
    });
  });
}
