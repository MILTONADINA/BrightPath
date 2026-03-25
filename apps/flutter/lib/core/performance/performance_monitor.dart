import 'dart:collection';
import 'dart:developer' as developer;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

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
      final buildMs =
          timing.buildDuration.inMilliseconds +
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
    ));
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

// ---------------------------------------------------------------------------
// Riverpod provider — single global monitor instance
// ---------------------------------------------------------------------------

final performanceMonitorProvider = Provider<PerformanceMonitor>(
  (ref) => PerformanceMonitor.instance,
);

// ---------------------------------------------------------------------------
// PerformanceOverlay — debug/profile only HUD
// ---------------------------------------------------------------------------

/// A translucent HUD that shows FPS, API latency, and slow frame count.
///
/// Render this above your root widget tree in debug or profile mode only.
/// It auto-refreshes every second without rebuilding the rest of the tree.
///
/// Usage in [main.dart]:
/// ```dart
/// builder: (context, child) => PerformanceHud(child: child ?? const SizedBox.shrink()),
/// ```
class PerformanceHud extends StatefulWidget {
  final Widget child;

  const PerformanceHud({super.key, required this.child});

  @override
  State<PerformanceHud> createState() => _PerformanceHudState();
}

class _PerformanceHudState extends State<PerformanceHud>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  PerformanceSummary _summary = const PerformanceSummary(
    avgApiMs: 0,
    avgScreenMs: 0,
    slowFrameCount: 0,
    sampleCount: 0,
  );

  // Track frame count to estimate FPS each second.
  int _frameCount = 0;
  int _fps = 60;
  Duration _lastSecond = Duration.zero;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker(_onTick)..start();
    PerformanceMonitor.instance.attachFrameTracking();
  }

  void _onTick(Duration elapsed) {
    _frameCount++;

    final secondsElapsed = elapsed.inSeconds;
    if (secondsElapsed > _lastSecond.inSeconds) {
      // One second boundary — update FPS estimate and summary.
      setState(() {
        _fps = _frameCount;
        _frameCount = 0;
        _lastSecond = elapsed;
        _summary = PerformanceMonitor.instance.summary;
      });
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    PerformanceMonitor.instance.detachFrameTracking();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // The HUD is only shown in debug or profile builds.
    if (kReleaseMode) return widget.child;

    return Stack(
      children: [
        widget.child,
        Positioned(
          top: MediaQuery.of(context).padding.top + 4,
          right: 8,
          child: IgnorePointer(
            child: _HudPanel(fps: _fps, summary: _summary),
          ),
        ),
      ],
    );
  }
}

class _HudPanel extends StatelessWidget {
  final int fps;
  final PerformanceSummary summary;

  const _HudPanel({required this.fps, required this.summary});

  Color _fpsColor() {
    if (fps >= 55) return Colors.greenAccent;
    if (fps >= 30) return Colors.orangeAccent;
    return Colors.redAccent;
  }

  @override
  Widget build(BuildContext context) {
    const ts = TextStyle(
      color: Colors.white,
      fontSize: 10,
      fontFamily: 'monospace',
      height: 1.5,
    );

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.70),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('FPS ', style: ts),
              Text('$fps', style: ts.copyWith(color: _fpsColor(), fontWeight: FontWeight.bold)),
            ],
          ),
          Text('API  ${summary.avgApiMs}ms avg', style: ts),
          Text('NAV  ${summary.avgScreenMs}ms avg', style: ts),
          Text('JANK ${summary.slowFrameCount}', style: ts),
        ],
      ),
    );
  }
}
