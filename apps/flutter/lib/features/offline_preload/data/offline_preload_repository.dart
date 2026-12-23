import 'package:dio/dio.dart';

import '../../../core/offline/pull/dataset_descriptor.dart';
import '../../../core/offline/pull/dataset_label.dart';
import '../../../core/offline/pull/journey_descriptor.dart';
import '../../../core/offline/pull/lease_holder.dart';
import '../../../core/offline/pull/preload_byte_budget.dart';
import '../../../core/offline/pull/preload_row_budget.dart';
import '../../../core/offline/pull/pull_currency.dart';
import '../../../core/offline/pull/pull_page.dart';
import '../../../core/offline/pull/pull_partition.dart';
import '../../../core/offline/pull/pull_stores.dart';
import '../../../core/offline/pull/rate_limit_deferral.dart';
import '../../../core/offline/pull/sync_api_error.dart';
import 'preload_page_commit.dart';
import 'preload_refusal.dart';

/// Hard ceiling on pages fetched in one preload run, whatever the descriptor
/// says (pages are at most 100 rows per collection on the server).
const preloadMaxPages = 100;

/// Preload of one named dataset over GET /sync/datasets/:datasetId/preload
/// (US-57.1: FR-001, FR-002, FR-003). Activation is refused before any
/// request when the profile is off, the journey is not admitted, or no
/// approved local projection can hold the collections.
class OfflinePreloadRepository {
  OfflinePreloadRepository({
    required this.get,
    required this.descriptors,
    required this.leases,
    required this.transactions,
    required this.sink,
    required this.fence,
    required this.profileEnabled,
    this.rateLimits,
    DateTime Function()? wallClock,
  }) : _wall = wallClock ?? DateTime.now;

  final Future<Response<dynamic>> Function(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) get;
  final DatasetDescriptorStore descriptors;
  final LeaseHolder leases;
  final LocalTransactionRunner transactions;
  final PullPageSink sink;
  final PartitionFence fence;
  final bool profileEnabled;
  final RateLimitDeferral? rateLimits;
  final DateTime Function() _wall;

  static const _collections = [
    'students',
    'classes',
    'subjects',
    'attendance',
    'messages',
  ];

  OfflineJourneyDescriptor? journeyFor(String datasetId) =>
      admittedJourneys[datasetId];

  /// Why preload activation is refused, or null when it may run.
  String? activationRefusal(PullPartition partition) {
    if (!profileEnabled) return 'PROFILE_DISABLED';
    final admission = admitOfflineJourney(journeyFor(partition.datasetId));
    if (!admission.admitted) return reasonJourneyNotAdmitted;
    if (!fence.isActive(partition)) return reasonPartitionFenced;
    if (!_collections.every(sink.supportedTables.contains)) {
      return reasonLocalStoreUnavailable;
    }
    return null;
  }

  /// The label the screen shows for the partition right now.
  Future<DatasetLabel> label(
    PullPartition partition, {
    required bool online,
  }) async {
    final journey = journeyFor(partition.datasetId);
    if (!fence.isActive(partition)) {
      return labelDataset(
        stored: null,
        journey: null,
        online: online,
        leaseRefusal: null,
        wallNow: _wall(),
      );
    }
    final refusal = profileEnabled ? await leases.admit(partition) : null;
    return labelDataset(
      stored: profileEnabled ? await descriptors.read(partition) : null,
      journey: profileEnabled ? journey : null,
      online: online,
      leaseRefusal: refusal,
      wallNow: _wall(),
    );
  }

  /// Fetches every page of the dataset. Each page commits its rows in one
  /// local transaction; the descriptor is stored after each page, so an
  /// interrupted run is labelled partial and never complete.
  Future<String?> preload(PullPartition partition) async {
    final refused = activationRefusal(partition);
    if (refused != null) return refused;
    if (rateLimits?.waitSeconds(partition.principalId) != null) {
      return reasonRateLimitedDeferred;
    }
    final generation = fence.generation;
    PreloadByteBudget? budget;
    PreloadRowBudget? rowBudget;
    String? cursor;
    CopyStamp? left;
    for (var page = 1; page <= preloadMaxPages; page++) {
      // [left] is the copy as this run's last page left it: anything since then
      // (lost authority, another writer) ends the run without a further page.
      final sent = await descriptors.stamp(partition);
      final stale = left == null ? null : changedSince(left, sent);
      if (stale != null) return stale.revokedReason ?? reasonCopyChanged;
      final Response<dynamic> res;
      try {
        res = await get(
          '/sync/datasets/${Uri.encodeComponent(partition.datasetId)}/preload',
          queryParameters: {
            'school_id': partition.schoolId,
            if (cursor != null) 'cursor': cursor,
            'limit': 100,
          },
        );
      } on DioException catch (e) {
        if (rateLimits?.recordFailure(partition.principalId, e) ?? false) {
          return reasonRateLimitedDeferred;
        }
        return applyPreloadRefusal(
          error: SyncApiError.fromDio(e),
          transactions: transactions,
          descriptors: descriptors,
          leases: leases,
          fence: fence,
          partition: partition,
          generation: generation,
          sent: sent,
        );
      }
      if (!fence.isActive(partition, atGeneration: generation)) {
        return reasonPartitionFenced;
      }
      final body = unwrapSuccess(res.data);
      final d = DatasetDescriptor.tryParse(body?['dataset']);
      final rows = body?['collections'];
      if (d == null || rows is! Map) return 'DESCRIPTOR_UNREADABLE';
      if (d.schemaVersion != journeyFor(partition.datasetId)?.schemaVersion) {
        return 'SCHEMA_INCOMPATIBLE';
      }
      final pages = <String, List<Map<String, dynamic>>>{};
      for (final name in _collections) {
        final list = rows[name];
        if (list is! List) continue;
        pages[name] = list
            .whereType<Map<dynamic, dynamic>>()
            .map((r) => r.cast<String, dynamic>())
            .toList();
      }
      budget ??= PreloadByteBudget(d.maxBytes);
      rowBudget ??= PreloadRowBudget(d.maxRows);
      final String? overCapacity = !rowBudget.admit(pages)
          ? reasonPageOverBound
          : !budget.admit(pages.values.expand((pageRows) => pageRows))
              ? reasonStorageBoundExceeded
              : null;
      if (overCapacity != null) {
        // Capacity pressure: a copy already on the device is never shown as
        // complete or current again until a fresh observation (FR-001).
        await descriptors.lock(partition, overCapacity);
        return overCapacity;
      }
      final unwritten = await commitPreloadPage(
        transactions: transactions,
        descriptors: descriptors,
        sink: sink,
        fence: fence,
        partition: partition,
        generation: generation,
        sent: sent,
        first: page == 1,
        pages: pages,
        observe: () => leases.observe(partition, d),
      );
      if (unwritten != null) return unwritten;
      left = afterOwnWrite(sent);
      final next = body?['next_cursor'];
      if (next is! String) return null;
      cursor = next;
    }
    return 'PAGE_LIMIT_REACHED';
  }
}
