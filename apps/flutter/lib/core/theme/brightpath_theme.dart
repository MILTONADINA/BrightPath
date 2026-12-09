import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoThemeData;
import 'package:material_ui/material_ui.dart';

import '../ux/semantic_status_tokens.dart';
import 'brightpath_semantic_tokens.dart';
import 'brightpath_status_colors.dart';

export 'brightpath_semantic_tokens.dart'
    show BrightPathSemanticTokens, BrightPathThemeVariant;
export 'brightpath_status_colors.dart'
    show BrightPathStatusColors, brightPathColorScheme;

/// BrightPath Material 3 theme built from the shared semantic tokens
/// (feature 41 FR-011): the same values the web MUI theme reads from
/// `packages/shared/src/tokens/semantic.ts`, carried here as Dart constants.
///
/// Native semantics stay native: Material 3 widgets, with a Cupertino override
/// so Cupertino widgets pick up the same semantic colours. The theme imports
/// no storage, auth or session code (US-41.6).
class BrightPathTheme {
  const BrightPathTheme._();

  static ThemeData get light => forVariant(BrightPathThemeVariant.light);

  static ThemeData get dark => forVariant(BrightPathThemeVariant.dark);

  /// For `MaterialApp.highContrastTheme` (and `highContrastDarkTheme`).
  static ThemeData get highContrast =>
      forVariant(BrightPathThemeVariant.highContrast);

  static ThemeData forVariant(BrightPathThemeVariant variant) {
    final tokens = BrightPathSemanticTokens.of(variant);
    final scheme = brightPathColorScheme(tokens);
    final focusedBorder = OutlineInputBorder(
      borderRadius: BorderRadius.circular(8),
      borderSide: BorderSide(color: tokens.focus, width: 2),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: tokens.surface,
      fontFamily: 'Inter',
      extensions: <ThemeExtension<dynamic>>[
        BrightPathStatusColors.fromTokens(tokens),
        // Feature 40 FR-013: semantic status tokens for native status badges.
        tokens.brightness == Brightness.dark
            ? BrightPathStatusTokens.dark
            : BrightPathStatusTokens.light,
      ],
      cupertinoOverrideTheme: CupertinoThemeData(
        brightness: tokens.brightness,
        primaryColor: tokens.primary,
        primaryContrastingColor: tokens.onPrimary,
        scaffoldBackgroundColor: tokens.surface,
        barBackgroundColor: tokens.surfaceContainer,
      ),
      appBarTheme: const AppBarTheme(centerTitle: false, elevation: 0),
      cardTheme: CardThemeData(
        elevation: 1,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
        focusedBorder: focusedBorder,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 12,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          minimumSize: const Size(double.infinity, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        ),
      ),
    );
  }
}
