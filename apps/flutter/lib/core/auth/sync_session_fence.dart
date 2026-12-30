import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Secure-storage key holding the signed-in user's id (fences the sync drain,
/// F-008).
const syncUserIdKey = 'sync_user_id';

/// Secure-storage key holding the signed-in user's active tenant. User identity
/// alone is insufficient: if the same profile is reassigned, an old patrol op
/// can otherwise be accepted into the new tenant and disappear from the old one.
const syncTenantIdKey = 'sync_tenant_id';

/// Secure-storage key holding the signed-in user's school (organization). The
/// typed-intent partition is (principal, tenant, school) (ADR-012 F7, FR-010);
/// a background isolate has no Riverpod auth state, so it reads the school here.
const syncOrganizationIdKey = 'sync_organization_id';

/// In-isolate mirror for foreground timers that need a synchronous scope
/// resolver. Storage remains canonical across isolates.
class SyncSessionFence {
  const SyncSessionFence._();

  static String? _userId;
  static String? _tenantId;
  static String? _organizationId;
  static bool _known = false;

  static String? get userId => _userId;
  static String? get tenantId => _tenantId;
  static String? get organizationId => _organizationId;
  static bool get hasKnownSessionScope => _known;

  static void _beginUser(String userId) {
    _known = true;
    _tenantId = null;
    _organizationId = null;
    _userId = userId;
  }

  static void _publishTenant(String? tenantId) {
    _known = true;
    _tenantId = tenantId;
  }

  static void _publishOrganization(String? organizationId) {
    _known = true;
    _organizationId = organizationId;
  }

  static void _clear() {
    _known = true;
    _userId = null;
    _tenantId = null;
    _organizationId = null;
  }
}

/// Hide every persisted owner's queue status while auth restores its session.
/// Production calls this before the first frame; tests that never initialize
/// auth retain the explicit legacy/unfenced behavior.
void markSyncSessionFenceHydrating() => SyncSessionFence._clear();

/// Start a new session fence fail-closed: remove the previous tenant before
/// publishing the new user so a background isolate can never pair identities
/// from two sessions during a direct account replacement.
Future<void> writeSyncSessionUserFence(
  FlutterSecureStorage storage,
  String userId,
) async {
  SyncSessionFence._beginUser(userId);
  await storage.delete(key: syncTenantIdKey);
  await storage.delete(key: syncOrganizationIdKey);
  await storage.write(key: syncUserIdKey, value: userId);
}

/// Publish the school only after the tenant fence. A null school leaves the
/// typed-intent partition unknown, so typed work is not drained (fail closed).
Future<void> writeSyncSessionOrganizationFence(
  FlutterSecureStorage storage,
  String? organizationId,
) async {
  SyncSessionFence._publishOrganization(null);
  if (organizationId == null || organizationId.isEmpty) {
    await storage.delete(key: syncOrganizationIdKey);
  } else {
    await storage.write(key: syncOrganizationIdKey, value: organizationId);
    SyncSessionFence._publishOrganization(organizationId);
  }
}

/// Publish the tenant only after authenticated identity hydration succeeds.
/// A null tenant remains unfenced/paused rather than inheriting stale authority.
Future<void> writeSyncSessionTenantFence(
  FlutterSecureStorage storage,
  String? tenantId,
) async {
  SyncSessionFence._publishTenant(null);
  if (tenantId == null || tenantId.isEmpty) {
    await storage.delete(key: syncTenantIdKey);
  } else {
    await storage.write(key: syncTenantIdKey, value: tenantId);
    SyncSessionFence._publishTenant(tenantId);
  }
}

/// Clear the user first so concurrent background reads fail closed even if the
/// process dies before the tenant key is removed.
Future<void> clearSyncSessionFence(FlutterSecureStorage storage) async {
  SyncSessionFence._clear();
  await storage.delete(key: syncUserIdKey);
  await storage.delete(key: syncTenantIdKey);
  await storage.delete(key: syncOrganizationIdKey);
}
