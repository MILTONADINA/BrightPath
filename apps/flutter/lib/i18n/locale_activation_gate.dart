// Feature 40 FR-012 / FR-013 (BP-UX-LOCALE-RENDERING-001).
//
// The single native decision point for which locales the app may render.
// FIRST_SCHOOL_PORTAL_V1 ships English only (OWNER-UX-001-Q1). Any other
// locale is denied unless ALL of these hold:
//   - the release profile lists it ([kProfileLocales]);
//   - a reviewed, non-machine translation receipt proves it
//     ([receiptDefects] in locale_rendering.dart);
//   - a licensed, bundled, human-reviewed font covers its script
//     ([fontDefects]); Inter-only or platform-fallback rendering is no proof;
//   - its ARB pack has every source key, including error and recovery
//     strings ([missingStringKeys]).
// ARB files in lib/l10n never activate a locale by existing. Defects are
// reported in full so a release reviewer sees every missing proof at once.
import 'package:flutter/widgets.dart';

import 'locale_rendering.dart';
import 'reviewed_font_registry.dart';

/// The release profile the native app is built for. No other profile is
/// approved; an unknown profile admits nothing beyond the English fallback.
const String kNativeReleaseProfile = 'FIRST_SCHOOL_PORTAL_V1';

/// English is the source string pack: the rendering fallback whenever a
/// requested locale is denied. It is a fallback, not an activation claim.
const Locale kSourceLocale = Locale('en');

@immutable
class LocaleActivationDecision {
  const LocaleActivationDecision({
    required this.language,
    required this.admitted,
    required this.defects,
  });

  final String language;
  final bool admitted;

  /// Every reason the locale is denied; empty when admitted.
  final List<String> defects;
}

/// Source-pack keys (excluding `@` metadata) missing from [localeArb].
Set<String> missingStringKeys(
  Map<String, Object?> sourceArb,
  Map<String, Object?> localeArb,
) {
  final missing = <String>{};
  for (final entry in sourceArb.entries) {
    if (entry.key.startsWith('@')) continue;
    final value = localeArb[entry.key];
    if (value is! String || value.trim().isEmpty) missing.add(entry.key);
  }
  return missing;
}

class LocaleActivationGate {
  const LocaleActivationGate({
    this.profile = kNativeReleaseProfile,
    this.receipts = const {},
    this.fontRegistry = kReviewedBundledFonts,
    this.bundledFamilies = kBundledFontFamilies,
    this.missingKeys = const {},
  });

  final String profile;

  /// Reviewed translation receipts by language code.
  final Map<String, TranslationReceipt> receipts;
  final List<ReviewedFontReceipt> fontRegistry;
  final Set<String> bundledFamilies;

  /// Source keys missing from each language's pack (see [missingStringKeys]).
  /// A language absent from this map is not assumed complete: the receipt's
  /// `recoveryStringsComplete` must still hold.
  final Map<String, Set<String>> missingKeys;

  LocaleActivationDecision decide(Locale locale) {
    final lang = languageOf(locale.languageCode);
    final defects = <String>[];
    final allowed = kProfileLocales[profile];
    if (allowed == null) {
      defects.add('profile_unknown');
    } else if (!allowed.contains(lang)) {
      defects.add('not_in_profile');
    }
    if (lang == 'en' && defects.isEmpty) {
      return LocaleActivationDecision(
        language: lang,
        admitted: true,
        defects: const [],
      );
    }
    if (lang != 'en') {
      final receipt = receipts[lang];
      defects.addAll(receiptDefects(receipt, lang));
      defects.addAll(
        fontDefects(
          lang,
          receipt?.reviewedFonts ?? const [],
          registry: fontRegistry,
          bundledFamilies: bundledFamilies,
        ),
      );
      final gaps = missingKeys[lang];
      if (gaps != null && gaps.isNotEmpty) {
        defects.add('recovery_strings_missing:${gaps.length}');
      }
    }
    return LocaleActivationDecision(
      language: lang,
      admitted: false,
      defects: List.unmodifiable(defects.toSet().toList()),
    );
  }

  bool admits(Locale locale) => decide(locale).admitted;

  /// The locales to hand to `MaterialApp.supportedLocales`: the admitted
  /// subset of [candidates] in their original order. Never empty: when
  /// nothing is admitted the English source pack is the rendering fallback.
  List<Locale> admittedLocales(Iterable<Locale> candidates) {
    final out = <Locale>[];
    for (final c in candidates) {
      if (admits(c) && !out.any((l) => l.languageCode == c.languageCode)) {
        out.add(Locale(c.languageCode));
      }
    }
    if (out.isEmpty) out.add(kSourceLocale);
    return List.unmodifiable(out);
  }

  /// `MaterialApp.localeResolutionCallback`: the device locale only when it
  /// is admitted and supported; otherwise the English source pack. Never
  /// picks a "closest" unreviewed locale.
  Locale resolve(Locale? device, Iterable<Locale> supported) {
    if (device != null && admits(device)) {
      for (final s in supported) {
        if (s.languageCode == device.languageCode) return s;
      }
    }
    return kSourceLocale;
  }

  /// Text direction for a locale that passed [decide]; a denied locale
  /// renders in the English fallback and therefore left-to-right.
  TextDirection directionFor(Locale locale) =>
      admits(locale) ? directionOf(locale.languageCode) : TextDirection.ltr;
}

/// The gate for the shipped native build: English only, no receipts, no
/// reviewed fonts.
const LocaleActivationGate kNativeLocaleGate = LocaleActivationGate();
