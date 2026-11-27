import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'auth_identity_fetcher.dart';
import 'auth_state.dart';
import 'sync_session_fence.dart';

/// ADR-012 6/8 (F11): the read-only partition of a locked session entry.
///
/// A locked entry (SecureEntryReadFailure.locked) restores no principal and
/// grants nothing, yet section 6 says scoped Drift reads still work offline.
/// This serves the last principal's leased offline identity (charged on read,
/// refused on clock rollback or expiry) so the scope resolves, and nothing
/// else: the status stays unauthenticated and the roles stay empty, so no
/// route guard, capability or server call is authorized by it, and the sync
/// fence is neither published nor changed.
///
/// Null (no partition) unless the sync fence names a principal, that
/// principal has a granted lease, and the lease's tenant matches the fenced
/// tenant. Any storage failure is null too: deny by default.
Future<AuthState?> lockedEntryReadPartition(
  FlutterSecureStorage storage,
) async {
  try {
    final userId = await storage.read(key: syncUserIdKey);
    if (userId == null || userId.isEmpty) return null;
    final cached = await AuthIdentityFetcher(
      (_) => throw StateError('a locked entry makes no backend call'),
      storage: storage,
      userId: userId,
    ).readCachedIdentity();
    final tenantId = cached?.tenantId;
    if (cached == null || tenantId == null) return null;
    if (await storage.read(key: syncTenantIdKey) != tenantId) return null;
    return AuthState(
      status: AuthStatus.unauthenticated,
      // An identifier only: no token, no audience, no metadata.
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: '',
        createdAt: '',
      ),
      tenantId: tenantId,
      tenantTimezone: cached.tenantTimezone,
      organizationId: cached.organizationId,
    );
  } catch (error) {
    debugPrint('[Auth] Locked-entry read partition refused: $error');
    return null;
  }
}
