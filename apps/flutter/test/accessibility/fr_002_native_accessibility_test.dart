// FR-002 (BP-UX-ACCESSIBILITY-001, BP-GLOBAL-AC-008): native flows have
// testable semantics, focus, scaling, contrast, 48 dp targets, keyboard and
// screen-reader operation, RTL and reduced-motion behaviour. This is the
// native report; web (WCAG 2.2 AA) results are produced and reported apart.
import 'package:brightpath/core/ux/motion_and_targets.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_a11y_harness.dart';

void main() {
  group('$kNativeA11yReport FR-002', () {
    testWidgets('FR-002: every tap target is at least 48 dp and labelled', (
      tester,
    ) async {
      usePhoneSurface(tester);
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        a11yHarness(child: const NativeA11yProbeScreen()),
      );

      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      final control = tester.getSize(find.byKey(const Key('custom-control')));
      expect(control.width, greaterThanOrEqualTo(kMinTapTarget));
      expect(control.height, greaterThanOrEqualTo(kMinTapTarget));
      handle.dispose();
    });

    testWidgets('FR-002: screen-reader semantics name controls and content', (
      tester,
    ) async {
      usePhoneSurface(tester);
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        a11yHarness(child: const NativeA11yProbeScreen()),
      );

      expect(
        tester.getSemantics(find.byKey(const Key('custom-control'))),
        containsSemantics(
          label: 'Show details',
          isButton: true,
          hasEnabledState: true,
          isEnabled: true,
          isFocusable: true,
          hasTapAction: true,
        ),
      );
      expect(find.bySemanticsLabel('Present'), findsOneWidget);
      expect(find.bySemanticsLabel('Wanjiru'), findsOneWidget);
      expect(
        find.bySemanticsLabel('Admission number: ADM-2026-0042'),
        findsOneWidget,
      );
      // The icon-only control is named by its tooltip, which the platform
      // announces as the control's accessible name.
      expect(find.byTooltip('Refresh'), findsOneWidget);
      expect(
        tester.getSemantics(find.byTooltip('Refresh')),
        containsSemantics(tooltip: 'Refresh', isButton: true),
      );
      handle.dispose();
    });

    testWidgets('FR-002: keyboard reaches and activates the custom control', (
      tester,
    ) async {
      usePhoneSurface(tester);
      await tester.pumpWidget(
        a11yHarness(child: const NativeA11yProbeScreen()),
      );
      final state = tester.state<NativeA11yProbeScreenState>(
        find.byType(NativeA11yProbeScreen),
      );

      final controlFocus = _controlFocusNode(tester);
      var guard = 0;
      while (!controlFocus.hasPrimaryFocus && guard++ < 20) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pump();
      }
      expect(
        controlFocus.hasPrimaryFocus,
        isTrue,
        reason: 'Tab traversal never reached the control',
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(state.customTaps, 1);
    });

    testWidgets('FR-002: text scale 2.0 on a 360 dp phone loses no content', (
      tester,
    ) async {
      usePhoneSurface(tester);
      await tester.pumpWidget(
        a11yHarness(textScale: 2.0, child: const NativeA11yProbeScreen()),
      );
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull, reason: 'overflow at 200% text');
      await tester.scrollUntilVisible(
        find.byKey(const Key('primary-action')),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Save register'), findsOneWidget);
      expect(find.text('Present'), findsOneWidget);
      final button = tester.getSize(find.byKey(const Key('primary-action')));
      expect(button.height, greaterThanOrEqualTo(kMinTapTarget));
    });

    testWidgets('FR-002: right-to-left mirrors layout but not identifiers', (
      tester,
    ) async {
      usePhoneSurface(tester);
      await tester.pumpWidget(
        a11yHarness(child: const NativeA11yProbeScreen()),
      );
      final ltrIcon = tester.getCenter(find.byIcon(Icons.check_circle_outline));
      final ltrText = tester.getCenter(find.text('Present'));
      expect(ltrIcon.dx, lessThan(ltrText.dx));

      await tester.pumpWidget(
        a11yHarness(
          direction: TextDirection.rtl,
          child: const NativeA11yProbeScreen(),
        ),
      );
      await tester.pump();
      final rtlIcon = tester.getCenter(find.byIcon(Icons.check_circle_outline));
      final rtlText = tester.getCenter(find.text('Present'));
      expect(rtlIcon.dx, greaterThan(rtlText.dx), reason: 'icon leads in RTL');
      final badge = tester.getRect(find.byKey(const Key('status-badge')));
      expect(
        badge.right,
        closeTo(360 - 16, 0.5),
        reason: 'start edge is right',
      );

      final idText = tester.widget<SelectableText>(
        find.descendant(
          of: find.byKey(const Key('admission-id')),
          matching: find.byType(SelectableText),
        ),
      );
      expect(idText.textDirection, TextDirection.ltr);
    });

    testWidgets('FR-002: reduced motion removes non-essential animation', (
      tester,
    ) async {
      usePhoneSurface(tester);
      await tester.pumpWidget(
        a11yHarness(
          disableAnimations: true,
          child: const NativeA11yProbeScreen(),
        ),
      );
      final ctx = tester.element(find.byType(NativeA11yProbeScreen));
      expect(reduceMotion(ctx), isTrue);
      expect(
        motionDuration(ctx, const Duration(milliseconds: 300)),
        Duration.zero,
      );

      tester
          .state<NativeA11yProbeScreenState>(find.byType(NativeA11yProbeScreen))
          .toggleDetails();
      await tester.pump();
      expect(tester.hasRunningAnimations, isFalse);
      final opacity = tester.widget<AnimatedOpacity>(
        find.byKey(const Key('details')),
      );
      expect(opacity.duration, Duration.zero);
    });

    testWidgets('FR-002: without reduced motion the same transition animates', (
      tester,
    ) async {
      usePhoneSurface(tester);
      await tester.pumpWidget(
        a11yHarness(child: const NativeA11yProbeScreen()),
      );
      tester
          .state<NativeA11yProbeScreenState>(find.byType(NativeA11yProbeScreen))
          .toggleDetails();
      await tester.pump();
      expect(tester.hasRunningAnimations, isTrue);
      await tester.pumpAndSettle();
    });

    testWidgets('FR-002: visible focus ring uses the focus token', (
      tester,
    ) async {
      usePhoneSurface(tester);
      FocusManager.instance.highlightStrategy =
          FocusHighlightStrategy.alwaysTraditional;
      addTearDown(
        () => FocusManager.instance.highlightStrategy =
            FocusHighlightStrategy.automatic,
      );
      await tester.pumpWidget(
        a11yHarness(child: const NativeA11yProbeScreen()),
      );
      _controlFocusNode(tester).requestFocus();
      await tester.pumpAndSettle();

      final box = tester.widget<AnimatedContainer>(
        find.descendant(
          of: find.byKey(const Key('custom-control')),
          matching: find.byType(AnimatedContainer),
        ),
      );
      final border = (box.decoration! as BoxDecoration).border! as Border;
      expect(border.top.color, const Color(0xFF0B57D0));
      expect(border.top.width, greaterThanOrEqualTo(2));
    });
  });
}

/// The focus node owned by the custom control's FocusableActionDetector:
/// the nearest Focus above the control's AnimatedContainer.
FocusNode _controlFocusNode(WidgetTester tester) => Focus.of(
      tester.element(
        find.descendant(
          of: find.byKey(const Key('custom-control')),
          matching: find.byType(AnimatedContainer),
        ),
      ),
    );
