import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/auth/auth_service.dart';
import '../../../../core/database/daos/offline_operation_records_dao.dart';
import '../../../../core/database/database_provider.dart';
import '../../../../core/offline/connectivity_monitor.dart';
import '../../../../core/offline/native_offline_boundary.dart';

/// One row of the native Offline section (feature 27 US-27.4).
@immutable
class OfflineSectionEntry {
  const OfflineSectionEntry({
    required this.catalogueOperationId,
    required this.status,
    required this.effectfulProvider,
    this.queued = 0,
  });

  final String catalogueOperationId;
  final OfflineEntryStatus status;

  /// A provider effect (payment settlement): never shown as saved.
  final bool effectfulProvider;
  final int queued;
}

/// Live record counts for the signed-in owner, tenant and leaf school. Empty
/// until all three are known; never another principal's records.
final offlineOperationCountsProvider =
    StreamProvider<Map<String, OfflineOperationCounts>>((ref) {
  final auth = ref.watch(authProvider);
  final owner = auth.user?.id;
  final tenantId = auth.tenantId;
  final organizationId = auth.organizationId;
  if (owner == null || tenantId == null || organizationId == null) {
    return Stream.value(const {});
  }
  return ref.watch(appDatabaseProvider).offlineOperationRecordsDao.watchCounts(
        ownerPrincipal: owner,
        tenantId: tenantId,
        organizationId: organizationId,
      );
});

/// Builds the Offline section rows: exactly the operations the release
/// boundary admits, in profile order. An unadmitted operation is absent.
List<OfflineSectionEntry> offlineSectionEntries({
  required NativeOfflineBoundary boundary,
  required bool online,
  required Map<String, OfflineOperationCounts> counts,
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
        ),
  ];
}

/// The Offline section rows for the active boundary and connectivity.
final offlineSectionEntriesProvider = Provider<List<OfflineSectionEntry>>((
  ref,
) {
  final counts = ref.watch(offlineOperationCountsProvider).value ?? const {};
  return offlineSectionEntries(
    boundary: ref.watch(nativeOfflineBoundaryProvider),
    online: ref.watch(isOnlineProvider),
    counts: counts,
  );
});
