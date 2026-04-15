import 'package:flutter/material.dart';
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

    test('error color is crimson 0xFFDC143C', () {
      expect(light.colorScheme.error, const Color(0xFFDC143C));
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
      final size = style.minimumSize?.resolve({}) as Size?;
      expect(size?.height, 48.0);
    });

    test('ElevatedButton minimum width is double.infinity', () {
      final style = light.elevatedButtonTheme.style!;
      final size = style.minimumSize?.resolve({}) as Size?;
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

    test('primary color is 0xFF0A0A0A', () {
      expect(dark.colorScheme.primary, const Color(0xFF0A0A0A));
    });
  });

  group('BrightPathTheme light vs dark', () {
    test('light and dark themes have different brightness', () {
      expect(BrightPathTheme.light.brightness, isNot(BrightPathTheme.dark.brightness));
    });

    test('both themes have the same primary color', () {
      expect(
        BrightPathTheme.light.colorScheme.primary,
        BrightPathTheme.dark.colorScheme.primary,
      );
    });
  });
}
