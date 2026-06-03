import 'dart:collection';
import 'dart:developer' as developer;
import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';

// ---------------------------------------------------------------------------
// Data types
// ---------------------------------------------------------------------------

/// A single recorded metric sample.
class PerformanceSample {
  final String label;
  final int durationMs;
  final DateTime recordedAt;
  final PerformanceSampleType type;

  const PerformanceSample({
    required this.label,
    required this.durationMs,
    required this.recordedAt,
    required this.type,
  });
}

enum PerformanceSampleType { screenLoad, apiCall, slowFrame }

// ---------------------------------------------------------------------------
// PerformanceMonitor — lightweight, in-memory ring buffer
// ---------------------------------------------------------------------------

/// Tracks screen load times, API response times, and slow frames.
///
/// - Only accumulates data; never writes to disk (lightweight).
/// - Debug/profile builds: also hooks into SchedulerBinding for slow frames.
/// - Release builds: frame tracking is disabled to avoid overhead.
class PerformanceMonitor {
  PerformanceMonitor._();

  static final PerformanceMonitor instance = PerformanceMonitor._();

  /// Maximum number of samples kept in memory (circular eviction).
  static const int _maxSamples = 200;

  final Queue<PerformanceSample> _samples = Queue<PerformanceSample>();

  /// Wall-clock timestamps keyed by an arbitrary label (used for start/end).
  final Map<String, DateTime> _pendingTimers = {};

  // ── Public API ──────────────────────────────────────────────────────────

  /// Start timing a named operation.
  void startTimer(String label) {
    _pendingTimers[label] = DateTime.now();
  }

  /// End a named timer and record a [PerformanceSampleType.screenLoad] sample.
  void endScreenLoad(String routeName) {
    final start = _pendingTimers.remove(routeName);
    if (start == null) return;
    final ms = DateTime.now().difference(start).inMilliseconds;
    _record(
      label: routeName,
      durationMs: ms,
      type: PerformanceSampleType.screenLoad,
    );
    if (ms > 300) {
      debugPrint('[Perf] Slow screen load: $routeName took ${ms}ms');
    }
  }

  /// Record an API call result (call after response received).
  void recordApiCall(String endpoint, int durationMs) {
    _record(
      label: endpoint,
      durationMs: durationMs,
      type: PerformanceSampleType.apiCall,
    );
    if (durationMs > 2000) {
      debugPrint('[Perf] Slow API call: $endpoint took ${durationMs}ms');
    }
  }

  /// Read-only snapshot of all buffered samples (newest last).
  List<PerformanceSample> get samples => List.unmodifiable(_samples);

  /// Summary statistics for the debug overlay.
  PerformanceSummary get summary {
    if (_samples.isEmpty) {
      return const PerformanceSummary(
        avgApiMs: 0,
        avgScreenMs: 0,
        slowFrameCount: 0,
        sampleCount: 0,
      );
    }

    int apiTotal = 0, apiCount = 0;
    int screenTotal = 0, screenCount = 0;
    int slowFrames = 0;

    for (final s in _samples) {
      switch (s.type) {
        case PerformanceSampleType.apiCall:
          apiTotal += s.durationMs;
          apiCount++;
        case PerformanceSampleType.screenLoad:
          screenTotal += s.durationMs;
          screenCount++;
        case PerformanceSampleType.slowFrame:
          slowFrames++;
      }
    }

    return PerformanceSummary(
      avgApiMs: apiCount > 0 ? apiTotal ~/ apiCount : 0,
      avgScreenMs: screenCount > 0 ? screenTotal ~/ screenCount : 0,
      slowFrameCount: slowFrames,
      sampleCount: _samples.length,
    );
  }

  /// Clear all buffered samples (e.g., on logout).
  void clear() {
    _samples.clear();
    _pendingTimers.clear();
  }

  // ── Frame tracking ───────────────────────────────────────────────────────

  /// Attach slow-frame detection to [SchedulerBinding].
  /// Only called in debug/profile mode — no-op in release.
  void attachFrameTracking() {
    if (kReleaseMode) return;
    SchedulerBinding.instance.addTimingsCallback(_onFrameTimings);
  }

  void detachFrameTracking() {
    if (kReleaseMode) return;
    SchedulerBinding.instance.removeTimingsCallback(_onFrameTimings);
  }

  void _onFrameTimings(List<FrameTiming> timings) {
    for (final timing in timings) {
      final buildMs = timing.buildDuration.inMilliseconds +
          timing.rasterDuration.inMilliseconds;
      if (buildMs > 16) {
        // Exceeds one frame budget at 60 Hz
        _record(
          label: 'frame',
          durationMs: buildMs,
          type: PerformanceSampleType.slowFrame,
        );
        // Post to the developer timeline so DevTools can see it.
        developer.Timeline.instantSync(
          'SlowFrame',
          arguments: {'buildMs': buildMs},
        );
      }
    }
  }

  // ── Internal ─────────────────────────────────────────────────────────────

  void _record({
    required String label,
    required int durationMs,
    required PerformanceSampleType type,
  }) {
    if (_samples.length >= _maxSamples) _samples.removeFirst();
    _samples.addLast(PerformanceSample(
      label: label,
      durationMs: durationMs,
      recordedAt: DateTime.now(),
      type: type,
    ),);
  }
}

// ---------------------------------------------------------------------------
// PerformanceSummary
// ---------------------------------------------------------------------------

class PerformanceSummary {
  final int avgApiMs;
  final int avgScreenMs;
  final int slowFrameCount;
  final int sampleCount;

  const PerformanceSummary({
    required this.avgApiMs,
    required this.avgScreenMs,
    required this.slowFrameCount,
    required this.sampleCount,
  });
}
