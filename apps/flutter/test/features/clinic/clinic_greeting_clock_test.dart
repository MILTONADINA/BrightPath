import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/features/clinic/domain/clinic_greeting_clock.dart';
import 'package:test/test.dart';

void main() {
  test('clinic greeting uses the tenant wall clock', () {
    final clock = TenantClock(
      'Africa/Nairobi',
      instant: () => DateTime.parse('2026-08-21T15:30:00Z'),
    );

    expect(clinicGreetingInstant(clock).hour, 18);
  });
}
