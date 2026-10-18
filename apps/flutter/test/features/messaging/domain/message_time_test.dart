import 'package:brightpath/features/messaging/domain/message_time.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('clock labels preserve local wall time', () {
    expect(messageClockLabel(DateTime(2026, 8, 21, 7, 5)), '07:05');
  });

  test('date separators compare the presented local calendar day', () {
    final first = DateTime(2026, 8, 21, 23, 59);
    final second = DateTime(2026, 8, 22, 0, 1);

    expect(sameLocalMessageDay(first, second), isFalse);
  });

  test('relative age uses elapsed instants while old dates use local fields',
      () {
    final now = DateTime(2026, 8, 21, 12);

    expect(
      messageAgeLabel(now.subtract(const Duration(minutes: 8)), now: now),
      '8m',
    );
    expect(
      messageAgeLabel(DateTime(2026, 8, 1), now: now),
      '1/8',
    );
  });
}
