import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_service.dart';
import 'tenant_clock.dart';

/// Auth hydration supplies this from `/organization/config` and its bounded
/// offline identity lease. UTC is only a bootstrap/test fallback; authenticated
/// tenant identities are rejected by the fetcher when their zone is absent.
final tenantClockProvider = Provider<TenantClock>((ref) {
  final timezone = ref.watch(
    authProvider.select((identity) => identity.tenantTimezone),
  );
  return TenantClock(timezone ?? 'UTC');
});
