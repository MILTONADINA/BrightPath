import 'package:material_ui/material_ui.dart';

import 'brightpath_semantic_tokens.dart';

/// Material 3 [ColorScheme] built from one semantic token variant.
///
/// Every role is set explicitly (no `fromSeed`), so a generated tonal palette
/// can never shift a value below its WCAG contrast.
ColorScheme brightPathColorScheme(BrightPathSemanticTokens t) => ColorScheme(
  brightness: t.brightness,
  primary: t.primary,
  onPrimary: t.onPrimary,
  secondary: t.onSurfaceVariant,
  onSecondary: t.surface,
  tertiary: t.info,
  onTertiary: t.onInfo,
  error: t.error,
  onError: t.onError,
  surface: t.surface,
  onSurface: t.onSurface,
  onSurfaceVariant: t.onSurfaceVariant,
  surfaceContainer: t.surfaceContainer,
  outline: t.onSurfaceVariant,
);

/// Status and focus colours Material 3 has no [ColorScheme] slot for.
///
/// Read with `Theme.of(context).extension<BrightPathStatusColors>()`. Status
/// is never colour-only: callers pair these with text and an icon.
@immutable
class BrightPathStatusColors extends ThemeExtension<BrightPathStatusColors> {
  const BrightPathStatusColors({
    required this.success,
    required this.onSuccess,
    required this.warning,
    required this.onWarning,
    required this.info,
    required this.onInfo,
    required this.focus,
  });

  factory BrightPathStatusColors.fromTokens(BrightPathSemanticTokens t) =>
      BrightPathStatusColors(
        success: t.success,
        onSuccess: t.onSuccess,
        warning: t.warning,
        onWarning: t.onWarning,
        info: t.info,
        onInfo: t.onInfo,
        focus: t.focus,
      );

  final Color success;
  final Color onSuccess;
  final Color warning;
  final Color onWarning;
  final Color info;
  final Color onInfo;

  /// Keyboard/switch-access focus indicator (>= 3:1 on every surface).
  final Color focus;

  @override
  BrightPathStatusColors copyWith({
    Color? success,
    Color? onSuccess,
    Color? warning,
    Color? onWarning,
    Color? info,
    Color? onInfo,
    Color? focus,
  }) => BrightPathStatusColors(
    success: success ?? this.success,
    onSuccess: onSuccess ?? this.onSuccess,
    warning: warning ?? this.warning,
    onWarning: onWarning ?? this.onWarning,
    info: info ?? this.info,
    onInfo: onInfo ?? this.onInfo,
    focus: focus ?? this.focus,
  );

  /// Theme switches snap rather than blend: an interpolated midpoint between
  /// two accessible variants is not itself contrast-checked.
  @override
  BrightPathStatusColors lerp(
    covariant ThemeExtension<BrightPathStatusColors>? other,
    double t,
  ) {
    if (other is! BrightPathStatusColors) return this;
    return t < 0.5 ? this : other;
  }
}
