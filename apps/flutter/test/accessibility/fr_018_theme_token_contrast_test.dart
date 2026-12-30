// FR-018 (BP-UX-THEME-CONTRACT-001, BP-UX-THEME-CONTRACT-AC-001): semantic
// status/focus tokens stay changeable subject to contrast and cross-script
// proof on Flutter; the check runs on the installed VALUE, never on a mockup
// hex; status is never colour-only; the wire carries semantic values.
import 'package:brightpath/core/ux/semantic_status_badge.dart';
import 'package:brightpath/core/ux/semantic_status_tokens.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_a11y_harness.dart';

void main() {
  group('$kNativeA11yReport FR-018', () {
    test('FR-018: shipped light and dark token values pass contrast', () {
      expect(statusTokenDefects(BrightPathStatusTokens.light), isEmpty);
      expect(statusTokenDefects(BrightPathStatusTokens.dark), isEmpty);
    });

    test('FR-018: a changed token value is judged on that value', () {
      const light = BrightPathStatusTokens.light;
      // A "brand mockup" pale amber on cream: changeable, but it fails.
      final mockup = light.copyWith(
        statuses: {
          ...light.statuses,
          SemanticStatus.warning: const StatusToken(
            foreground: Color(0xFFFFB74D),
            background: Color(0xFFFFF3E0),
            icon: Icons.warning_amber_outlined,
          ),
        },
      );
      expect(statusTokenDefects(mockup), contains('warning:text_contrast'));

      // A different, readable value is accepted: the palette is not frozen.
      final changed = light.copyWith(
        statuses: {
          ...light.statuses,
          SemanticStatus.warning: const StatusToken(
            foreground: Color(0xFF5D3200),
            background: Color(0xFFFFFFFF),
            icon: Icons.warning_amber_outlined,
          ),
        },
      );
      expect(statusTokenDefects(changed), isEmpty);
    });

    test('FR-018: focus ring must meet 3:1 and 2 dp, translucency refused', () {
      const light = BrightPathStatusTokens.light;
      expect(
        statusTokenDefects(light.copyWith(focusRing: const Color(0xFFE0E0E0))),
        contains('focus:non_text_contrast'),
      );
      expect(
        statusTokenDefects(light.copyWith(focusRingWidth: 1)),
        contains('focus:too_thin'),
      );
      expect(
        statusTokenDefects(light.copyWith(focusRing: const Color(0x800B57D0))),
        contains('focus:translucent'),
      );
    });

    test('FR-018: status is never colour-only (distinct icons per status)', () {
      const light = BrightPathStatusTokens.light;
      final sameIcon = light.copyWith(
        statuses: {
          ...light.statuses,
          SemanticStatus.error: StatusToken(
            foreground: light.statuses[SemanticStatus.error]!.foreground,
            background: light.statuses[SemanticStatus.error]!.background,
            icon: Icons.check_circle_outline,
          ),
        },
      );
      expect(
        statusTokenDefects(sameIcon),
        contains(startsWith('error:icon_not_distinct')),
      );
    });

    test('FR-018: wire values are semantic; unknown is never guessed', () {
      expect(semanticStatusFromWire('success'), SemanticStatus.success);
      expect(semanticStatusFromWire(' ERROR '), SemanticStatus.error);
      expect(semanticStatusFromWire('#00FF00'), SemanticStatus.unknown);
      expect(semanticStatusFromWire('unknown'), SemanticStatus.unknown);
      expect(semanticStatusFromWire(null), SemanticStatus.unknown);
    });

    for (final entry in const {
      'Latin': 'Present',
      'Arabic': 'حاضر',
      'Ethiopic': 'ተገኝቷል',
    }.entries) {
      testWidgets(
        'FR-018: badge shows icon + text and passes contrast (${entry.key})',
        (tester) async {
          usePhoneSurface(tester);
          final handle = tester.ensureSemantics();
          await tester.pumpWidget(
            a11yHarness(
              direction: entry.key == 'Arabic'
                  ? TextDirection.rtl
                  : TextDirection.ltr,
              child: Scaffold(
                body: Center(
                  child: SemanticStatusBadge.fromWire(
                    'success',
                    label: entry.value,
                  ),
                ),
              ),
            ),
          );
          expect(find.byIcon(Icons.check_circle_outline), findsOneWidget);
          expect(find.text(entry.value), findsOneWidget);
          expect(find.bySemanticsLabel(entry.value), findsOneWidget);
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        },
      );
    }

    testWidgets('FR-018: dark tokens pass rendered text contrast', (
      tester,
    ) async {
      usePhoneSurface(tester);
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(
            useMaterial3: true,
            brightness: Brightness.dark,
            extensions: const [BrightPathStatusTokens.dark],
          ),
          home: Scaffold(
            body: Column(
              children: [
                for (final s in SemanticStatus.values)
                  SemanticStatusBadge(status: s, label: s.name),
              ],
            ),
          ),
        ),
      );
      await expectLater(tester, meetsGuideline(textContrastGuideline));
      handle.dispose();
    });
  });
}
