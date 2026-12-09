// test/core/performance/performance_monitor_hud_coverage_test.dart
//
// Widget coverage for PerformanceHud and its private _HudPanel.
//
// The HUD is a pure widget — it has no Riverpod / API / Supabase
// dependencies. It drives a Ticker (SingleTickerProviderStateMixin) that
// recomputes an FPS estimate and a PerformanceSummary snapshot every
// one-second boundary, and renders a translucent _HudPanel showing FPS, API
// latency, NAV latency, and JANK count.
//
// Branches exercised here:
//   * build() non-release path → Stack + Positioned + IgnorePointer + _HudPanel
//   * _onTick() sub-second path (no setState) → _frameCount accumulates
//   * _onTick() one-second-boundary path (setState) → _fps + _summary refresh
//   * _HudPanel._fpsColor() green (>=55, the default _fps == 60)
//   * _HudPanel._fpsColor() red (<30) after a low-frame-count second boundary
//   * dispose() → ticker disposal + detachFrameTracking (no assertion throw)
//
// Determinism: time is advanced only through tester.pump(Duration), which
// fires the ticker with a known cumulative elapsed value. No wall-clock,
// network, or platform-channel dependencies.

import 'package:brightpath/core/performance/performance_monitor_core.dart';
import 'package:brightpath/core/performance/performance_monitor_hud.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  // The HUD reads/writes the global PerformanceMonitor singleton via
  // attach/detachFrameTracking and summary. Reset it between tests so each
  // case starts from a clean ring buffer.
  setUp(() => PerformanceMonitor.instance.clear());
  tearDown(() => PerformanceMonitor.instance.clear());

  Widget host(Widget child) => MaterialApp(
        home: Scaffold(
          body: PerformanceHud(child: child),
        ),
      );

  // The FPS value Text is the only Text styled with FontWeight.bold, so it
  // can be located unambiguously regardless of the (timing-dependent) number
  // it renders. Returns the bold FPS Text widget.
  Text fpsValueText(WidgetTester tester) {
    final candidates = tester
        .widgetList<Text>(find.byType(Text))
        .where((t) => t.style?.fontWeight == FontWeight.bold)
        .toList();
    expect(candidates, hasLength(1));
    return candidates.single;
  }

  group('PerformanceHud build (debug/profile path)', () {
    testWidgets('wraps child in a Stack with an IgnorePointer HUD overlay',
        (tester) async {
      await tester.pumpWidget(host(const Text('app-body')));

      // Child content remains visible beneath the overlay.
      expect(find.text('app-body'), findsOneWidget);

      // The overlay scaffolding is present. The HUD adds exactly one
      // Positioned (top-right) whose subtree is wrapped in an IgnorePointer
      // so the overlay never intercepts touches. Note: a MaterialApp route's
      // _ModalScope renders its own IgnorePointer, so we scope the assertion
      // to the HUD's Positioned rather than counting IgnorePointers globally.
      expect(find.byType(Stack), findsWidgets);
      expect(find.byType(Positioned), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(Positioned),
          matching: find.byType(IgnorePointer),
        ),
        findsOneWidget,
      );

      // Default _fps is 60 → green branch label rendered.
      expect(find.text('60'), findsOneWidget);
      expect(find.text('FPS '), findsOneWidget);

      // Empty summary → all averages/counts are zero.
      expect(find.text('API  0ms avg'), findsOneWidget);
      expect(find.text('NAV  0ms avg'), findsOneWidget);
      expect(find.text('JANK 0'), findsOneWidget);

      // Default _fps (60) is in the green band (>= 55).
      final fpsText = fpsValueText(tester);
      expect(fpsText.data, '60');
      expect(fpsText.style?.color, Colors.greenAccent);
      expect(fpsText.style?.fontWeight, FontWeight.bold);

      // Tear down cleanly to exercise dispose() (ticker + detach).
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('PerformanceHud ticker → one-second boundary', () {
    testWidgets('refreshes FPS + summary at the second boundary (red band)',
        (tester) async {
      // Seed the monitor so the post-boundary summary snapshot is non-zero.
      PerformanceMonitor.instance.recordApiCall('/x', 120);
      PerformanceMonitor.instance.startTimer('route');
      PerformanceMonitor.instance.endScreenLoad('route');

      await tester.pumpWidget(host(const Text('app-body')));

      // Sub-second ticks: each pump fires _onTick once, accumulating
      // _frameCount, but elapsed.inSeconds stays 0 so no setState fires.
      // A handful of small pumps keeps the per-second frame count low, then
      // one pump crosses into second 1 so _onTick sets _fps = _frameCount.
      // Total frames stay well under 30 → red band, with margin for any
      // one-tick scheduling drift.
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pump(const Duration(milliseconds: 100));

      // Cross into second 1 (elapsed 1100ms): _onTick fires setState and
      // refreshes both _fps and the summary snapshot.
      await tester.pump(const Duration(milliseconds: 800));

      final fpsText = fpsValueText(tester);
      expect(fpsText.style?.color, Colors.redAccent);
      expect(int.parse(fpsText.data!), lessThan(30));

      // Summary snapshot picked up the seeded samples.
      expect(find.text('API  120ms avg'), findsOneWidget);
      expect(find.textContaining('NAV '), findsOneWidget);
      expect(find.text('JANK 0'), findsOneWidget);

      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('orange band renders for a mid-range FPS (>=30, <55)',
        (tester) async {
      await tester.pumpWidget(host(const Text('app-body')));

      // Drive 39 sub-second ticks (39 * 20ms = 780ms, still in second 0),
      // then one boundary tick that crosses into second 1. _fps lands at ~40
      // — comfortably inside the orange band [30, 55) with margin for any
      // one-tick scheduling drift on either edge.
      for (var i = 0; i < 39; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      await tester.pump(const Duration(milliseconds: 240));

      final fpsText = fpsValueText(tester);
      expect(fpsText.style?.color, Colors.orangeAccent);
      final fps = int.parse(fpsText.data!);
      expect(fps, greaterThanOrEqualTo(30));
      expect(fps, lessThan(55));

      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('PerformanceHud dispose', () {
    testWidgets('disposes ticker and detaches frame tracking without error',
        (tester) async {
      await tester.pumpWidget(host(const Text('app-body')));
      expect(find.byType(PerformanceHud), findsOneWidget);

      // Replacing the tree triggers _HudPanelState.dispose():
      // _ticker.dispose() + PerformanceMonitor.detachFrameTracking().
      // detach must not throw (it matches the initState attach).
      await tester.pumpWidget(const SizedBox.shrink());
      expect(find.byType(PerformanceHud), findsNothing);
    });
  });
}
