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
