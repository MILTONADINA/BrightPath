// ADR-012 F8 / NATIVE-SESSION-AC-002 (section 7.1): every explicit sign-out on
// the three pre-session screens (MFA required, identity unavailable, password
// change required) must count unsynced intents and ask before a discard. The
// screens must not call the bare signOut(), which never offers the prompt.
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/features/auth/screens/identity_unavailable_screen.dart';
import 'package:brightpath/features/auth/screens/mfa_required_screen.dart';
import 'package:brightpath/features/auth/screens/password_change_required_screen.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

/// Records how the screen signed out. The real notifier is not exercised here:
/// this test only proves the screen's choice of sign-out path.
class _SignOutAuth extends AuthNotifier {
  _SignOutAuth(this.initialStatus);

  final AuthStatus initialStatus;
  int signOutConfirmedCalls = 0;
  bool confirmerPassed = false;
  bool? discardChoice;

  @override
  AuthState build() => AuthState(
        status: initialStatus,
        user: const User(
          id: 'user-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-10T00:00:00Z',
        ),
      );

  @override
  Future<LogoutResult> signOutConfirmed(
    DiscardConfirmer? confirmDiscard,
  ) async {
    signOutConfirmedCalls++;
    confirmerPassed = confirmDiscard != null;
    if (confirmDiscard != null) {
      discardChoice = await confirmDiscard(
        const UnsyncedIntentCount(unsent: 2, indeterminate: 1),
      );
    }
    return const LogoutResult(LogoutStatus.revocationPending);
  }
}

Future<_SignOutAuth> _pump(
  WidgetTester tester, {
  required Widget screen,
  required AuthStatus status,
}) async {
  final auth = _SignOutAuth(status);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [authProvider.overrideWith(() => auth)],
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: screen,
      ),
    ),
  );
  await tester.pumpAndSettle();
  return auth;
}

/// Taps the screen's own sign-out control, then the dialog's [choice] button.
/// The dialog button is found inside the AlertDialog because the screen's
/// "Log out" control (identity screen) shares its label.
Future<void> _signOutAndChoose(
  WidgetTester tester,
  Finder signOut,
  String choice,
) async {
  await tester.tap(signOut);
  await tester.pumpAndSettle();
  expect(find.text('3 unsynced changes on this device'), findsOneWidget);
  await tester.tap(
    find.descendant(
      of: find.byType(AlertDialog),
      matching: find.text(choice),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  final screens =
      <({String name, Widget screen, AuthStatus status, Finder signOut})>[
    (
      name: 'mfa_required',
      screen: const MfaRequiredScreen(),
      status: AuthStatus.mfaRequired,
      signOut: find.text('Sign out'),
    ),
    (
      name: 'password_change_required',
      screen: const PasswordChangeRequiredScreen(),
      status: AuthStatus.passwordChangeRequired,
      signOut: find.text('Sign out'),
    ),
    (
      name: 'identity_unavailable',
      screen: const IdentityUnavailableScreen(),
      status: AuthStatus.identityUnavailable,
      signOut: find.text('Log out'),
    ),
  ];

  for (final entry in screens) {
    testWidgets(
        'F8 NATIVE-SESSION-AC-002 ${entry.name}: sign-out names the unsynced '
        'count and discards only on Log out', (tester) async {
      final auth = await _pump(
        tester,
        screen: entry.screen,
        status: entry.status,
      );
      await _signOutAndChoose(tester, entry.signOut, 'Log out');

      expect(auth.signOutConfirmedCalls, 1);
      expect(auth.confirmerPassed, isTrue);
      expect(auth.discardChoice, isTrue);
    });

    testWidgets(
        'F8 NATIVE-SESSION-AC-002 ${entry.name}: cancel keeps the unsynced '
        'work', (tester) async {
      final auth = await _pump(
        tester,
        screen: entry.screen,
        status: entry.status,
      );
      await _signOutAndChoose(tester, entry.signOut, 'Cancel');

      expect(auth.signOutConfirmedCalls, 1);
      expect(auth.confirmerPassed, isTrue);
      expect(auth.discardChoice, isFalse);
    });
  }
}
