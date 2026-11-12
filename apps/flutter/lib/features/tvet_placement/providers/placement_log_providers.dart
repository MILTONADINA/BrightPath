import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../application/placement_log_custody.dart';
import '../application/placement_log_service.dart';
import '../data/placement_log_drift_store.dart';
import '../data/placement_log_store.dart';
import '../data/placement_log_sync_port.dart';
import '../domain/placement_log_draft.dart';
import '../domain/placement_log_policy.dart';

const Uuid _uuid = Uuid();

/// Journey gate. Compile-time false; overridden only in tests.
final placementLogEnabledProvider = Provider<bool>(
  (ref) => kTvetPlacementLogEnabled,
);

/// Offline bounds: unapproved (spec open question 4) until profile evidence.
final placementLogBoundsProvider = Provider<PlacementLogBounds>(
  (ref) => PlacementLogBounds.unapproved,
);

/// The only adapter that exists: refuses every submit (no generated mobile
/// operation with provenance fields yet).
final placementLogSyncPortProvider = Provider<PlacementLogSyncPort>(
  (ref) => const DisabledPlacementLogSyncPort(),
);

final placementLogStoreProvider = Provider<PlacementLogStore>(
  (ref) => DriftPlacementLogStore(ref.watch(appDatabaseProvider)),
);

/// Full custody owner, or null while tenant/school/user are not all known.
/// A null owner refuses every local read and write.
final placementLogOwnerProvider = Provider<PlacementLogOwner?>((ref) {
  final auth = ref.watch(authProvider);
  final tenant = auth.tenantId?.trim() ?? '';
  final org = auth.organizationId?.trim() ?? '';
  final user = auth.user?.id.trim() ?? '';
  if (tenant.isEmpty || org.isEmpty || user.isEmpty) return null;
  return PlacementLogOwner(tenantId: tenant, organizationId: org, userId: user);
});

final placementLogServiceProvider = Provider<PlacementLogService>((ref) {
  return PlacementLogService(
    store: ref.watch(placementLogStoreProvider),
    sync: ref.watch(placementLogSyncPortProvider),
    bounds: ref.watch(placementLogBoundsProvider),
    newId: () => _uuid.v4(),
    enabled: ref.watch(placementLogEnabledProvider),
  );
});

final placementLogCustodyProvider = Provider<PlacementLogCustody>(
  (ref) => PlacementLogCustody(ref.watch(placementLogStoreProvider)),
);

/// Locally held entries for one placement, newest first, bounded to 100.
/// Returns an empty list (never another owner's rows) when the journey is
/// disabled or the owner is unknown.
final placementLogEntriesProvider = FutureProvider.autoDispose
    .family<List<PlacementLogDraft>, String>((ref, placementId) async {
      if (!ref.watch(placementLogEnabledProvider)) return const [];
      final owner = ref.watch(placementLogOwnerProvider);
      if (owner == null) return const [];
      return ref
          .watch(placementLogStoreProvider)
          .list(owner, placementId: placementId, limit: 100);
    });

/// Visible "N of M unsent" counter input (spec open question 4 default).
final placementLogUnsyncedCountProvider = FutureProvider.autoDispose<int>((
  ref,
) async {
  if (!ref.watch(placementLogEnabledProvider)) return 0;
  final owner = ref.watch(placementLogOwnerProvider);
  if (owner == null) return 0;
  return ref.watch(placementLogStoreProvider).countUnsynced(owner);
});
