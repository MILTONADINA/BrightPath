import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/performance_monitor.dart';

void main() {
  test('performanceMonitorProvider exposes the global singleton', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final a = container.read(performanceMonitorProvider);
    final b = container.read(performanceMonitorProvider);
    expect(a, same(PerformanceMonitor.instance));
    expect(a, same(b));
  });
}
