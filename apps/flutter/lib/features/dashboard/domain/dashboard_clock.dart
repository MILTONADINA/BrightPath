import '../../../core/time/tenant_clock.dart';

/// School-facing greetings and dates share the tenant clock with daily data.
/// Using the phone zone can label a tenant-Saturday timetable as Friday.
DateTime dashboardSchoolNow(TenantClock clock) => clock.now;
