// test/i18n/localization_rtl_test.dart
//
// Covers the i18n + RTL + accessibility workstream:
//   1. textDirectionForLocale() maps Arabic → RTL and everything else → LTR.
//   2. A MaterialApp configured with the Arabic locale resolves a right-to-left
//      Directionality at runtime (mirrors BrightPathApp's builder), and English
//      resolves left-to-right.
//   3. The three newly added locales (Hausa, Yoruba, Amharic) are registered in
//      supportedLocales and resolve through AppLocalizations with their
//      (pending) English fallback values.
//   4. The LoginScreen exposes Semantics labels on key interactive widgets for
//      TalkBack / VoiceOver.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/app_root.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/auth/screens/login_screen.dart';
import 'package:brightpath/l10n/app_localizations.dart';

// ---------------------------------------------------------------------------
// Fake AuthNotifier (mirrors login_screen_test.dart so the screen builds
// without touching Supabase / secure storage platform channels).
// ---------------------------------------------------------------------------
class _FakeAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);

  @override
  Future<void> signIn({required String email, required String password}) async {
    state = state.copyWith(status: AuthStatus.authenticated);
  }
}

/// Builds a minimal app that mirrors BrightPathApp's localization + RTL setup:
/// a MaterialApp wired with AppLocalizations and a builder that resolves text
/// direction from the active locale.
Widget _buildLocalizedApp({required Locale locale, required Widget home}) {
  return ProviderScope(
    overrides: [authProvider.overrideWith(_FakeAuthNotifier.new)],
    child: MaterialApp(
      locale: locale,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      supportedLocales: AppLocalizations.supportedLocales,
      builder: (context, child) {
        return Directionality(
          textDirection:
              textDirectionForLocale(Localizations.maybeLocaleOf(context)),
          child: child ?? const SizedBox.shrink(),
        );
      },
      home: home,
    ),
  );
}

void main() {
  group('textDirectionForLocale', () {
    test('Arabic resolves to RTL', () {
      expect(textDirectionForLocale(const Locale('ar')), TextDirection.rtl);
    });

    test('English resolves to LTR', () {
      expect(textDirectionForLocale(const Locale('en')), TextDirection.ltr);
    });

    test('null locale resolves to LTR (safe default before resolution)', () {
      expect(textDirectionForLocale(null), TextDirection.ltr);
    });

    test('newly added African locales resolve to LTR', () {
      expect(textDirectionForLocale(const Locale('ha')), TextDirection.ltr);
      expect(textDirectionForLocale(const Locale('yo')), TextDirection.ltr);
      expect(textDirectionForLocale(const Locale('am')), TextDirection.ltr);
    });

    test('Arabic with a country subtag still resolves to RTL', () {
      expect(textDirectionForLocale(const Locale('ar', 'EG')), TextDirection.rtl);
    });
  });

  group('RTL rendering through MaterialApp', () {
    testWidgets('Arabic locale renders a right-to-left Directionality',
        (tester) async {
      await tester.pumpWidget(
        _buildLocalizedApp(
          locale: const Locale('ar'),
          home: const Scaffold(body: Text('rtl-probe')),
        ),
      );
      await tester.pumpAndSettle();

      final dir = Directionality.of(tester.element(find.text('rtl-probe')));
      expect(dir, TextDirection.rtl);
    });

    testWidgets('English locale renders a left-to-right Directionality',
        (tester) async {
      await tester.pumpWidget(
        _buildLocalizedApp(
          locale: const Locale('en'),
          home: const Scaffold(body: Text('ltr-probe')),
        ),
      );
      await tester.pumpAndSettle();

      final dir = Directionality.of(tester.element(find.text('ltr-probe')));
      expect(dir, TextDirection.ltr);
    });
  });

  group('supportedLocales registration', () {
    test('all seven languages are registered', () {
      final codes = AppLocalizations.supportedLocales
          .map((l) => l.languageCode)
          .toSet();
      expect(codes, containsAll(<String>['en', 'fr', 'sw', 'ar', 'ha', 'yo', 'am']));
    });

    test('new locales resolve with English fallback values (pending translation)',
        () {
      // ha / yo / am ship English placeholder values until professional
      // translators provide content — assert the fallback is in place.
      for (final code in <String>['ha', 'yo', 'am']) {
        final l10n = lookupAppLocalizations(Locale(code));
        expect(l10n.login, 'Log in', reason: 'locale $code fallback');
        expect(l10n.attendance, 'Attendance', reason: 'locale $code fallback');
      }
    });
  });

  group('LoginScreen accessibility', () {
    testWidgets('exposes a Semantics label on the sign-in button',
        (tester) async {
      await tester.pumpWidget(
        _buildLocalizedApp(
          locale: const Locale('en'),
          home: const LoginScreen(),
        ),
      );
      await tester.pumpAndSettle();

      // The Semantics wrapper marks the button with the label "Sign in".
      expect(
        find.bySemanticsLabel('Sign in'),
        findsOneWidget,
      );
    });

    testWidgets('password visibility toggle is labelled for screen readers',
        (tester) async {
      await tester.pumpWidget(
        _buildLocalizedApp(
          locale: const Locale('en'),
          home: const LoginScreen(),
        ),
      );
      await tester.pumpAndSettle();

      // The icon-only toggle carries a tooltip that doubles as its
      // TalkBack/VoiceOver label.
      expect(find.byTooltip('Show password'), findsOneWidget);
    });
  });
}
