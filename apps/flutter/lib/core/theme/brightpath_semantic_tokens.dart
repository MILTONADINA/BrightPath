import 'dart:ui' show Brightness, Color;

/// BrightPath semantic colour tokens (feature 41 FR-011, US-41.6).
///
/// The same semantic vocabulary and values as
/// `packages/shared/src/tokens/semantic.ts`, written as Dart constants:
/// Flutter never imports the TypeScript package, and neither surface imports
/// the other's widgets or storage. Every declared contrast pair meets WCAG 2.2
/// AA in every variant (text 4.5:1, focus indicator 3:1).
///
/// Supply-chain rule: this file imports only `dart:ui` for [Color] and
/// [Brightness]. It touches no storage, auth, session or credential code.
enum BrightPathThemeVariant { light, dark, highContrast }

/// One variant's semantic colours.
class BrightPathSemanticTokens {
  const BrightPathSemanticTokens({
    required this.brightness,
    required this.surface,
    required this.surfaceContainer,
    required this.onSurface,
    required this.onSurfaceVariant,
    required this.primary,
    required this.onPrimary,
    required this.success,
    required this.onSuccess,
    required this.warning,
    required this.onWarning,
    required this.error,
    required this.onError,
    required this.info,
    required this.onInfo,
    required this.focus,
  });

  final Brightness brightness;
  final Color surface;
  final Color surfaceContainer;
  final Color onSurface;
  final Color onSurfaceVariant;
  final Color primary;
  final Color onPrimary;
  final Color success;
  final Color onSuccess;
  final Color warning;
  final Color onWarning;
  final Color error;
  final Color onError;
  final Color info;
  final Color onInfo;
  final Color focus;

  static const light = BrightPathSemanticTokens(
    brightness: Brightness.light,
    surface: Color(0xFFFFFFFF),
    surfaceContainer: Color(0xFFF7F7F8),
    onSurface: Color(0xFF0A0A0A),
    onSurfaceVariant: Color(0xFF4B5260),
    primary: Color(0xFF0A0A0A),
    onPrimary: Color(0xFFFFFFFF),
    success: Color(0xFF146C2E),
    onSuccess: Color(0xFFFFFFFF),
    warning: Color(0xFF8A4B00),
    onWarning: Color(0xFFFFFFFF),
    error: Color(0xFFB3261E),
    onError: Color(0xFFFFFFFF),
    info: Color(0xFF0B57D0),
    onInfo: Color(0xFFFFFFFF),
    focus: Color(0xFF0B57D0),
  );

  static const dark = BrightPathSemanticTokens(
    brightness: Brightness.dark,
    surface: Color(0xFF111111),
    surfaceContainer: Color(0xFF1A1A1A),
    onSurface: Color(0xFFE8EAED),
    onSurfaceVariant: Color(0xFFB4B9C0),
    primary: Color(0xFFE8EAED),
    onPrimary: Color(0xFF0A0A0A),
    success: Color(0xFF6DD58C),
    onSuccess: Color(0xFF00391A),
    warning: Color(0xFFFFB95C),
    onWarning: Color(0xFF3F2500),
    error: Color(0xFFF2B8B5),
    onError: Color(0xFF601410),
    info: Color(0xFFA8C7FA),
    onInfo: Color(0xFF062E6F),
    focus: Color(0xFFA8C7FA),
  );

  /// Light-based high contrast, matching the portal's `high_contrast`.
  static const highContrast = BrightPathSemanticTokens(
    brightness: Brightness.light,
    surface: Color(0xFFFFFFFF),
    surfaceContainer: Color(0xFFFFFFFF),
    onSurface: Color(0xFF000000),
    onSurfaceVariant: Color(0xFF1F1F1F),
    primary: Color(0xFF000000),
    onPrimary: Color(0xFFFFFFFF),
    success: Color(0xFF004D1A),
    onSuccess: Color(0xFFFFFFFF),
    warning: Color(0xFF5C3200),
    onWarning: Color(0xFFFFFFFF),
    error: Color(0xFF8C0009),
    onError: Color(0xFFFFFFFF),
    info: Color(0xFF00327D),
    onInfo: Color(0xFFFFFFFF),
    focus: Color(0xFF0000C8),
  );

  static BrightPathSemanticTokens of(BrightPathThemeVariant variant) =>
      switch (variant) {
        BrightPathThemeVariant.light => light,
        BrightPathThemeVariant.dark => dark,
        BrightPathThemeVariant.highContrast => highContrast,
      };

  /// Role name -> colour, in the shared package's role vocabulary.
  Map<String, Color> get byRole => {
    'surface': surface,
    'surfaceContainer': surfaceContainer,
    'onSurface': onSurface,
    'onSurfaceVariant': onSurfaceVariant,
    'primary': primary,
    'onPrimary': onPrimary,
    'success': success,
    'onSuccess': onSuccess,
    'warning': warning,
    'onWarning': onWarning,
    'error': error,
    'onError': onError,
    'info': info,
    'onInfo': onInfo,
    'focus': focus,
  };
}
