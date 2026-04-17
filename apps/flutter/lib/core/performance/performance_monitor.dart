import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'performance_monitor_core.dart';

// Re-export core types and the HUD widget so existing imports of
// performance_monitor.dart continue to resolve PerformanceMonitor,
// PerformanceSummary, and PerformanceHud without modification.
export 'performance_monitor_core.dart'
    show
        PerformanceMonitor,
        PerformanceSummary,
        PerformanceSample,
        PerformanceSampleType;
export 'performance_monitor_hud.dart' show PerformanceHud;

// ---------------------------------------------------------------------------
// Riverpod provider — single global monitor instance
// ---------------------------------------------------------------------------

final performanceMonitorProvider = Provider<PerformanceMonitor>(
  (ref) => PerformanceMonitor.instance,
);
