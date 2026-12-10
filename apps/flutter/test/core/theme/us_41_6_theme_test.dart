// US-41.6 / FR-011 (BP-UX-NATIVE-TOKENS-001, AC BP-UX-NATIVE-TOKENS-AC-001):
// shared design tokens never share credentials or widgets.
//
// The native theme carries the shared semantic tokens as Dart constants with
// accessible light/dark/high-contrast variants, keeps Material 3 + Cupertino
// semantics, imports no storage/auth/WebView code, and a seeded credential
// canary never appears in token or theme output.
import 'dart:io';

import 'package:brightpath/core/theme/brightpath_theme.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

double _contrast(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la > lb ? la : lb;
  final lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

const _variants = {
  'light': BrightPathThemeVariant.light,
  'dark': BrightPathThemeVariant.dark,
  'high_contrast': BrightPathThemeVariant.highContrast,
};

const _textOnSurface = [
  'onSurface',
  'onSurfaceVariant',
  'primary',
  'success',
  'warning',
  'error',
  'info',
];
const _surfaces = ['surface', 'surfaceContainer'];
const _filled = {
  'onPrimary': 'primary',
  'onSuccess': 'success',
  'onWarning': 'warning',
  'onError': 'error',
  'onInfo': 'info',
};

String _hex(Color c) =>
    '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0').toUpperCase()}';

/// Parses one variant block of `semanticColors` in the shared TS tokens.
Map<String, String> _tsVariant(String source, String variant) {
  final start = source.indexOf(RegExp('\\n  $variant: \\{'));
  expect(start, greaterThan(0), reason: 'variant $variant in semantic.ts');
  final end = source.indexOf('\n  },', start);
  final block = source.substring(start, end);
  return {
    for (final m in RegExp(r"(\w+): '(#[0-9A-F]{6})'").allMatches(block))
      m.group(1)!: m.group(2)!,
  };
}

Iterable<File> _themeSources() =>
    Directory('lib/core/theme')
        .listSync()
        .whereType<File>()
        .where((f) => f.path.endsWith('.dart'));

void main() {
  group('US-41.6 accessible semantic variants', () {
    for (final entry in _variants.entries) {
      final roles = BrightPathSemanticTokens.of(entry.value).byRole;

      test('${entry.key}: text pairs meet 4.5:1 on every surface', () {
        for (final bg in _surfaces) {
          for (final fg in _textOnSurface) {
            expect(
              _contrast(roles[fg]!, roles[bg]!),
              greaterThanOrEqualTo(4.5),
              reason: '$fg/$bg.${entry.key}',
            );
          }
        }
        _filled.forEach((fg, bg) {
          expect(
            _contrast(roles[fg]!, roles[bg]!),
            greaterThanOrEqualTo(4.5),
            reason: '$fg/$bg.${entry.key}',
          );
        });
      });

      test('${entry.key}: focus indicator meets 3:1 on every surface', () {
        for (final bg in _surfaces) {
          expect(
            _contrast(roles['focus']!, roles[bg]!),
            greaterThanOrEqualTo(3),
            reason: 'focus/$bg.${entry.key}',
          );
        }
      });
    }

    test('Dart constants equal the shared TypeScript semantic tokens', () {
      final ts = File('../../packages/shared/src/tokens/semantic.ts')
          .readAsStringSync();
      for (final entry in _variants.entries) {
        final expected = _tsVariant(ts, entry.key);
        final actual = BrightPathSemanticTokens.of(entry.value).byRole;
        expect(
          actual.keys.toSet(),
          expected.keys.toSet(),
          reason: 'roles for ${entry.key}',
        );
        actual.forEach((role, color) {
          expect(_hex(color), expected[role], reason: '$role.${entry.key}');
        });
      }
    });
  });

  group('US-41.6 native semantics preserved', () {
    for (final entry in _variants.entries) {
      test('${entry.key}: Material 3 scheme mirrors the tokens', () {
        final t = BrightPathSemanticTokens.of(entry.value);
        final theme = BrightPathTheme.forVariant(entry.value);
        final s = theme.colorScheme;
        expect(theme.useMaterial3, isTrue);
        expect(theme.brightness, t.brightness);
        expect(s.surface, t.surface);
        expect(s.onSurface, t.onSurface);
        expect(s.onSurfaceVariant, t.onSurfaceVariant);
        expect(s.surfaceContainer, t.surfaceContainer);
        expect(s.primary, t.primary);
        expect(s.onPrimary, t.onPrimary);
        expect(s.error, t.error);
        expect(s.onError, t.onError);
        final status = theme.extension<BrightPathStatusColors>()!;
        expect(status.success, t.success);
        expect(status.onSuccess, t.onSuccess);
        expect(status.warning, t.warning);
        expect(status.onWarning, t.onWarning);
        expect(status.info, t.info);
        expect(status.onInfo, t.onInfo);
        expect(status.focus, t.focus);
        final focused =
            theme.inputDecorationTheme.focusedBorder! as OutlineInputBorder;
        expect(focused.borderSide.color, t.focus);
        expect(focused.borderSide.width, 2);
      });

      test('${entry.key}: Cupertino widgets get the same semantic colours', () {
        final t = BrightPathSemanticTokens.of(entry.value);
        // ThemeData keeps the override as NoDefaultCupertinoThemeData.
        final cupertino = BrightPathTheme.forVariant(entry.value)
            .cupertinoOverrideTheme!;
        expect(cupertino.brightness, t.brightness);
        expect(cupertino.primaryColor, t.primary);
        expect(cupertino.scaffoldBackgroundColor, t.surface);
      });
    }

    test('light, dark and highContrast getters map to their variants', () {
      expect(
        BrightPathTheme.light.colorScheme.surface,
        BrightPathSemanticTokens.light.surface,
      );
      expect(BrightPathTheme.dark.brightness, Brightness.dark);
      expect(
        BrightPathTheme.highContrast.colorScheme.onSurface,
        BrightPathSemanticTokens.highContrast.onSurface,
      );
    });

    test('status colours snap between variants instead of blending', () {
      final a = BrightPathStatusColors.fromTokens(
        BrightPathSemanticTokens.light,
      );
      final b = BrightPathStatusColors.fromTokens(
        BrightPathSemanticTokens.dark,
      );
      expect(a.lerp(b, 0.4), same(a));
      expect(a.lerp(b, 0.6), same(b));
      expect(a.lerp(null, 0.9), same(a));
    });

    test('Flutter targets stay phone-native: no WebView dependency', () {
      final pubspec = File('pubspec.yaml').readAsStringSync();
      expect(
        pubspec,
        isNot(
          matches(
            RegExp(
              r'^\s+(webview_flutter\w*|flutter_inappwebview\w*|'
              r'flutter_webview_plugin|webview_\w+|capacitor\w*|cordova\w*)\s*:',
              multiLine: true,
            ),
          ),
        ),
      );
    });
  });

  group('US-41.6 no credential coupling', () {
    const canary = 'bp-canary-7f3c1e9a-design-token-leak';

    setUp(() {
      FlutterSecureStorage.setMockInitialValues({
        'access_token': canary,
        'refresh_token': canary,
        'sync_user_id': canary,
      });
    });

    test('a seeded credential canary never appears in theme output', () {
      for (final variant in BrightPathThemeVariant.values) {
        final theme = BrightPathTheme.forVariant(variant);
        final rendered = theme.toDiagnosticsNode().toStringDeep();
        expect(rendered.length, greaterThan(1000));
        expect(rendered, isNot(contains(canary)));
        final tokens = BrightPathSemanticTokens.of(variant).byRole.toString();
        expect(tokens, isNot(contains(canary)));
      }
    });

    test('theme sources import no storage, auth, session or WebView code', () {
      final forbidden = RegExp(
        r'''^\s*(import|export)\s+['"](dart:html|package:web/|'''
        r'''package:(flutter_secure_storage|shared_preferences|supabase\w*|'''
        r'''drift\w*|webview\w*|flutter_inappwebview\w*)|'''
        r'''[^'"]*(auth|storage|session|credential)[^'"]*['"])''',
        multiLine: true,
      );
      final sources = _themeSources().toList();
      expect(sources.length, greaterThanOrEqualTo(3));
      for (final file in sources) {
        final src = file.readAsStringSync();
        expect(src, isNot(matches(forbidden)), reason: file.path);
        expect(src, isNot(contains(canary)), reason: file.path);
        expect(src, isNot(contains('localStorage')), reason: file.path);
      }
    });

    test('theme sources never import the shared TypeScript package', () {
      final crossSurface = RegExp(
        r'''^\s*(import|export)\s+['"][^'"]*(packages/shared|\.tsx?['"])''',
        multiLine: true,
      );
      for (final file in _themeSources()) {
        expect(
          file.readAsStringSync(),
          isNot(matches(crossSurface)),
          reason: file.path,
        );
      }
    });
  });
}
