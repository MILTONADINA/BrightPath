import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/features/dashboard/domain/dashboard_clock.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('dashboard now follows the tenant across a device-day boundary', () {
    final now = dashboardSchoolNow(
      TenantClock(
        'Africa/Nairobi',
        instant: () => DateTime.parse('2026-08-21T21:30:00Z'),
      ),
    );

    expect((now.year, now.month, now.day, now.hour), (2026, 8, 22, 0));
  });
}
