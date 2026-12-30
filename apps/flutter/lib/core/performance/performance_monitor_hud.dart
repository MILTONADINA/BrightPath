import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/scheduler.dart';
import 'performance_monitor_core.dart';

// ---------------------------------------------------------------------------
// PerformanceOverlay — debug-only HUD
// ---------------------------------------------------------------------------

/// A translucent HUD that shows FPS, API latency, and slow frame count.
///
/// Shown in debug builds only: in profile and release builds it is a
/// transparent passthrough with no ticker, so a profile-build recording never
/// has the HUD covering on-screen status text. It auto-refreshes every second
/// without rebuilding the rest of the tree.
class PerformanceHud extends StatefulWidget {
  final Widget child;

  /// Whether this is a debug build. Tests pass false to exercise the
  /// profile/release path, which `flutter test` (always debug) cannot reach.
  final bool debugBuild;

  const PerformanceHud({
    super.key,
    required this.child,
    @visibleForTesting this.debugBuild = kDebugMode,
  });

  @override
  State<PerformanceHud> createState() => _PerformanceHudState();
}

class _PerformanceHudState extends State<PerformanceHud>
    with SingleTickerProviderStateMixin {
  Ticker? _ticker;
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
    if (!widget.debugBuild) return;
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
    if (_ticker != null) {
      _ticker!.dispose();
      PerformanceMonitor.instance.detachFrameTracking();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Debug builds only: never in profile or release builds.
    if (!widget.debugBuild) return widget.child;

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
              Text('$fps',
                  style: ts.copyWith(
                      color: _fpsColor(), fontWeight: FontWeight.bold,),),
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
