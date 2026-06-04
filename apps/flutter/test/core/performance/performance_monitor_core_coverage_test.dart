// test/core/performance/performance_monitor_core_coverage_test.dart
//
// Supplemental coverage for PerformanceMonitor branches not exercised by the
// existing core/summary tests:
//   * slow API-call debugPrint branch (durationMs > 2000)
//   * attachFrameTracking / detachFrameTracking (non-release no-op safety)
//   * _onFrameTimings slow-frame recording (buildMs > 16) via the registered
//     timings callback
//   * _onFrameTimings fast-frame path (buildMs <= 16) records nothing
//   * ring-buffer eviction across mixed sample types
//
// Imports the core file directly (not the barrel) so coverage is attributed to
// performance_monitor_core.dart.

import 'dart:ui' show FrameTiming;

import 'package:brightpath/core/performance/performance_monitor_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter_test/flutter_test.dart';

/// Build a synthetic [FrameTiming] whose build duration is [buildMicros] and
/// raster duration is [rasterMicros] (both in microseconds). The production
/// code sums `buildDuration.inMilliseconds + rasterDuration.inMilliseconds`.
FrameTiming _frameTiming({
  required int buildMicros,
  required int rasterMicros,
}) {
  // Monotonically increasing phase markers (microseconds from an arbitrary
  // epoch). buildFinish - buildStart = buildMicros;
  // rasterFinish - rasterStart = rasterMicros.
  const int vsyncStart = 0;
  const int buildStart = 0;
  final int buildFinish = buildStart + buildMicros;
  final int rasterStart = buildFinish;
  final int rasterFinish = rasterStart + rasterMicros;
  return FrameTiming(
    vsyncStart: vsyncStart,
    buildStart: buildStart,
    buildFinish: buildFinish,
    rasterStart: rasterStart,
    rasterFinish: rasterFinish,
    rasterFinishWallTime: rasterFinish,
  );
}

/// Drive the timings callbacks that [PerformanceMonitor.attachFrameTracking]
/// registered via [SchedulerBinding.addTimingsCallback]. That call wires the
/// platform dispatcher's [onReportTimings] to the scheduler's fan-out, which in
/// turn invokes the monitor's private `_onFrameTimings`.
void _dispatchTimings(List<FrameTiming> timings) {
  final cb = SchedulerBinding.instance.platformDispatcher.onReportTimings;
  cb?.call(timings);
}

void main() {
  // Needed for SchedulerBinding.instance and platformDispatcher access.
  TestWidgetsFlutterBinding.ensureInitialized();

  late PerformanceMonitor monitor;

  setUp(() {
    monitor = PerformanceMonitor.instance;
    monitor.clear();
  });

  tearDown(() {
    // NOTE: do NOT call detachFrameTracking() here. SchedulerBinding's
    // removeTimingsCallback asserts that the callback was previously added,
    // so an unconditional detach would throw in every test that never
    // attached. Tests that DO attach register their own symmetric detach via
    // addTearDown(), guaranteeing exactly one removeTimingsCallback per add.
    monitor.clear();
  });

  /// Attach frame tracking for the current test and schedule a single matching
  /// detach so add/remove stay balanced (avoids the SchedulerBinding
  /// `_timingsCallbacks.contains(callback)` assertion).
  void attachFrameTrackingForTest() {
    monitor.attachFrameTracking();
    addTearDown(monitor.detachFrameTracking);
  }

  group('slow-threshold debugPrint branches', () {
    test('recordApiCall over 2000ms still records exactly one sample', () {
      monitor.recordApiCall('/slow', 2500);

      expect(monitor.samples.length, 1);
      expect(monitor.samples.single.type, PerformanceSampleType.apiCall);
      expect(monitor.samples.single.durationMs, 2500);
      expect(monitor.summary.avgApiMs, 2500);
    });

    test('recordApiCall exactly at 2000ms records but skips slow branch', () {
      monitor.recordApiCall('/edge', 2000); // not > 2000
      expect(monitor.samples.single.durationMs, 2000);
    });

    test('slow API call emits a "Slow API call" debugPrint message', () {
      final captured = <String>[];
      final original = debugPrint;
      debugPrint = (String? message, {int? wrapWidth}) {
        if (message != null) captured.add(message);
      };
      try {
        monitor.recordApiCall('/very-slow', 9999);
      } finally {
        debugPrint = original;
      }

      expect(
        captured.any(
          (m) => m.contains('Slow API call') && m.contains('/very-slow'),
        ),
        isTrue,
      );
    });

    test('endScreenLoad records a screenLoad sample', () {
      monitor.startTimer('heavy-route');
      monitor.endScreenLoad('heavy-route');

      expect(monitor.samples.single.type, PerformanceSampleType.screenLoad);
      expect(monitor.samples.single.durationMs, greaterThanOrEqualTo(0));
    });
  });

  group('frame tracking', () {
    test('slow frame (>16ms) is recorded as a slowFrame sample', () {
      attachFrameTrackingForTest();

      // 20ms build + 10ms raster = 30ms total, well over the 16ms budget.
      final slow = _frameTiming(
        buildMicros: 20 * Duration.microsecondsPerMillisecond,
        rasterMicros: 10 * Duration.microsecondsPerMillisecond,
      );
      _dispatchTimings(<FrameTiming>[slow]);

      final slowSamples = monitor.samples
          .where((s) => s.type == PerformanceSampleType.slowFrame)
          .toList();
      expect(slowSamples, isNotEmpty);
      expect(slowSamples.first.label, 'frame');
      expect(slowSamples.first.durationMs, greaterThan(16));
      expect(monitor.summary.slowFrameCount, slowSamples.length);
    });

    test('fast frame (<=16ms) is ignored', () {
      attachFrameTrackingForTest();

      // 5ms build + 5ms raster = 10ms total, within the 16ms budget.
      final fast = _frameTiming(
        buildMicros: 5 * Duration.microsecondsPerMillisecond,
        rasterMicros: 5 * Duration.microsecondsPerMillisecond,
      );
      _dispatchTimings(<FrameTiming>[fast]);

      expect(
        monitor.samples
            .where((s) => s.type == PerformanceSampleType.slowFrame),
        isEmpty,
      );
      expect(monitor.summary.slowFrameCount, 0);
    });

    test('boundary frame at exactly 16ms is ignored (not > 16)', () {
      attachFrameTrackingForTest();

      final boundary = _frameTiming(
        buildMicros: 16 * Duration.microsecondsPerMillisecond,
        rasterMicros: 0,
      );
      _dispatchTimings(<FrameTiming>[boundary]);

      expect(monitor.summary.slowFrameCount, 0);
    });

    test('multiple timings in one report are each evaluated', () {
      attachFrameTrackingForTest();

      final slowA = _frameTiming(
        buildMicros: 18 * Duration.microsecondsPerMillisecond,
        rasterMicros: 0,
      );
      final fast = _frameTiming(
        buildMicros: 2 * Duration.microsecondsPerMillisecond,
        rasterMicros: 2 * Duration.microsecondsPerMillisecond,
      );
      final slowB = _frameTiming(
        buildMicros: 0,
        rasterMicros: 25 * Duration.microsecondsPerMillisecond,
      );
      _dispatchTimings(<FrameTiming>[slowA, fast, slowB]);

      final slowSamples = monitor.samples
          .where((s) => s.type == PerformanceSampleType.slowFrame)
          .toList();
      expect(slowSamples.length, 2);
      expect(monitor.summary.slowFrameCount, 2);
    });
  });

  group('summary with mixed and slow-frame samples', () {
    test('summary aggregates api, screen, and slow-frame counts', () {
      attachFrameTrackingForTest();

      monitor.recordApiCall('/a', 100);
      monitor.recordApiCall('/b', 300);
      monitor.startTimer('route');
      monitor.endScreenLoad('route');

      final slow = _frameTiming(
        buildMicros: 30 * Duration.microsecondsPerMillisecond,
        rasterMicros: 0,
      );
      _dispatchTimings(<FrameTiming>[slow]);

      final s = monitor.summary;
      expect(s.avgApiMs, 200); // (100+300)/2
      expect(s.avgScreenMs, greaterThanOrEqualTo(0));
      expect(s.slowFrameCount, greaterThanOrEqualTo(1));
      // 2 api + 1 screen + >=1 frame.
      expect(s.sampleCount, greaterThanOrEqualTo(4));
    });
  });

  group('ring buffer eviction across types', () {
    test('eviction keeps newest 200 across mixed slow frames', () {
      attachFrameTrackingForTest();

      // 150 API calls then 60 slow frames = 210 records → evict 10 oldest.
      for (int i = 0; i < 150; i++) {
        monitor.recordApiCall('/ep-$i', i + 1);
      }
      final slow = _frameTiming(
        buildMicros: 20 * Duration.microsecondsPerMillisecond,
        rasterMicros: 0,
      );
      for (int i = 0; i < 60; i++) {
        _dispatchTimings(<FrameTiming>[slow]);
      }

      expect(monitor.samples.length, 200);
      // The oldest API samples (/ep-0 .. /ep-9) should have been evicted.
      expect(monitor.samples.any((s) => s.label == '/ep-0'), isFalse);
      // Newest entries are slow frames.
      expect(monitor.samples.last.type, PerformanceSampleType.slowFrame);
    });
  });
}
