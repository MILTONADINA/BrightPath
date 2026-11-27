// Feature 40 FR-012 / FR-013 / US-40.3 (BP-UX-LOCALE-RENDERING-001).
//
// Locale activation policy and mixed-direction helpers for the native app.
// FIRST_SCHOOL_PORTAL_V1 ships English only (OWNER-UX-001-Q1); any other
// locale needs a reviewed translation receipt (human review, bundled
// reviewed fonts that are not Inter-only, verified direction and formats,
// complete error and recovery strings). The ARB files present in lib/l10n
// do not activate a locale by themselves.
import 'package:flutter/widgets.dart';

/// Locales each release profile may activate.
const Map<String, List<String>> kProfileLocales = {
  'FIRST_SCHOOL_PORTAL_V1': ['en'],
};

const Set<String> _rtlLanguages = {'ar', 'fa', 'he', 'ur'};

/// A reviewed translation receipt for one locale.
@immutable
class TranslationReceipt {
  const TranslationReceipt({
    required this.locale,
    required this.reviewerId,
    required this.artifactDigest,
    required this.machineTranslated,
    required this.reviewedFonts,
    required this.directionVerified,
    required this.formatsVerified,
    required this.recoveryStringsComplete,
  });

  final String locale;
  final String reviewerId;
  final String artifactDigest;
  final bool machineTranslated;
  final List<String> reviewedFonts;
  final bool directionVerified;
  final bool formatsVerified;
  final bool recoveryStringsComplete;
}

String languageOf(String locale) =>
    locale.toLowerCase().split(RegExp('[-_]')).first;

/// Defects that keep [receipt] from proving [locale]; empty means complete.
List<String> receiptDefects(TranslationReceipt? receipt, String locale) {
  if (receipt == null) return const ['receipt_missing'];
  final defects = <String>[];
  if (receipt.locale != locale) defects.add('receipt_locale_mismatch');
  if (receipt.reviewerId.isEmpty) defects.add('reviewer_missing');
  if (!RegExp(r'^[a-f0-9]{64}$').hasMatch(receipt.artifactDigest)) {
    defects.add('artifact_digest_invalid');
  }
  if (receipt.machineTranslated) defects.add('machine_translation');
  final interOnly = receipt.reviewedFonts.isEmpty ||
      receipt.reviewedFonts
          .every((f) => f.trim().toLowerCase().startsWith('inter'));
  if (interOnly && languageOf(locale) != 'en') defects.add('inter_only_fonts');
  if (!receipt.directionVerified) defects.add('direction_unverified');
  if (!receipt.formatsVerified) defects.add('formats_unverified');
  if (!receipt.recoveryStringsComplete) defects.add('recovery_strings_incomplete');
  return defects;
}

/// Whether [locale] may be active under [profile].
bool localeActive(String profile, String locale, [TranslationReceipt? receipt]) {
  final allowed = kProfileLocales[profile];
  if (allowed == null) return false;
  final lang = languageOf(locale);
  if (!allowed.contains(lang)) return false;
  if (lang == 'en') return true;
  return receiptDefects(receipt, locale).isEmpty;
}

TextDirection directionOf(String locale) =>
    _rtlLanguages.contains(languageOf(locale))
        ? TextDirection.rtl
        : TextDirection.ltr;

/// Wraps a Latin identifier (invoice or admission number) in FIRST STRONG
/// ISOLATE / POP DIRECTIONAL ISOLATE so it keeps its own direction inside
/// right-to-left text and stays copyable.
String isolateIdentifier(String id) => '\u2068$id\u2069';
