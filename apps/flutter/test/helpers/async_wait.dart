import 'package:flutter_test/flutter_test.dart';

/// Waits for an asynchronous test condition using elapsed time, not a fixed
/// number of scheduler turns.
///
/// A fixed turn count is load-dependent: the same database or provider work
/// may complete within twenty turns locally and require more in the full CI
/// suite. A real deadline keeps the test bounded while allowing the causal
/// condition to decide when it may proceed.
Future<void> waitForCondition(
  bool Function() condition, {
  Duration timeout = const Duration(seconds: 5),
  Duration pollInterval = const Duration(milliseconds: 1),
  String reason = 'asynchronous condition',
}) async {
  final stopwatch = Stopwatch()..start();
  while (!condition()) {
    if (stopwatch.elapsed >= timeout) {
      fail('Timed out after ${timeout.inMilliseconds} ms waiting for $reason.');
    }
    await Future<void>.delayed(pollInterval);
  }
}
