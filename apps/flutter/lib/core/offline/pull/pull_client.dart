import 'package:dio/dio.dart';

import 'journey_descriptor.dart';
import 'partition_switch.dart';
import 'pull_currency.dart';
import 'pull_page.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';
import 'rate_limit_deferral.dart';
import 'sync_api_error.dart';

export 'partition_switch.dart' show switchActivePartition;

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

  /// Partial, over-bound, malformed or overtaken answer; nothing changed.
  incomplete,

  /// No server answer; checkpoint unchanged.
  offline,

  /// The server's 429 window is still open: nothing sent, nothing changed.
  deferred,
}

/// Cursor pull over POST /sync/offline-pack (FR-016, FR-017, US-57.4).
///
/// The checkpoint advances only inside the same local transaction that
/// applied the page, with the fence checked before the first write and again
/// before commit, so a crash mid-page rolls back to the old durable cursor and
/// a principal/school switch mid-pull cannot commit into the old partition.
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
    final sent = await descriptors.stamp(partition);
    if (sent.lockReason != null) return PullOutcome.locked;
    if (rateLimits?.waitSeconds(partition.principalId) != null) {
      return PullOutcome.deferred;
    }

    final cursor = resumeCursor(await checkpoints.read(partition));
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
      final committed = await _whileActive(partition, generation, () async {
        await requireSameCopy(
          descriptors: descriptors,
          partition: partition,
          sent: sent,
        );
        if (full) await sink.purgePartition(partition.key);
        for (final entry in page.upserts.entries) {
          await sink.upsert(partition.key, entry.key, entry.value);
        }
        for (final entry in page.tombstones.entries) {
          await sink.tombstone(partition.key, entry.key, entry.value);
        }
        await sink.enforceBounds(partition.key);
        await descriptors.recordWrite(partition);
        // Last write: the cursor commits with the page or not at all.
        await checkpoints.advance(partition, page.cursor!);
      });
      return committed ? PullOutcome.applied : PullOutcome.fenced;
    } on PullOvertaken catch (stale) {
      return stale.revokedReason != null
          ? PullOutcome.locked
          : PullOutcome.incomplete;
    } on PullProjectionRefusal catch (refusal) {
      // Capacity pressure (FR-001): the copy on the device is no longer shown
      // as complete or current.
      await descriptors.lock(partition, refusal.reason);
      return PullOutcome.incomplete;
    }
  }

  Future<bool> _whileActive(
    PullPartition partition,
    int generation,
    Future<void> Function() body,
  ) =>
      runWhileActive(
        transactions: transactions,
        fence: fence,
        partition: partition,
        generation: generation,
        body: body,
      );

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
      // Rows behind a refused cursor may miss tombstones: purge this partition
      // and record the resync together.
      final committed = await _whileActive(partition, generation, () async {
        await sink.purgePartition(partition.key);
        await checkpoints.requireResync(partition);
        await descriptors.recordWrite(partition);
      });
      return committed ? PullOutcome.fullResyncRequired : PullOutcome.fenced;
    }
    if (error.locks) {
      await descriptors.revoke(partition, error.code ?? 'ACCESS_REVOKED');
      return PullOutcome.locked;
    }
    return PullOutcome.incomplete;
  }
}
