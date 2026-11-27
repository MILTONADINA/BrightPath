import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../data/asset_journeys_api.dart';
import '../data/asset_journeys_repository.dart';

/// Principal, tenant and school the device binds every asset intent to.
/// Derived from the authenticated session only; never typed by the user.
class AssetActorScope {
  const AssetActorScope({
    required this.principalId,
    required this.tenantId,
    required this.organizationId,
  });

  final String principalId;
  final String tenantId;
  final String organizationId;
}

/// Null when any part of the scope is missing; the screens then make no
/// request (a missing school is never a wildcard).
final assetActorScopeProvider = Provider<AssetActorScope?>((ref) {
  final auth = ref.watch(authProvider);
  final principalId = auth.user?.id;
  final tenantId = auth.tenantId;
  final organizationId = auth.organizationId;
  if (principalId == null || tenantId == null || organizationId == null) {
    return null;
  }
  return AssetActorScope(
    principalId: principalId,
    tenantId: tenantId,
    organizationId: organizationId,
  );
});

final assetJourneysRepositoryProvider = Provider<AssetJourneysRepository>(
  (ref) => AssetJourneysApi(ref.read(apiClientProvider)),
);

/// Generates intent ids and idempotency keys (UUID v4). Overridable in tests.
final assetIdGeneratorProvider = Provider<String Function()>((ref) {
  const uuid = Uuid();
  return () => uuid.v4();
});

/// Device id for scan intents. A durable per-install id and its persisted
/// monotonic sequence belong to the native offline queue (Features 25/27/28,
/// FR-014). Until then each app process uses a fresh id, so a restarted
/// sequence can never collide with an earlier one (server SEQUENCE_REUSED).
final assetScanDeviceIdProvider = Provider<String>(
  (ref) => ref.read(assetIdGeneratorProvider)(),
);

/// Capture clock (UTC). Overridable in tests.
final assetClockProvider = Provider<DateTime Function()>(
  (ref) =>
      () => DateTime.now().toUtc(),
);
