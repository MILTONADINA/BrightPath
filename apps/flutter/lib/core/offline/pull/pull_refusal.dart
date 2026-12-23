import 'partition_switch.dart';
import 'pull_client.dart' show PullOutcome;
import 'pull_currency.dart';
import 'pull_page.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';
import 'sync_api_error.dart';

/// What a refused pull does to the partition (FR-016, FR-031). A refusal for
/// lost authority applies however late. A demand for a full resync is about the
/// cursor of the copy that asked: against a copy changed since it was sent, it
/// neither purges nor marks anything, and the newer copy gets its own answer on
/// its next pull.
Future<PullOutcome> applyPullRefusal({
  required SyncApiError error,
  required PullPartition partition,
  required int generation,
  required CopyStamp sent,
  required PartitionFence fence,
  required LocalTransactionRunner transactions,
  required PullCheckpointStore checkpoints,
  required DatasetDescriptorStore descriptors,
  required PullPageSink sink,
}) async {
  if (error.isConnectivity) return PullOutcome.offline;
  final here = fence.isActive(partition, atGeneration: generation);
  // A revocation names its copy: it applies however late, whatever the session
  // is on now, and touches that partition only.
  final ended = error.revocation;
  if (ended != null) {
    await descriptors.revoke(partition, ended);
    return here ? PullOutcome.locked : PullOutcome.fenced;
  }
  // Any other answer of a partition that was left changes nothing.
  if (!here) return PullOutcome.fenced;
  if (error.needsSignIn) return PullOutcome.signInRequired;
  if (error.demandsFullResync) {
    try {
      // Rows behind a refused cursor may miss tombstones: purge this partition
      // and record the resync together.
      final committed = await runWhileActive(
        transactions: transactions,
        fence: fence,
        partition: partition,
        generation: generation,
        body: () async {
          await requireSameCopy(
            descriptors: descriptors,
            partition: partition,
            sent: sent,
          );
          await sink.purgePartition(partition.key);
          await checkpoints.requireResync(partition);
          await descriptors.recordWrite(partition);
        },
      );
      return committed ? PullOutcome.fullResyncRequired : PullOutcome.fenced;
    } on PullOvertaken catch (stale) {
      return stale.revokedReason != null
          ? PullOutcome.locked
          : PullOutcome.incomplete;
    }
  }
  return PullOutcome.incomplete;
}
