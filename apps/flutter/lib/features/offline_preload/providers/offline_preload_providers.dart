import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/app_secure_storage.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/pull/drift_pull_page_sink.dart';
import '../../../core/offline/pull/drift_pull_stores.dart';
import '../../../core/offline/pull/journey_descriptor.dart';
import '../../../core/offline/pull/lease_holder.dart';
import '../../../core/offline/pull/offline_profile_gate.dart';
import '../../../core/offline/pull/pull_client.dart';
import '../../../core/offline/pull/pull_page.dart';
import '../../../core/offline/pull/pull_partition.dart';
import '../../../core/offline/pull/pull_projection.dart';
import '../../../core/offline/pull/pull_stores.dart';
import '../../../core/offline/pull/rate_limit_deferral.dart';
import '../../../core/offline/pull/retained_report_client.dart';
import '../data/offline_preload_repository.dart';

/// The one named dataset this screen preloads (closed list).
const offlinePreloadDatasetId = 'staff_offline_preload';

/// The process-wide partition fence; one active partition at a time.
final partitionFenceProvider =
    Provider<PartitionFence>((ref) => PartitionFence());

/// Which pulled tables and columns this device may keep, and how much. Empty
/// until the owner approves datasets, so every pull is refused before a request
/// is sent. Which data may be stored is not an engineering choice.
final pullProjectionApprovalProvider = Provider<PullProjectionApproval>(
  (ref) => const PullProjectionApproval.none(),
);

/// Local projection for pulled/preloaded rows, bounded by the approval.
final pullPageSinkProvider = Provider<PullPageSink>(
  (ref) => DriftPullPageSink(
    ref.watch(appDatabaseProvider),
    ref.watch(pullProjectionApprovalProvider),
  ),
);

final pullCheckpointStoreProvider = Provider<PullCheckpointStore>(
  (ref) => DriftPullCheckpointStore(ref.watch(appDatabaseProvider)),
);

final datasetDescriptorStoreProvider = Provider<DatasetDescriptorStore>(
  (ref) => DriftDatasetDescriptorStore(ref.watch(appDatabaseProvider)),
);

final localTransactionRunnerProvider = Provider<LocalTransactionRunner>(
  (ref) => DriftTransactionRunner(ref.watch(appDatabaseProvider)),
);

/// FR-012: the server's 429 + Retry-After window, remembered per verified
/// principal on this registered device so no preload, renewal or pack pull
/// retries inside it. One instance is one install; nothing is persisted.
final rateLimitDeferralProvider = Provider<RateLimitDeferral>(
  (ref) => RateLimitDeferral(),
);

/// The active preload partition derived from the authenticated session, or
/// null (fail closed) when principal, tenant, school or roles are unknown.
final activePreloadPartitionProvider = Provider<PullPartition?>((ref) {
  final auth = ref.watch(authProvider);
  if (auth.status != AuthStatus.authenticated) return null;
  return partitionFromSession(
    principalId: auth.user?.id,
    tenantId: auth.tenantId,
    schoolId: auth.organizationId,
    roles: auth.roles,
    datasetId: offlinePreloadDatasetId,
    schemaVersion: staffPreloadJourney.schemaVersion!,
  );
});

/// A session being re-hydrated for the same person, tenant and school, as on
/// every token refresh: it is not a switch, so the copy stays (FR-003).
bool _isRefreshOf(AuthState auth, PullPartition? held) =>
    held != null &&
    auth.status == AuthStatus.unknown &&
    auth.user?.id == held.principalId &&
    auth.tenantId == held.tenantId &&
    auth.organizationId == held.schoolId;

/// Holds the fence in the same tick a re-hydration starts, before it wipes or
/// changes the school; the next activation releases it. A provider of its own,
/// so that the listener outlives every rebuild of the sync below.
final partitionFenceHoldProvider = Provider<void>((ref) {
  final fence = ref.watch(partitionFenceProvider);
  ref.listen(authProvider, (_, auth) {
    if (auth.status == AuthStatus.unknown) fence.hold();
  });
});

/// Applies the fence whenever the session partition changes: another owner
/// purges, another school/profile locks (FR-003, FR-017).
final partitionFenceSyncProvider = FutureProvider<PullPartition?>((ref) async {
  final next = ref.watch(activePreloadPartitionProvider);
  // Watched because a refresh that ends without a session leaves the partition
  // null, as it was while loading, and must still be acted on.
  ref.watch(authProvider.select((auth) => auth.status));
  ref.watch(partitionFenceHoldProvider);
  if (!ref.watch(offlineProfileGateProvider)) {
    ref.read(partitionFenceProvider).activate(null);
    return null;
  }
  final held = ref.read(partitionFenceProvider).active;
  if (next == null && _isRefreshOf(ref.read(authProvider), held)) return held;
  await switchActivePartition(
    fence: ref.read(partitionFenceProvider),
    next: next,
    checkpoints: ref.read(pullCheckpointStoreProvider),
    descriptors: ref.read(datasetDescriptorStoreProvider),
    sink: ref.read(pullPageSinkProvider),
    transactions: ref.read(localTransactionRunnerProvider),
  );
  return next;
});

final leaseHolderProvider = Provider<LeaseHolder>((ref) {
  final dio = ref.watch(apiClientProvider).dio;
  return LeaseHolder(
    store: ref.watch(datasetDescriptorStoreProvider),
    post: (path, {data, options}) =>
        dio.post<dynamic>(path, data: data, options: options),
    fence: ref.watch(partitionFenceProvider),
    profileEnabled: ref.watch(offlineProfileGateProvider),
    rateLimits: ref.watch(rateLimitDeferralProvider),
  );
});

final offlinePreloadRepositoryProvider =
    Provider<OfflinePreloadRepository>((ref) {
  final api = ref.watch(apiClientProvider);
  return OfflinePreloadRepository(
    get: (path, {queryParameters}) =>
        api.get<dynamic>(path, queryParameters: queryParameters),
    descriptors: ref.watch(datasetDescriptorStoreProvider),
    leases: ref.watch(leaseHolderProvider),
    transactions: ref.watch(localTransactionRunnerProvider),
    sink: ref.watch(pullPageSinkProvider),
    fence: ref.watch(partitionFenceProvider),
    profileEnabled: ref.watch(offlineProfileGateProvider),
    rateLimits: ref.watch(rateLimitDeferralProvider),
  );
});

final offlinePullClientProvider = Provider<OfflinePullClient>((ref) {
  final api = ref.watch(apiClientProvider);
  return OfflinePullClient(
    post: (path, {data}) => api.post<dynamic>(path, data: data),
    fence: ref.watch(partitionFenceProvider),
    checkpoints: ref.watch(pullCheckpointStoreProvider),
    descriptors: ref.watch(datasetDescriptorStoreProvider),
    transactions: ref.watch(localTransactionRunnerProvider),
    sink: ref.watch(pullPageSinkProvider),
    profileEnabled: ref.watch(offlineProfileGateProvider),
    rateLimits: ref.watch(rateLimitDeferralProvider),
  );
});

final retainedReportClientProvider = Provider<RetainedReportClient>((ref) {
  final api = ref.watch(apiClientProvider);
  return RetainedReportClient(
    get: (path) => api.get<dynamic>(path),
    storage: appSecureStorage,
    fence: ref.watch(partitionFenceProvider),
    profileEnabled: ref.watch(offlineProfileGateProvider),
  );
});
