// test/features/auth/screens/login_screen_test.dart
//
// Widget tests for LoginScreen.
// Supabase and FlutterSecureStorage are platform-channel-dependent; we
// override authProvider with a fake that records signIn calls.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/auth/screens/login_screen.dart';

// ---------------------------------------------------------------------------
// Fake AuthNotifier
// ---------------------------------------------------------------------------
class FakeAuthNotifier extends AuthNotifier {
  final List<Map<String, String>> signInCalls = [];
  final List<String> resetCalls = [];
  bool shouldThrow = false;
  String? throwMessage;
  bool resetShouldThrow = false;

  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);

  @override
  Future<void> signIn({required String email, required String password}) async {
    signInCalls.add({'email': email, 'password': password});
    if (shouldThrow) {
      throw Exception(throwMessage ?? 'invalid login credentials');
    }
    state = state.copyWith(status: AuthStatus.authenticated);
  }

  @override
  Future<void> resetPassword({required String email}) async {
    resetCalls.add(email);
    if (resetShouldThrow) {
      throw Exception('network error');
    }
  }
}

Widget _buildLoginScreen({FakeAuthNotifier? notifier}) {
  final fake = notifier ?? FakeAuthNotifier();
  return ProviderScope(
    overrides: [
      authProvider.overrideWith(() => fake),
    ],
    child: const MaterialApp(
      home: LoginScreen(),
    ),
  );
}

void main() {
  group('LoginScreen', () {
    testWidgets('renders BrightPath branding', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      expect(find.text('BrightPath'), findsOneWidget);
      expect(find.text('School Management for Africa'), findsOneWidget);
    });

    testWidgets('renders email and password fields', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      expect(find.byType(TextFormField), findsNWidgets(2));
      // Label text is found via InputDecoration label
      expect(find.text('Email'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);
    });

    testWidgets('renders Sign In button', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      expect(find.widgetWithText(FilledButton, 'Sign In'), findsOneWidget);
    });

    testWidgets('renders Forgot password button', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      expect(
        find.widgetWithText(TextButton, 'Forgot password?'),
        findsOneWidget,
      );
    });

    testWidgets('shows school icon', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());
      expect(find.byIcon(Icons.school), findsOneWidget);
    });

    testWidgets('validates empty email on submit', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pump();

      expect(find.text('Email is required'), findsOneWidget);
    });

    testWidgets('validates invalid email format', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      await tester.enterText(find.byType(TextFormField).first, 'not-an-email');
      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pump();

      expect(find.text('Enter a valid email'), findsOneWidget);
    });

    testWidgets('validates empty password', (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      await tester.enterText(
        find.byType(TextFormField).first,
        'user@example.com',
      );
      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pump();

      expect(find.text('Password is required'), findsOneWidget);
    });

    testWidgets('calls signIn with correct credentials', (tester) async {
      final notifier = FakeAuthNotifier();
      await tester.pumpWidget(_buildLoginScreen(notifier: notifier));

      await tester.enterText(
        find.byType(TextFormField).first,
        'teacher@school.ke',
      );
      await tester.enterText(find.byType(TextFormField).last, 'secret123');
      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pump();

      expect(notifier.signInCalls.length, 1);
      expect(notifier.signInCalls.first['email'], 'teacher@school.ke');
      expect(notifier.signInCalls.first['password'], 'secret123');
    });

    testWidgets('shows generic error when login throws unknown error',
        (tester) async {
      final notifier = FakeAuthNotifier()
        ..shouldThrow = true
        ..throwMessage = 'Something unexpected';

      await tester.pumpWidget(_buildLoginScreen(notifier: notifier));

      await tester.enterText(
        find.byType(TextFormField).first,
        'user@example.com',
      );
      await tester.enterText(find.byType(TextFormField).last, 'wrongpass');
      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pumpAndSettle();

      expect(find.text('Login failed. Please try again.'), findsOneWidget);
    });

    testWidgets('shows invalid credentials error message', (tester) async {
      final notifier = FakeAuthNotifier()
        ..shouldThrow = true
        ..throwMessage = 'invalid login credentials';

      await tester.pumpWidget(_buildLoginScreen(notifier: notifier));

      await tester.enterText(
        find.byType(TextFormField).first,
        'user@example.com',
      );
      await tester.enterText(find.byType(TextFormField).last, 'wrong');
      await tester.tap(find.widgetWithText(FilledButton, 'Sign In'));
      await tester.pumpAndSettle();

      expect(find.text('Invalid email or password'), findsOneWidget);
    });

    testWidgets('forgot password requires email to be entered first',
        (tester) async {
      final notifier = FakeAuthNotifier();
      await tester.pumpWidget(_buildLoginScreen(notifier: notifier));

      await tester.tap(find.widgetWithText(TextButton, 'Forgot password?'));
      await tester.pump();

      expect(notifier.resetCalls, isEmpty);
      expect(
        find.text('Enter your email above to reset your password'),
        findsOneWidget,
      );
    });

    testWidgets('forgot password sends reset and shows non-enumerating message',
        (tester) async {
      final notifier = FakeAuthNotifier();
      await tester.pumpWidget(_buildLoginScreen(notifier: notifier));

      await tester.enterText(
        find.byType(TextFormField).first,
        'parent@school.ke',
      );
      await tester.tap(find.widgetWithText(TextButton, 'Forgot password?'));
      await tester.pumpAndSettle();

      expect(notifier.resetCalls, ['parent@school.ke']);
      expect(
        find.text(
          'If an account exists for that email, a reset link has been sent.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('forgot password surfaces error when reset throws',
        (tester) async {
      final notifier = FakeAuthNotifier()..resetShouldThrow = true;
      await tester.pumpWidget(_buildLoginScreen(notifier: notifier));

      await tester.enterText(
        find.byType(TextFormField).first,
        'parent@school.ke',
      );
      await tester.tap(find.widgetWithText(TextButton, 'Forgot password?'));
      await tester.pumpAndSettle();

      expect(
        find.text('No internet connection. Please check your network.'),
        findsOneWidget,
      );
    });

    testWidgets('password toggle shows visibility_off icon initially',
        (tester) async {
      await tester.pumpWidget(_buildLoginScreen());

      // Initially obscured — shows visibility_off icon
      expect(find.byIcon(Icons.visibility_off), findsOneWidget);
      expect(find.byIcon(Icons.visibility), findsNothing);

      // Tap the icon to reveal password
      await tester.tap(find.byIcon(Icons.visibility_off));
      await tester.pump();

      // After toggle — shows visibility icon (text is visible)
      expect(find.byIcon(Icons.visibility), findsOneWidget);
      expect(find.byIcon(Icons.visibility_off), findsNothing);
    });
  });
}
