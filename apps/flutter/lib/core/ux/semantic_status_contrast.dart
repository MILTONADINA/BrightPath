// Feature 40 FR-018 (BP-UX-THEME-CONTRACT-001): contrast proof for the
// installed semantic status and focus token VALUES (never a mockup hex).
// Thresholds mirror backend/src/common/ux/ux-theme-contract.helper.ts.
import 'package:material_ui/material_ui.dart';

import 'semantic_status_tokens.dart';

const double kTextContrastMin = 4.5;
const double kNonTextContrastMin = 3.0;
const double kFocusRingMinWidth = 2.0;

/// Contrast ratio between two opaque colours (WCAG relative luminance).
double contrastRatio(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la >= lb ? la : lb;
  final lo = la >= lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

/// Every readability defect of [tokens]; empty means the installed values
/// pass. Checks the value, not a reference mockup.
List<String> statusTokenDefects(BrightPathStatusTokens tokens) {
  final defects = <String>[];
  final icons = <IconData, SemanticStatus>{};
  for (final s in SemanticStatus.values) {
    final t = tokens.statuses[s];
    if (t == null) {
      defects.add('${s.name}:missing');
      continue;
    }
    if (t.foreground.a < 1 || t.background.a < 1) {
      defects.add('${s.name}:translucent');
    }
    if (contrastRatio(t.foreground, t.background) + 1e-9 < kTextContrastMin) {
      defects.add('${s.name}:text_contrast');
    }
    final clash = icons[t.icon];
    // neutral/unknown may not share an icon either: unknown must look unknown.
    if (clash != null) defects.add('${s.name}:icon_not_distinct:${clash.name}');
    icons[t.icon] = s;
  }
  if (tokens.focusRing.a < 1) defects.add('focus:translucent');
  if (contrastRatio(tokens.focusRing, tokens.surface) + 1e-9 <
      kNonTextContrastMin) {
    defects.add('focus:non_text_contrast');
  }
  if (tokens.focusRingWidth < kFocusRingMinWidth) defects.add('focus:too_thin');
  return defects;
}
