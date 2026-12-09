// Feature 40 FR-018 (BP-UX-THEME-CONTRACT-001): semantic status and focus
// tokens for Flutter.
//
// The API carries a semantic status value (e.g. "success"), never a colour;
// the client maps it to a token here. Token values stay changeable through
// [ThemeExtension.copyWith]; whatever value is installed is checked by
// [statusTokenDefects] (4.5:1 text, 3:1 non-text, WCAG 2.2 AA, mirroring
// backend/src/common/ux/ux-theme-contract.helper.ts), so a mockup hex can
// never override readability. Status is never colour-only: each token owns a
// distinct icon and the badge always shows text.
import 'package:material_ui/material_ui.dart';

export 'semantic_status_contrast.dart';

/// Semantic statuses a wire value may name. [unknown] absorbs any value the
/// client does not recognise; it is shown as neutral with the caller's
/// localized "unknown status" text, never guessed.
enum SemanticStatus { success, warning, error, info, pending, neutral, unknown }

SemanticStatus semanticStatusFromWire(String? value) {
  final v = value?.trim().toLowerCase();
  for (final s in SemanticStatus.values) {
    if (s.name == v && s != SemanticStatus.unknown) return s;
  }
  return SemanticStatus.unknown;
}

@immutable
class StatusToken {
  const StatusToken({
    required this.foreground,
    required this.background,
    required this.icon,
  });

  final Color foreground;
  final Color background;
  final IconData icon;
}

class BrightPathStatusTokens extends ThemeExtension<BrightPathStatusTokens> {
  const BrightPathStatusTokens({
    required this.surface,
    required this.focusRing,
    required this.focusRingWidth,
    required this.statuses,
  });

  final Color surface;
  final Color focusRing;
  final double focusRingWidth;
  final Map<SemanticStatus, StatusToken> statuses;

  StatusToken tokenFor(SemanticStatus s) =>
      statuses[s] ??
      statuses[SemanticStatus.neutral] ??
      light.statuses[SemanticStatus.unknown]!;

  static const light = BrightPathStatusTokens(
    surface: Color(0xFFFFFFFF),
    focusRing: Color(0xFF0B57D0),
    focusRingWidth: 2,
    statuses: {
      SemanticStatus.success: StatusToken(
        foreground: Color(0xFF1B5E20),
        background: Color(0xFFE8F5E9),
        icon: Icons.check_circle_outline,
      ),
      SemanticStatus.warning: StatusToken(
        foreground: Color(0xFF7A4100),
        background: Color(0xFFFFF3E0),
        icon: Icons.warning_amber_outlined,
      ),
      SemanticStatus.error: StatusToken(
        foreground: Color(0xFFB71C1C),
        background: Color(0xFFFFEBEE),
        icon: Icons.error_outline,
      ),
      SemanticStatus.info: StatusToken(
        foreground: Color(0xFF0D47A1),
        background: Color(0xFFE3F2FD),
        icon: Icons.info_outline,
      ),
      SemanticStatus.pending: StatusToken(
        foreground: Color(0xFF4A148C),
        background: Color(0xFFF3E5F5),
        icon: Icons.schedule,
      ),
      SemanticStatus.neutral: StatusToken(
        foreground: Color(0xFF424242),
        background: Color(0xFFEEEEEE),
        icon: Icons.remove_circle_outline,
      ),
      SemanticStatus.unknown: StatusToken(
        foreground: Color(0xFF424242),
        background: Color(0xFFEEEEEE),
        icon: Icons.help_outline,
      ),
    },
  );

  static const dark = BrightPathStatusTokens(
    surface: Color(0xFF121212),
    focusRing: Color(0xFFA8C7FA),
    focusRingWidth: 2,
    statuses: {
      SemanticStatus.success: StatusToken(
        foreground: Color(0xFFA5D6A7),
        background: Color(0xFF1B3A1D),
        icon: Icons.check_circle_outline,
      ),
      SemanticStatus.warning: StatusToken(
        foreground: Color(0xFFFFCC80),
        background: Color(0xFF3E2A00),
        icon: Icons.warning_amber_outlined,
      ),
      SemanticStatus.error: StatusToken(
        foreground: Color(0xFFEF9A9A),
        background: Color(0xFF3B1414),
        icon: Icons.error_outline,
      ),
      SemanticStatus.info: StatusToken(
        foreground: Color(0xFF90CAF9),
        background: Color(0xFF0D2A45),
        icon: Icons.info_outline,
      ),
      SemanticStatus.pending: StatusToken(
        foreground: Color(0xFFCE93D8),
        background: Color(0xFF2E1236),
        icon: Icons.schedule,
      ),
      SemanticStatus.neutral: StatusToken(
        foreground: Color(0xFFE0E0E0),
        background: Color(0xFF2C2C2C),
        icon: Icons.remove_circle_outline,
      ),
      SemanticStatus.unknown: StatusToken(
        foreground: Color(0xFFE0E0E0),
        background: Color(0xFF2C2C2C),
        icon: Icons.help_outline,
      ),
    },
  );

  static BrightPathStatusTokens of(BuildContext context) {
    final theme = Theme.of(context);
    return theme.extension<BrightPathStatusTokens>() ??
        (theme.brightness == Brightness.dark ? dark : light);
  }

  @override
  BrightPathStatusTokens copyWith({
    Color? surface,
    Color? focusRing,
    double? focusRingWidth,
    Map<SemanticStatus, StatusToken>? statuses,
  }) => BrightPathStatusTokens(
    surface: surface ?? this.surface,
    focusRing: focusRing ?? this.focusRing,
    focusRingWidth: focusRingWidth ?? this.focusRingWidth,
    statuses: statuses ?? this.statuses,
  );

  /// Discrete swap: interpolated colours are never contrast-checked, so a
  /// theme transition never shows an unproven intermediate palette.
  @override
  BrightPathStatusTokens lerp(BrightPathStatusTokens? other, double t) =>
      (other == null || t < 0.5) ? this : other;
}
