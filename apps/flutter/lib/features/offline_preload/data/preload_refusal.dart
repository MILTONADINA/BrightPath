import '../../../core/offline/pull/dataset_descriptor.dart';
import '../../../core/offline/pull/lease_holder.dart';
import '../../../core/offline/pull/partition_switch.dart';
import '../../../core/offline/pull/pull_currency.dart';
import '../../../core/offline/pull/pull_partition.dart';
import '../../../core/offline/pull/pull_stores.dart';
import '../../../core/offline/pull/sync_api_error.dart';

/// What a refused preload page does to the partition (FR-001, FR-003), and the
/// reason the run stopped. A dataset label in the refusal is an answer like any
/// other: it is recorded only onto the copy it was asked from, so a late one
/// cannot unlock a partition. Lost authority is recorded either way.
Future<String> applyPreloadRefusal({
  required SyncApiError error,
  required LocalTransactionRunner transactions,
  required DatasetDescriptorStore descriptors,
  required LeaseHolder leases,
  required PartitionFence fence,
  required PullPartition partition,
  required int generation,
  required CopyStamp sent,
}) async {
  if (error.isConnectivity) return reasonFirstRunOffline;
  if (!fence.isActive(partition, atGeneration: generation)) {
    return reasonPartitionFenced;
  }
  final labelled = DatasetDescriptor.tryParse(error.details['dataset']);
  if (labelled != null) {
    try {
      await runWhileActive(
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
          await leases.observe(partition, labelled);
        },
      );
    } on PullOvertaken {
      // The copy moved on; the label describes one that is gone.
    }
  }
  if (error.locks) {
    await descriptors.revoke(partition, error.code ?? 'ACCESS_REVOKED');
  }
  if (error.demandsFullResync) return reasonCopyChanged;
  return error.code ?? 'PRELOAD_FAILED';
}
