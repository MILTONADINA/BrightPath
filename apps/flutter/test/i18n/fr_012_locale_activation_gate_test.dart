// FR-012 (BP-UX-LOCALE-RENDERING-001, BP-GLOBAL-AC-009): locale activation
// requires reviewed fonts, direction, formats and complete error/recovery
// strings; Inter-only rendering or machine translation is not proof.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/i18n/locale_activation_gate.dart';
import 'package:brightpath/i18n/locale_rendering.dart';
import 'package:brightpath/i18n/reviewed_font_registry.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/intl.dart' show DateFormat, NumberFormat;

const _digest =
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

TranslationReceipt _receipt(
  String lang,
  List<String> fonts, {
  bool machine = false,
}) => TranslationReceipt(
  locale: lang,
  reviewerId: 'reviewer-1',
  artifactDigest: _digest,
  machineTranslated: machine,
  reviewedFonts: fonts,
  directionVerified: true,
  formatsVerified: true,
  recoveryStringsComplete: true,
);

const _arabicFont = ReviewedFontReceipt(
  family: 'ReviewedArabic',
  scripts: {ProofScript.arabic, ProofScript.latin},
  spdxLicense: 'OFL-1.1',
  assetPath: 'assets/fonts/ReviewedArabic-Regular.ttf',
  assetSha256: _digest,
  reviewerId: 'font-reviewer',
);

Map<String, Object?> _arb(String lang) =>
    jsonDecode(File('lib/l10n/app_$lang.arb').readAsStringSync())
        as Map<String, Object?>;

void main() {
  group('FR-012 locale activation gate', () {
    test('FR-012: shipped registry has no reviewed fonts, so Arabic and '
        'Ethiopic cannot activate', () {
      expect(kReviewedBundledFonts, isEmpty);
      expect(kBundledFontFamilies, isEmpty);
      expect(
        fontDefects('ar', const ['Inter']),
        containsAll(<String>[
          'inter_only_fonts',
          'reviewed_font_missing:arabic',
        ]),
      );
      expect(
        fontDefects('am', const []),
        contains('reviewed_font_missing:ethiopic'),
      );
      expect(fontDefects('en', const []), isEmpty);
    });

    test('FR-012: Inter-only and machine translation are never proof', () {
      final gate = LocaleActivationGate(
        receipts: {
          'am': _receipt('am', const ['Inter'], machine: true),
        },
      );
      final d = gate.decide(const Locale('am'));
      expect(d.admitted, isFalse);
      expect(
        d.defects,
        containsAll(<String>['machine_translation', 'inter_only_fonts']),
      );
    });

    test('FR-012: an unbundled or unlicensed font is refused', () {
      expect(
        fontReceiptDefects(_arabicFont, ProofScript.arabic),
        contains('font_not_bundled'),
      );
      const unlicensed = ReviewedFontReceipt(
        family: 'ReviewedArabic',
        scripts: {ProofScript.arabic},
        spdxLicense: '',
        assetPath: 'assets/fonts/x.ttf',
        assetSha256: 'not-a-digest',
        reviewerId: '',
      );
      expect(
        fontReceiptDefects(
          unlicensed,
          ProofScript.arabic,
          bundledFamilies: const {'ReviewedArabic'},
        ),
        containsAll(<String>[
          'font_license_missing',
          'font_digest_invalid',
          'font_reviewer_missing',
        ]),
      );
      expect(
        fontReceiptDefects(
          _arabicFont,
          ProofScript.ethiopic,
          bundledFamilies: const {'ReviewedArabic'},
        ),
        contains('script_not_reviewed'),
      );
    });

    test('FR-012: a complete receipt and reviewed font still need the '
        'profile to list the locale', () {
      final gate = LocaleActivationGate(
        receipts: {
          'ar': _receipt('ar', const ['ReviewedArabic']),
        },
        fontRegistry: const [_arabicFont],
        bundledFamilies: const {'ReviewedArabic'},
      );
      final d = gate.decide(const Locale('ar'));
      expect(d.admitted, isFalse);
      expect(d.defects, ['not_in_profile']);
      expect(
        gate.directionFor(const Locale('ar')),
        TextDirection.ltr,
        reason: 'a denied locale renders in the English fallback',
      );
    });

    test('FR-012: missing recovery strings block activation', () {
      final en = _arb('en');
      final partial = Map<String, Object?>.of(_arb('ar'))
        ..remove(en.keys.firstWhere((k) => !k.startsWith('@')));
      final gaps = missingStringKeys(en, partial);
      expect(gaps, hasLength(1));
      final gate = LocaleActivationGate(missingKeys: {'ar': gaps});
      expect(
        gate.decide(const Locale('ar')).defects,
        contains('recovery_strings_missing:1'),
      );
    });

    test('FR-012: shipped ARB packs are complete but do not activate by '
        'existing', () {
      final en = _arb('en');
      for (final lang in ['am', 'ar', 'fr', 'ha', 'sw', 'yo']) {
        expect(File('lib/l10n/app_$lang.arb').existsSync(), isTrue,
            reason: lang,);
        // Key completeness alone is no activation proof: no receipt, no
        // reviewed font, and the profile is English-only.
        expect(missingStringKeys(en, _arb(lang)), isEmpty, reason: lang);
        expect(kNativeLocaleGate.admits(Locale(lang)), isFalse, reason: lang);
      }
    });

    test('FR-012: number, date and currency formats come from the resolved '
        'locale, never a hard-coded pattern', () {
      final resolved = kNativeLocaleGate.resolve(
        const Locale('ar'),
        const [Locale('en'), Locale('ar')],
      );
      expect(resolved, const Locale('en'));
      final tag = resolved.toLanguageTag();
      expect(NumberFormat.decimalPattern(tag).format(1234567.5), '1,234,567.5');
      expect(
        NumberFormat.currency(locale: tag, name: 'KES', decimalDigits: 2)
            .format(1500),
        contains('1,500.00'),
      );
      expect(DateFormat.yMd('en_US').format(DateTime.utc(2026, 3, 4)), '3/4/2026');
      // Locale data, not a Latin-digit assumption, drives formatting once a
      // locale is admitted: Egyptian Arabic uses Arabic-Indic digits.
      expect(NumberFormat.decimalPattern('ar_EG').format(123), '\u0661\u0662\u0663');
    });
  });
}
