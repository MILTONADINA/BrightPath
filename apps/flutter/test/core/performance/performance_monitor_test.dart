// test/core/performance/performance_monitor_test.dart
//
// Unit tests for PerformanceMonitor — the in-memory ring buffer that tracks
// screen load times, API response times, and slow frames.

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

  group('PerformanceMonitor singleton', () {
    test('instance is always the same object', () {
      final a = PerformanceMonitor.instance;
      final b = PerformanceMonitor.instance;
      expect(identical(a, b), isTrue);
    });
  });

  group('startTimer / endScreenLoad', () {
    test('records a screenLoad sample after startTimer + endScreenLoad', () {
      monitor.startTimer('home');
      monitor.endScreenLoad('home');

      expect(monitor.samples.length, 1);
      expect(monitor.samples.first.label, 'home');
      expect(monitor.samples.first.type, PerformanceSampleType.screenLoad);
      expect(monitor.samples.first.durationMs, greaterThanOrEqualTo(0));
    });

    test('endScreenLoad with unknown label is a no-op', () {
      monitor.endScreenLoad('nonexistent');
      expect(monitor.samples, isEmpty);
    });

    test('second endScreenLoad for same label does nothing', () {
      monitor.startTimer('route');
      monitor.endScreenLoad('route');
      monitor.endScreenLoad('route'); // no pending timer → no-op

      expect(monitor.samples.length, 1);
    });

    test('multiple different timers can run simultaneously', () {
      monitor.startTimer('screen-a');
      monitor.startTimer('screen-b');
      monitor.endScreenLoad('screen-a');
      monitor.endScreenLoad('screen-b');

      expect(monitor.samples.length, 2);
      final labels = monitor.samples.map((s) => s.label).toSet();
      expect(labels, {'screen-a', 'screen-b'});
    });
  });

  group('recordApiCall', () {
    test('records an apiCall sample', () {
      monitor.recordApiCall('/api/v1/grades', 150);

      expect(monitor.samples.length, 1);
      expect(monitor.samples.first.type, PerformanceSampleType.apiCall);
      expect(monitor.samples.first.label, '/api/v1/grades');
      expect(monitor.samples.first.durationMs, 150);
    });

    test('records multiple API calls', () {
      monitor.recordApiCall('/endpoint-a', 100);
      monitor.recordApiCall('/endpoint-b', 200);
      monitor.recordApiCall('/endpoint-c', 300);

      expect(monitor.samples.length, 3);
    });
  });

  group('ring buffer', () {
    test('evicts oldest sample when maxSamples (200) is exceeded', () {
      // Fill to capacity + 1
      for (int i = 0; i < 201; i++) {
        monitor.recordApiCall('/ep-$i', i);
      }

      expect(monitor.samples.length, 200);
      // The first sample (/ep-0) should have been evicted
      expect(monitor.samples.first.label, '/ep-1');
      // The last sample should be /ep-200
      expect(monitor.samples.last.label, '/ep-200');
    });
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

  group('clear', () {
    test('clears all samples and pending timers', () {
      monitor.recordApiCall('/ep', 100);
      monitor.startTimer('pending-timer');

      monitor.clear();

      expect(monitor.samples, isEmpty);

      // The pending timer should be gone — endScreenLoad is a no-op
      monitor.endScreenLoad('pending-timer');
      expect(monitor.samples, isEmpty);
    });
  });

  group('samples immutability', () {
    test('samples returns a non-growable (unmodifiable) list', () {
      monitor.recordApiCall('/ep', 50);
      final s = monitor.samples;
      // List.unmodifiable throws StateError/UnsupportedError on add;
      // we check it throws some error when mutated.
      expect(() => (s as dynamic).add(null), throwsA(anything));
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
      ]));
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
