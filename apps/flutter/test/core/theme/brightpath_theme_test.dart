import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/theme/brightpath_theme.dart';

void main() {
  group('BrightPathTheme.light', () {
    late ThemeData light;

    setUpAll(() {
      light = BrightPathTheme.light;
    });

    test('uses Material 3', () {
      expect(light.useMaterial3, isTrue);
    });

    test('fontFamily is Inter', () {
      expect(light.textTheme.bodyMedium?.fontFamily, 'Inter');
    });

    test('brightness is light', () {
      expect(light.brightness, Brightness.light);
    });

    test('primary color is 0xFF0A0A0A', () {
      expect(light.colorScheme.primary, const Color(0xFF0A0A0A));
    });

    test('error color is the accessible semantic error 0xFFB3261E', () {
      expect(light.colorScheme.error, const Color(0xFFB3261E));
    });

    test('AppBar elevation is 0', () {
      expect(light.appBarTheme.elevation, 0);
    });

    test('AppBar is not center-titled', () {
      expect(light.appBarTheme.centerTitle, isFalse);
    });

    test('Card has elevation 1', () {
      expect(light.cardTheme.elevation, 1.0);
    });

    test('Card has rounded corners of radius 12', () {
      final shape = light.cardTheme.shape as RoundedRectangleBorder;
      final radius = (shape.borderRadius as BorderRadius).topLeft.x;
      expect(radius, 12.0);
    });

    test('InputDecoration has rounded border of radius 8', () {
      final border = light.inputDecorationTheme.border as OutlineInputBorder;
      expect(border.borderRadius.topLeft.x, 8.0);
    });

    test('InputDecoration has symmetric content padding', () {
      final padding = light.inputDecorationTheme.contentPadding as EdgeInsets;
      expect(padding.left, 16.0);
      expect(padding.right, 16.0);
      expect(padding.top, 12.0);
      expect(padding.bottom, 12.0);
    });

    test('ElevatedButton minimum height is 48', () {
      final style = light.elevatedButtonTheme.style!;
      final size = style.minimumSize?.resolve({});
      expect(size?.height, 48.0);
    });

    test('ElevatedButton minimum width is double.infinity', () {
      final style = light.elevatedButtonTheme.style!;
      final size = style.minimumSize?.resolve({});
      expect(size?.width, double.infinity);
    });
  });

  group('BrightPathTheme.dark', () {
    late ThemeData dark;

    setUpAll(() {
      dark = BrightPathTheme.dark;
    });

    test('uses Material 3', () {
      expect(dark.useMaterial3, isTrue);
    });

    test('fontFamily is Inter', () {
      expect(dark.textTheme.bodyMedium?.fontFamily, 'Inter');
    });

    test('brightness is dark', () {
      expect(dark.brightness, Brightness.dark);
    });

    // FR-011: a near-black primary on the dark surface was ~1.1:1; the dark
    // variant uses the light ink, matching the portal's dark palette.
    test('primary color is the light ink 0xFFE8EAED', () {
      expect(dark.colorScheme.primary, const Color(0xFFE8EAED));
    });
  });

  group('BrightPathTheme light vs dark', () {
    test('light and dark themes have different brightness', () {
      expect(BrightPathTheme.light.brightness, isNot(BrightPathTheme.dark.brightness));
    });

    test('each theme takes its primary from its own semantic variant', () {
      expect(
        BrightPathTheme.light.colorScheme.primary,
        BrightPathSemanticTokens.light.primary,
      );
      expect(
        BrightPathTheme.dark.colorScheme.primary,
        BrightPathSemanticTokens.dark.primary,
      );
    });
  });
}
