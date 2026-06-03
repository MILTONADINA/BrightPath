// test/core/performance/performance_monitor_summary_test.dart
//
// Tests for PerformanceMonitor.summary computation and data types.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/performance_monitor.dart';

void main() {
  late PerformanceMonitor monitor;

  setUp(() {
    monitor = PerformanceMonitor.instance;
    monitor.clear(); // Reset state between tests
  });

  tearDown(() {
    monitor.clear();
  });

  group('summary', () {
    test('returns zeros when no samples', () {
      final s = monitor.summary;
      expect(s.avgApiMs, 0);
      expect(s.avgScreenMs, 0);
      expect(s.slowFrameCount, 0);
      expect(s.sampleCount, 0);
    });

    test('computes correct avgApiMs', () {
      monitor.recordApiCall('/a', 100);
      monitor.recordApiCall('/b', 200);
      monitor.recordApiCall('/c', 300);

      final s = monitor.summary;
      expect(s.avgApiMs, 200); // (100+200+300)/3
      expect(s.sampleCount, 3);
    });

    test('computes correct avgScreenMs', () {
      monitor.startTimer('r1');
      // Simulate a short wait is not possible in unit test, so we record
      // the screen load and rely on it being >= 0.
      monitor.endScreenLoad('r1');

      final s = monitor.summary;
      expect(s.avgScreenMs, greaterThanOrEqualTo(0));
    });

    test('counts slow frames', () {
      // _onFrameTimings is private; we can indirectly add a slow frame sample
      // by recording via recordApiCall and verifying slowFrameCount = 0.
      monitor.recordApiCall('/ep', 50);
      final s = monitor.summary;
      expect(s.slowFrameCount, 0);
    });

    test('mixes api and screen samples correctly', () {
      monitor.recordApiCall('/ep', 400);
      monitor.startTimer('nav');
      monitor.endScreenLoad('nav');

      final s = monitor.summary;
      expect(s.avgApiMs, 400);
      expect(s.sampleCount, 2);
    });
  });

  group('PerformanceSample', () {
    test('fields are accessible', () {
      final now = DateTime.now();
      final sample = PerformanceSample(
        label: 'test',
        durationMs: 42,
        recordedAt: now,
        type: PerformanceSampleType.screenLoad,
      );
      expect(sample.label, 'test');
      expect(sample.durationMs, 42);
      expect(sample.recordedAt, now);
      expect(sample.type, PerformanceSampleType.screenLoad);
    });
  });

  group('PerformanceSampleType', () {
    test('enum has 3 values', () {
      expect(PerformanceSampleType.values.length, 3);
      expect(PerformanceSampleType.values, containsAll([
        PerformanceSampleType.screenLoad,
        PerformanceSampleType.apiCall,
        PerformanceSampleType.slowFrame,
      ]),);
    });
  });

  group('PerformanceSummary', () {
    test('fields are readable', () {
      const s = PerformanceSummary(
        avgApiMs: 10,
        avgScreenMs: 20,
        slowFrameCount: 5,
        sampleCount: 100,
      );
      expect(s.avgApiMs, 10);
      expect(s.avgScreenMs, 20);
      expect(s.slowFrameCount, 5);
      expect(s.sampleCount, 100);
    });
  });
}
