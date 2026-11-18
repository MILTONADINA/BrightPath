// Feature 40 FR-016 (BP-UX-PLAIN-CONTENT-001): addresses, family labels,
// blame-free copy and emergency text facts on the native surface.
//
// Mirrors backend/src/common/ux/ux-plain-content.helper.ts. The backend is
// authoritative; these checks let native screens and string packs be tested
// against the same rules.
import 'package:flutter/foundation.dart';

import 'person_name_display.dart';

const int kFamilyLabelMaxLength = 40;
const int kAddressMaxLines = 6;
const int kAddressLineMaxLength = 120;

final RegExp _control = RegExp('[\u0000-\u001f\u007f]');

/// Free-form address lines: no postcode, street number or Western ordering.
NameVerdict validateAddressLines(List<String> lines) {
  if (lines.isEmpty) return const NameVerdict.rejected('empty');
  if (lines.length > kAddressMaxLines) {
    return const NameVerdict.rejected('too_many_lines');
  }
  for (final l in lines) {
    if (l.trim().isEmpty) return const NameVerdict.rejected('empty_line');
    if (l.length > kAddressLineMaxLength) {
      return const NameVerdict.rejected('line_too_long');
    }
    if (_control.hasMatch(l)) {
      return const NameVerdict.rejected('control_character');
    }
  }
  return const NameVerdict.ok();
}

/// Configurable family label ("Guardian", "Aunt", "Grandmother", any
/// script): validated for shape only, never against a fixed list.
NameVerdict validateFamilyLabel(String label) {
  if (label.trim().isEmpty) return const NameVerdict.rejected('empty');
  if (label.length > kFamilyLabelMaxLength) {
    return const NameVerdict.rejected('too_long');
  }
  if (_control.hasMatch(label)) {
    return const NameVerdict.rejected('control_character');
  }
  return const NameVerdict.ok();
}

final List<RegExp> _blamePatterns = [
  RegExp(
    r"\byou (failed|forgot|made (a|an) (error|mistake)|did not|didn't)\b",
    caseSensitive: false,
  ),
  RegExp(
    r'\byou entered (an? )?(invalid|wrong|incorrect|bad)\b',
    caseSensitive: false,
  ),
  RegExp(r'\b(invalid|illegal|bad) input\b', caseSensitive: false),
  RegExp(r'\buser error\b', caseSensitive: false),
  RegExp(r'\byour fault\b', caseSensitive: false),
];

bool isBlameFree(String copy) => !_blamePatterns.any((p) => p.hasMatch(copy));

final List<RegExp> _unsupportedSafetyFacts = [
  RegExp(
    r'\b(is|are) (safe|unharmed|fine|okay|ok|not injured)\b',
    caseSensitive: false,
  ),
  RegExp(r'\ball clear\b', caseSensitive: false),
  RegExp(
    r'\bno (one|injur(y|ies)) (was|were)? ?(hurt|injured|reported)?\b',
    caseSensitive: false,
  ),
  RegExp(r'\bno need to (worry|come|call)\b', caseSensitive: false),
];

final RegExp _placeholder = RegExp(
  r'\{([a-z_][a-z0-9_]*)\}',
  caseSensitive: false,
);

/// Emergency templates may only state facts that arrive as placeholders
/// bound to record fields in [allowedFacts]; literal safety assertions are
/// refused.
NameVerdict emergencyTemplateVerdict(
  String template,
  List<String> allowedFacts,
) {
  final literal = template.replaceAll(_placeholder, '');
  if (_unsupportedSafetyFacts.any((p) => p.hasMatch(literal))) {
    return const NameVerdict.rejected('unsupported_safety_fact');
  }
  for (final m in _placeholder.allMatches(template)) {
    final fact = m.group(1)!;
    if (!allowedFacts.contains(fact)) {
      return NameVerdict.rejected('unknown_fact:$fact');
    }
  }
  if (!isBlameFree(literal)) return const NameVerdict.rejected('blame');
  return const NameVerdict.ok();
}

/// Values of an ARB pack (excluding `@` metadata) that contain blame.
@visibleForTesting
List<String> blamefulArbKeys(Map<String, Object?> arb) => [
  for (final e in arb.entries)
    if (!e.key.startsWith('@') &&
        e.value is String &&
        !isBlameFree(e.value! as String))
      e.key,
];
