import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('tenant day crosses midnight independently of the device timezone', () {
    final clock = TenantClock(
      'Africa/Nairobi',
      instant: () => DateTime.parse('2026-08-21T21:30:00Z'),
    );

    expect(clock.todayIso, '2026-08-22');
    expect(clock.weekday, DateTime.saturday);
    expect(clock.now.hour, 0);
  });

  test('invalid tenant timezone fails instead of guessing a school day', () {
    expect(() => TenantClock('Not/AZone'), throwsFormatException);
  });
}
