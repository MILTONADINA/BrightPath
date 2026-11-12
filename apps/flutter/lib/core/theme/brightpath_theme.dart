import 'package:flutter/material.dart';

import '../ux/semantic_status_tokens.dart';

/// BrightPath Material 3 theme — derived from shared design tokens
/// Matches web MUI theme for visual consistency across surfaces
class BrightPathTheme {
  static const _primaryColor = Color(0xFF0A0A0A);
  static const _secondaryColor = Color(0xFF525252);
  static const _errorColor = Color(0xFFDC143C);
  static const _warningColor = Color(0xFFFF8C00); // ignore: unused_field

  static ThemeData get light => ThemeData(
    useMaterial3: true,
    extensions: const [BrightPathStatusTokens.light],
    colorScheme: ColorScheme.fromSeed(
      seedColor: _primaryColor,
      primary: _primaryColor,
      secondary: _secondaryColor,
      error: _errorColor,
      brightness: Brightness.light,
    ),
    fontFamily: 'Inter',
    appBarTheme: const AppBarTheme(
      centerTitle: false,
      elevation: 0,
    ),
    cardTheme: CardThemeData(
      elevation: 1,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        minimumSize: const Size(double.infinity, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
    ),
  );

  static ThemeData get dark => ThemeData(
    useMaterial3: true,
    extensions: const [BrightPathStatusTokens.dark],
    colorScheme: ColorScheme.fromSeed(
      seedColor: _primaryColor,
      primary: _primaryColor,
      secondary: _secondaryColor,
      error: _errorColor,
      brightness: Brightness.dark,
    ),
    fontFamily: 'Inter',
  );
}
