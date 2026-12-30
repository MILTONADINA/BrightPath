import 'dataset_descriptor.dart';
import 'pull_page.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';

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
  if (previous == null) {
    // Nothing to switch from (first activation, or the same partition again):
    // rows another owner left behind (a failed sign-out wipe) still go.
    if (next != null) await sink.purgeOtherOwners(next);
    return;
  }
  await transactions.run(() async {
    if (next == null || !previous.sameOwner(next)) {
      await sink.purgePartition(previous.key);
    }
    if (next == null) {
      await checkpoints.requireResync(previous);
      await descriptors.lock(previous, reasonPartitionFenced);
      return;
    }
    await sink.purgeOtherOwners(next);
    await checkpoints.purgeOtherOwners(next);
    await descriptors.purgeOtherOwners(next);
    await descriptors.lockAllExcept(next, reasonPartitionFenced);
  });
}

/// Runs [body] in one local transaction that commits only while [partition]
/// stayed active from the first statement to the last. A switch at any point
/// in between rolls everything back and returns false (FR-017).
Future<bool> runWhileActive({
  required LocalTransactionRunner transactions,
  required PartitionFence fence,
  required PullPartition partition,
  required int generation,
  required Future<void> Function() body,
}) async {
  void check() {
    if (!fence.isActive(partition, atGeneration: generation)) {
      throw const _Fenced();
    }
  }

  try {
    await transactions.run(() async {
      check();
      await body();
      check();
    });
    return true;
  } on _Fenced {
    return false;
  }
}

class _Fenced implements Exception {
  const _Fenced();
}
