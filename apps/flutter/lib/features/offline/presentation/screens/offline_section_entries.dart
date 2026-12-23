import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/auth/auth_service.dart';
import '../../../../core/database/daos/offline_operation_records_dao.dart';
import '../../../../core/database/database_provider.dart';
import '../../../../core/offline/connectivity_monitor.dart';
import '../../../../core/offline/intent/intent_partition.dart';
import '../../../../core/offline/intent/intent_providers.dart'
    show intentPayloadSealerProvider;
import '../../../../core/offline/native_offline_boundary.dart';
import '../../../../core/offline/unified_attention/unified_offline_counts.dart';
import '../../../../core/offline/unified_attention/unified_work_projection.dart';

/// How much of the saved work behind a row was read.
enum OfflineWorkRead { checking, complete, incomplete }

/// One row of the native Offline section (feature 27 US-27.4).
@immutable
class OfflineSectionEntry {
  const OfflineSectionEntry({
    required this.catalogueOperationId,
    required this.status,
    required this.effectfulProvider,
    this.queued = 0,
    this.countsRead = OfflineWorkRead.complete,
  });

  /// Anything but complete means [status] may not rest on the counts.
  final OfflineWorkRead countsRead;

  final String catalogueOperationId;
  final OfflineEntryStatus status;

  /// A provider effect (payment settlement): never shown as saved.
  final bool effectfulProvider;
  final int queued;
}

/// Whether the device queue replays a waiting record of an operation by itself.
/// The production queue (`driftSyncQueue`) is given no rule of its own, so this
/// is its store's default: a release that admits an operation changes both.
final offlineRecordReplayRuleProvider = Provider<bool Function(String)>(
  (ref) => NativeOfflineBoundary.firstSchoolPortalV1.mayQueue,
);

/// Live counts per operation across every durable mutation store, for the
/// signed-in principal, tenant and leaf school only (a
/// [UnifiedOfflineCounts]). Nothing is read while any of the three is unknown.
final offlineOperationCountsProvider =
    StreamProvider.autoDispose<Map<String, OfflineOperationCounts>>(
  (ref) {
    final scope = ref.watch(
      authProvider.select(
        (auth) => (auth.user?.id, auth.tenantId, auth.organizationId),
      ),
    );
    final partition = IntentPartition.tryCreate(
      principalId: scope.$1,
      tenantId: scope.$2,
      schoolId: scope.$3,
    );
    if (partition == null) {
      return Stream.value(
        UnifiedOfflineCounts(const {}, scopeUnknown: true),
      );
    }
    return watchUnifiedOfflineCounts(
      ref.watch(appDatabaseProvider),
      partition,
      ref.watch(intentPayloadSealerProvider),
      ref.watch(offlineRecordReplayRuleProvider),
    );
  },
  // An unreadable store is a shown state with a Try again, not a retry loop.
  retry: (_, __) => null,
);

/// The counts that may be shown and how much of the saved work they cover.
typedef OfflineWorkView = ({
  Map<String, OfflineOperationCounts> counts,
  OfflineWorkRead read,
});

/// A changed sign-in or a failed read shows no earlier counts: they may be
/// another principal's, and they are never zero.
final offlineWorkViewProvider = Provider.autoDispose<OfflineWorkView>((ref) {
  final async = ref.watch(offlineOperationCountsProvider);
  if (async.isReloading || (async.isLoading && !async.hasValue)) {
    return (counts: const {}, read: OfflineWorkRead.checking);
  }
  if (async.hasError) {
    return (counts: const {}, read: OfflineWorkRead.incomplete);
  }
  final counts = async.requireValue;
  return (
    counts: counts,
    read: counts is UnifiedOfflineCounts && counts.incomplete
        ? OfflineWorkRead.incomplete
        : OfflineWorkRead.complete,
  );
});

/// Outstanding work, by state, of operations [boundary] does not list.
Map<OfflineWorkState, int> unlistedOfflineWork(
  Map<String, OfflineOperationCounts> counts,
  NativeOfflineBoundary boundary,
) {
  final listed = {
    for (final operation in boundary.operations) operation.catalogueOperationId,
  };
  final total = <OfflineWorkState, int>{};
  void add(OfflineWorkState state, int count) {
    if (count > 0) total[state] = (total[state] ?? 0) + count;
  }

  for (final entry in counts.entries) {
    if (listed.contains(entry.key)) continue;
    final states = counts is UnifiedOfflineCounts
        ? counts.statesOf(entry.key)
        : const <OfflineWorkState, int>{};
    if (states.isEmpty) {
      add(OfflineWorkState.waiting, entry.value.queued);
      add(OfflineWorkState.needsAttention, entry.value.attention);
    } else {
      states.forEach(add);
    }
  }
  return total;
}

/// Builds the Offline section rows: exactly the operations the release
/// boundary admits, in profile order. An unadmitted operation is absent.
List<OfflineSectionEntry> offlineSectionEntries({
  required NativeOfflineBoundary boundary,
  required bool online,
  required Map<String, OfflineOperationCounts> counts,
  OfflineWorkRead read = OfflineWorkRead.complete,
}) {
  return [
    for (final operation in boundary.operations)
      if (boundary.entryStatus(
        operation.catalogueOperationId,
        online: online,
        queued: counts[operation.catalogueOperationId]?.queued ?? 0,
        attention: counts[operation.catalogueOperationId]?.attention ?? 0,
      )
          case final status?)
        OfflineSectionEntry(
          catalogueOperationId: operation.catalogueOperationId,
          status: status,
          effectfulProvider: operation.effectfulProvider,
          queued: counts[operation.catalogueOperationId]?.queued ?? 0,
          countsRead: read,
        ),
  ];
}

/// The Offline section rows for the active boundary and connectivity.
final offlineSectionEntriesProvider =
    Provider.autoDispose<List<OfflineSectionEntry>>((ref) {
  final view = ref.watch(offlineWorkViewProvider);
  return offlineSectionEntries(
    boundary: ref.watch(nativeOfflineBoundaryProvider),
    online: ref.watch(isOnlineProvider),
    counts: view.counts,
    read: view.read,
  );
});
