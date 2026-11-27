import 'package:dio/dio.dart';

import 'dataset_descriptor.dart';
import 'journey_descriptor.dart';
import 'pull_page.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';
import 'rate_limit_deferral.dart';
import 'sync_api_error.dart';

enum PullOutcome {
  /// Profile disabled or journey not admitted: nothing sent.
  disabled,

  /// Table not supported by an approved local projection: nothing sent.
  refused,

  /// The partition is not the active one, or it switched mid-pull.
  fenced,

  /// Page applied and checkpoint advanced in one local transaction.
  applied,

  /// Server demanded a bounded full resync; the cursor was dropped.
  fullResyncRequired,

  /// Authenticated observation of lost authority; partition locked.
  locked,

  /// Partial or over-bound or malformed answer; checkpoint unchanged.
  incomplete,

  /// No server answer; checkpoint unchanged.
  offline,

  /// The server's 429 window is still open: nothing sent, nothing changed.
  deferred,
}

/// Cursor pull over POST /sync/offline-pack (FR-016, FR-017, US-57.4).
///
/// The checkpoint advances only inside the same local transaction that
/// applied the page, after the fence is rechecked, so a crash mid-page rolls
/// back to the old durable cursor and a principal/school switch mid-pull
/// cannot commit into or out of the old partition.
class OfflinePullClient {
  OfflinePullClient({
    required this.post,
    required this.fence,
    required this.checkpoints,
    required this.descriptors,
    required this.transactions,
    required this.sink,
    required this.profileEnabled,
    this.rateLimits,
    this.journey = offlinePackPullJourney,
  });

  /// Bound to `ApiClient.post`.
  final Future<Response<dynamic>> Function(String path, {dynamic data}) post;
  final PartitionFence fence;
  final PullCheckpointStore checkpoints;
  final DatasetDescriptorStore descriptors;
  final LocalTransactionRunner transactions;
  final PullPageSink sink;
  final bool profileEnabled;
  final RateLimitDeferral? rateLimits;
  final OfflineJourneyDescriptor? journey;

  Future<PullOutcome> pullOnce(
    PullPartition partition,
    List<String> tables,
  ) async {
    if (!profileEnabled || !admitOfflineJourney(journey).admitted) {
      return PullOutcome.disabled;
    }
    final requested = {...tables};
    if (requested.isEmpty ||
        requested.any(
          (t) =>
              !pullRowBounds.containsKey(t) ||
              !sink.supportedTables.contains(t),
        )) {
      return PullOutcome.refused;
    }
    final generation = fence.generation;
    if (!fence.isActive(partition, atGeneration: generation)) {
      return PullOutcome.fenced;
    }
    final stored = await descriptors.read(partition);
    if (stored?.isLocked ?? false) return PullOutcome.locked;
    if (rateLimits?.waitSeconds(partition.principalId) != null) {
      return PullOutcome.deferred;
    }

    final checkpoint = await checkpoints.read(partition);
    final cursor = checkpoint == null || checkpoint.resyncRequired
        ? null
        : checkpoint.cursor;
    final full = cursor == null;

    final Response<dynamic> response;
    try {
      response = await post(
        '/sync/offline-pack',
        data: {
          'tables': ([...requested]..sort()),
          'school_id': partition.schoolId,
          if (cursor != null) 'cursor': cursor,
        },
      );
    } on DioException catch (e) {
      if (rateLimits?.recordFailure(partition.principalId, e) ?? false) {
        return PullOutcome.deferred;
      }
      return _onError(partition, SyncApiError.fromDio(e), generation);
    }

    final page = PullPage.tryParse(response.data);
    if (page == null || page.partial || !page.withinBounds(requested)) {
      return PullOutcome.incomplete;
    }
    // A full pull carries no tombstones; incremental tombstones must belong
    // to a requested table (withinBounds) and are applied partition-keyed.
    try {
      await transactions.run(() async {
        if (!fence.isActive(partition, atGeneration: generation)) {
          throw const _FencedMidPull();
        }
        if (full) await sink.purgePartition(partition.key);
        for (final entry in page.upserts.entries) {
          await sink.upsert(partition.key, entry.key, entry.value);
        }
        for (final entry in page.tombstones.entries) {
          await sink.tombstone(partition.key, entry.key, entry.value);
        }
        // Last statement of the transaction: it commits with the page or not
        // at all.
        await checkpoints.advance(partition, page.cursor!);
      });
    } on _FencedMidPull {
      return PullOutcome.fenced;
    }
    return PullOutcome.applied;
  }

  Future<PullOutcome> _onError(
    PullPartition partition,
    SyncApiError error,
    int generation,
  ) async {
    if (error.isConnectivity) return PullOutcome.offline;
    // A foreign partition's answer never touches the new partition's state.
    if (!fence.isActive(partition, atGeneration: generation)) {
      return PullOutcome.fenced;
    }
    if (error.demandsFullResync) {
      await checkpoints.requireResync(partition);
      return PullOutcome.fullResyncRequired;
    }
    if (error.locks) {
      await descriptors.lock(partition, error.code ?? 'ACCESS_REVOKED');
      return PullOutcome.locked;
    }
    return PullOutcome.incomplete;
  }
}

class _FencedMidPull implements Exception {
  const _FencedMidPull();
}

/// Switches the active partition (FR-003, FR-017). A different principal or
/// tenant purges every other owner's checkpoints, descriptors and rows under
/// the reset behaviour; a school or profile switch locks the old partitions.
Future<void> switchActivePartition({
  required PartitionFence fence,
  required PullPartition? next,
  required PullCheckpointStore checkpoints,
  required DatasetDescriptorStore descriptors,
  required PullPageSink sink,
  required LocalTransactionRunner transactions,
}) async {
  final previous = fence.activate(next);
  if (previous == null) return;
  await transactions.run(() async {
    if (next == null || !previous.sameOwner(next)) {
      await sink.purgePartition(previous.key);
    }
    if (next == null) {
      await checkpoints.requireResync(previous);
      await descriptors.lock(previous, reasonPartitionFenced);
      return;
    }
    await checkpoints.purgeOtherOwners(next);
    await descriptors.purgeOtherOwners(next);
    await descriptors.lockAllExcept(next, reasonPartitionFenced);
  });
}
