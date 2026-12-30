// test/core/performance/d3_hud_debug_only_test.dart
//
// iOS Simulator dry run 2026-12-18, D3: the performance HUD was shown in
// profile builds too (gated on kReleaseMode) and covered status text in a
// recording. It must show in debug builds only.
//
// `flutter test` always runs a debug build (kDebugMode is a compile-time
// true), so the profile/release path is exercised through the
// @visibleForTesting `debugBuild` flag, and a source pin proves the
// production default is kDebugMode (not !kReleaseMode).

import 'dart:io';
import 'dart:ui' show FrameTiming;

import 'package:brightpath/core/performance/performance_monitor_core.dart';
import 'package:brightpath/core/performance/performance_monitor_hud.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  setUp(() => PerformanceMonitor.instance.clear());
  tearDown(() => PerformanceMonitor.instance.clear());

  Widget host({bool? debugBuild}) => MaterialApp(
        home: Scaffold(
          body: debugBuild == null
              ? const PerformanceHud(child: Text('app-body'))
              : PerformanceHud(
                  debugBuild: debugBuild,
                  child: const Text('app-body'),
                ),
        ),
      );

  testWidgets('not a debug build (profile/release): child only, no HUD',
      (tester) async {
    await tester.pumpWidget(host(debugBuild: false));
    expect(find.text('app-body'), findsOneWidget);
    expect(find.text('FPS '), findsNothing);
    expect(find.textContaining('JANK'), findsNothing);
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('debug build (the default under flutter test): HUD shown',
      (tester) async {
    await tester.pumpWidget(host());
    expect(find.text('app-body'), findsOneWidget);
    expect(find.text('FPS '), findsOneWidget);
    expect(find.textContaining('JANK'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  // Verdict S5 (2026-12-18): "no ticker" outside debug was unpinned (mutant
  // V3a started the ticker and frame tracking in initState regardless).
  // Observables: an active ticker is a transient frame callback; frame
  // tracking records a slow frame reported by the engine's timings report.
  final slowFrame = FrameTiming(
    vsyncStart: 0,
    buildStart: 0,
    buildFinish: 30000,
    rasterStart: 30000,
    rasterFinish: 40000,
    rasterFinishWallTime: 40000,
  );
  void reportSlowFrame(WidgetTester tester) =>
      tester.binding.platformDispatcher.onReportTimings?.call([slowFrame]);

  testWidgets(
      'not a debug build: no ticker and no frame tracking are started',
      (tester) async {
    await tester.pumpWidget(host(debugBuild: false));
    await tester.pump(const Duration(milliseconds: 100));
    expect(tester.binding.transientCallbackCount, 0);
    expect(tester.binding.hasScheduledFrame, isFalse);
    reportSlowFrame(tester);
    expect(PerformanceMonitor.instance.summary.slowFrameCount, 0);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('debug build: the ticker and frame tracking run, then stop',
      (tester) async {
    await tester.pumpWidget(host());
    expect(tester.binding.transientCallbackCount, greaterThan(0));
    reportSlowFrame(tester);
    expect(PerformanceMonitor.instance.summary.slowFrameCount, 1);
    await tester.pumpWidget(const SizedBox.shrink());
    expect(tester.binding.transientCallbackCount, 0);
    reportSlowFrame(tester);
    expect(PerformanceMonitor.instance.summary.slowFrameCount, 1);
  });

  test('production default is kDebugMode, not a release-only gate', () {
    final source = File(
      'lib/core/performance/performance_monitor_hud.dart',
    ).readAsStringSync();
    expect(source, contains('this.debugBuild = kDebugMode'));
    expect(source, contains('if (!widget.debugBuild) return widget.child;'));
    expect(source, isNot(contains('kReleaseMode')));
    expect(source, isNot(contains('kProfileMode')));
  });
}
