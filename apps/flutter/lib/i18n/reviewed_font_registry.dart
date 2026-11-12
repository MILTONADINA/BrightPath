// Feature 40 FR-012 (BP-UX-LOCALE-RENDERING-001): reviewed, bundled fonts.
//
// A non-English locale may only be activated when a font that is bundled in
// the app, licensed, digest-pinned and human-reviewed covers the locale's
// script. Inter has no Arabic or Ethiopic glyphs, so an Inter-only stack is
// never proof; neither is a platform fallback font, which differs per device.
//
// The registry is intentionally EMPTY: no licensed font binaries exist in the
// repository and pubspec.yaml `fonts:` is still commented out. Until the
// font-licensing review lands (open question F40-NATIVE-FONT-001) every
// non-English locale stays denied by [fontDefects]. Adding a font means:
//   1. commit the licensed asset and its licence text,
//   2. declare it under pubspec.yaml `flutter: fonts:`,
//   3. add its family to [kBundledFontFamilies] and a receipt to
//      [kReviewedBundledFonts] with the asset sha256 and the reviewer id.
import 'package:flutter/foundation.dart';

/// Scripts the first proof cases must render (mirrors backend
/// `UX_PROOF_SCRIPTS` in backend/src/common/ux/ux-theme-contract.helper.ts).
enum ProofScript { latin, arabic, ethiopic }

const Set<String> _arabicScriptLanguages = {'ar', 'fa', 'ur', 'ps', 'ckb'};
const Set<String> _ethiopicScriptLanguages = {'am', 'ti', 'gez', 'tig'};

/// The script a language is written in for activation purposes.
ProofScript scriptOfLanguage(String language) {
  final lang = language.toLowerCase();
  if (_arabicScriptLanguages.contains(lang)) return ProofScript.arabic;
  if (_ethiopicScriptLanguages.contains(lang)) return ProofScript.ethiopic;
  return ProofScript.latin;
}

/// Review record for one bundled font family.
@immutable
class ReviewedFontReceipt {
  const ReviewedFontReceipt({
    required this.family,
    required this.scripts,
    required this.spdxLicense,
    required this.assetPath,
    required this.assetSha256,
    required this.reviewerId,
  });

  /// Family name exactly as declared under pubspec.yaml `fonts:`.
  final String family;

  /// Scripts a human reviewer confirmed the font renders correctly
  /// (shaping, joining, diacritics), not just "has glyphs".
  final Set<ProofScript> scripts;

  /// SPDX licence id, e.g. `OFL-1.1`. Empty means unlicensed.
  final String spdxLicense;

  /// Asset path relative to apps/flutter, e.g. `assets/fonts/x.ttf`.
  final String assetPath;

  /// Lowercase hex sha256 of the committed asset bytes.
  final String assetSha256;

  /// Opaque reviewer identity; never empty.
  final String reviewerId;
}

/// Font families declared under pubspec.yaml `flutter: fonts:`.
/// Empty: the pubspec `fonts:` section is commented out.
const Set<String> kBundledFontFamilies = <String>{};

/// Reviewed receipts for bundled fonts. Empty until fonts are licensed and
/// reviewed (F40-NATIVE-FONT-001).
const List<ReviewedFontReceipt> kReviewedBundledFonts = <ReviewedFontReceipt>[];

final RegExp _sha256 = RegExp(r'^[a-f0-9]{64}$');

bool isInterFamily(String family) =>
    family.trim().toLowerCase().startsWith('inter');

/// Defects of one font receipt for [script]; empty means it is acceptable.
List<String> fontReceiptDefects(
  ReviewedFontReceipt font,
  ProofScript script, {
  Set<String> bundledFamilies = kBundledFontFamilies,
}) {
  final defects = <String>[];
  if (isInterFamily(font.family) && script != ProofScript.latin) {
    defects.add('inter_only_fonts');
  }
  if (!font.scripts.contains(script)) defects.add('script_not_reviewed');
  if (font.spdxLicense.trim().isEmpty) defects.add('font_license_missing');
  if (!_sha256.hasMatch(font.assetSha256)) defects.add('font_digest_invalid');
  if (font.reviewerId.trim().isEmpty) defects.add('font_reviewer_missing');
  if (!font.assetPath.startsWith('assets/fonts/')) {
    defects.add('font_asset_path_invalid');
  }
  if (!bundledFamilies.contains(font.family)) defects.add('font_not_bundled');
  return defects;
}

/// Font defects that keep [language] from activating.
///
/// [declaredFonts] are the families the translation receipt says were
/// reviewed with the strings; a font only counts when it is BOTH declared
/// there and present, clean, in [registry]. English (the source pack) needs
/// no font receipt; every other language does, whatever its script.
List<String> fontDefects(
  String language,
  List<String> declaredFonts, {
  List<ReviewedFontReceipt> registry = kReviewedBundledFonts,
  Set<String> bundledFamilies = kBundledFontFamilies,
}) {
  if (language.toLowerCase() == 'en') return const [];
  final script = scriptOfLanguage(language);
  final declared = declaredFonts.map((f) => f.trim()).toSet();
  final interOnly = declared.isEmpty || declared.every(isInterFamily);
  if (interOnly && script != ProofScript.latin) {
    return ['inter_only_fonts', 'reviewed_font_missing:${script.name}'];
  }
  final candidates = registry
      .where((f) => declared.contains(f.family))
      .toList(growable: false);
  if (candidates.isEmpty) return ['reviewed_font_missing:${script.name}'];
  List<String>? best;
  for (final font in candidates) {
    final d = fontReceiptDefects(
      font,
      script,
      bundledFamilies: bundledFamilies,
    );
    if (d.isEmpty) return const [];
    if (best == null || d.length < best.length) best = d;
  }
  return best!;
}
