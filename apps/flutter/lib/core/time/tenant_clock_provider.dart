import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_service.dart';
import 'tenant_clock.dart';

/// Auth hydration supplies this from `/organization/config` and its bounded
/// offline identity lease. Both identity readers reject a tenant-scoped
/// identity whose zone is absent, so UTC remains bootstrap/test-only.
final tenantClockProvider = Provider<TenantClock>((ref) {
  final timezone = ref.watch(
    authProvider.select((identity) => identity.tenantTimezone),
  );
  // R121-19 — INV-SEC-003: this provider is watched by screens without an
  // error branch. Throwing here turned legitimate hydration/bootstrap states
  // into permanent ProviderExceptions (and stalled refresh state machines).
  // INV-TIME-001 is enforced before authentication by the online fetcher and
  // offline lease validator, where an invalid tenant identity can be refused.
  return TenantClock(timezone ?? 'UTC');
});
