import '../../../core/offline/pull/dataset_descriptor.dart';
import '../../../core/offline/pull/partition_switch.dart';
import '../../../core/offline/pull/pull_page.dart';
import '../../../core/offline/pull/pull_partition.dart';
import '../../../core/offline/pull/pull_stores.dart';

/// Writes one preload page in one local transaction, under the same fence and
/// bounds as a pulled page. Returns null when committed, otherwise the reason
/// nothing was written; a refusal by the store also locks the partition.
Future<String?> commitPreloadPage({
  required LocalTransactionRunner transactions,
  required DatasetDescriptorStore descriptors,
  required PullPageSink sink,
  required PartitionFence fence,
  required PullPartition partition,
  required int generation,
  required bool first,
  required Map<String, List<Map<String, dynamic>>> pages,
}) async {
  try {
    final committed = await runWhileActive(
      transactions: transactions,
      fence: fence,
      partition: partition,
      generation: generation,
      body: () async {
        if (first) await sink.purgePartition(partition.key);
        for (final entry in pages.entries) {
          await sink.upsert(partition.key, entry.key, entry.value);
        }
        await sink.enforceBounds(partition.key);
      },
    );
    return committed ? null : reasonPartitionFenced;
  } on PullProjectionRefusal catch (refusal) {
    await descriptors.lock(partition, refusal.reason);
    return refusal.reason;
  }
}
