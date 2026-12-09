// FR-013 (BP-UX-LOCALE-RENDERING-001, OWNER-UX-001-Q1): FIRST_SCHOOL_PORTAL_V1
// ships English only; every further locale needs a reviewed translation
// receipt before activation.
import 'package:brightpath/i18n/locale_activation_gate.dart';
import 'package:brightpath/i18n/locale_rendering.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('FR-013 English-only first profile', () {
    test('FR-013: the native profile lists English only', () {
      expect(kNativeReleaseProfile, 'FIRST_SCHOOL_PORTAL_V1');
      expect(kProfileLocales[kNativeReleaseProfile], ['en']);
    });

    test('FR-013: of every generated locale only English is admitted', () {
      final admitted = kNativeLocaleGate.admittedLocales(
        AppLocalizations.supportedLocales,
      );
      expect(admitted, [const Locale('en')]);
      expect(kNativeLocaleGate.admits(const Locale('en', 'KE')), isTrue);
      for (final l in AppLocalizations.supportedLocales) {
        if (l.languageCode == 'en') continue;
        final d = kNativeLocaleGate.decide(l);
        expect(d.admitted, isFalse, reason: l.languageCode);
        expect(
          d.defects,
          containsAll(<String>['not_in_profile', 'receipt_missing']),
          reason: l.languageCode,
        );
      }
    });

    test(
      'FR-013: a device locale that is not admitted resolves to English',
      () {
        for (final device in const [
          Locale('ar'),
          Locale('am'),
          Locale('sw', 'KE'),
          Locale('fr'),
        ]) {
          expect(
            kNativeLocaleGate.resolve(
              device,
              AppLocalizations.supportedLocales,
            ),
            const Locale('en'),
            reason: device.toLanguageTag(),
          );
        }
        expect(
          kNativeLocaleGate.resolve(null, AppLocalizations.supportedLocales),
          const Locale('en'),
        );
      },
    );

    test('FR-013: an unknown profile admits nothing but keeps an English '
        'rendering fallback', () {
      const gate = LocaleActivationGate(profile: 'UNAPPROVED_PROFILE');
      expect(gate.decide(const Locale('en')).defects, ['profile_unknown']);
      expect(gate.admittedLocales(const [Locale('en'), Locale('ar')]), [
        kSourceLocale,
      ]);
    });

    testWidgets('FR-013: an app wired through the gate renders English for an '
        'Arabic device', (tester) async {
      tester.platformDispatcher.localesTestValue = const [Locale('ar')];
      addTearDown(tester.platformDispatcher.clearLocalesTestValue);
      await tester.pumpWidget(
        MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: kNativeLocaleGate.admittedLocales(
            AppLocalizations.supportedLocales,
          ),
          localeResolutionCallback: (device, supported) =>
              kNativeLocaleGate.resolve(device, supported),
          home: Builder(
            builder: (context) => Text(
              AppLocalizations.of(context)!.appTitle,
              key: const Key('title'),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final ctx = tester.element(find.byKey(const Key('title')));
      expect(Localizations.localeOf(ctx), const Locale('en'));
      expect(Directionality.of(ctx), TextDirection.ltr);
    });
  });
}
