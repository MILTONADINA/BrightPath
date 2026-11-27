import '../../../core/time/tenant_clock.dart';

/// Resolves the wall clock used by the school-clinic greeting.
///
/// Device time is not school time when a nurse travels or the phone timezone
/// is misconfigured, so the greeting must use the authenticated tenant zone.
DateTime clinicGreetingInstant(TenantClock clock) => clock.now;
