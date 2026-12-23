import '../../../core/offline/pull/dataset_descriptor.dart';
import '../../../core/offline/pull/partition_switch.dart';
import '../../../core/offline/pull/pull_currency.dart';
import '../../../core/offline/pull/pull_page.dart';
import '../../../core/offline/pull/pull_partition.dart';
import '../../../core/offline/pull/pull_stores.dart';

/// Writes one preload page, its rows and its descriptor, in one transaction
/// under the same fence, ordering rule and bounds as a pulled page. [sent] is
/// the copy as it was when the page was asked for. Returns null when committed,
/// otherwise the reason nothing was written.
Future<String?> commitPreloadPage({
  required LocalTransactionRunner transactions,
  required DatasetDescriptorStore descriptors,
  required PullPageSink sink,
  required PartitionFence fence,
  required PullPartition partition,
  required int generation,
  required CopyStamp sent,
  required bool first,
  required Map<String, List<Map<String, dynamic>>> pages,
  required Future<void> Function() observe,
}) async {
  try {
    final committed = await runWhileActive(
      transactions: transactions,
      fence: fence,
      partition: partition,
      generation: generation,
      body: () async {
        // Before any write: a revocation is final for the copy it reached.
        await requireSameCopy(
          descriptors: descriptors,
          partition: partition,
          sent: sent,
        );
        if (first) await sink.purgePartition(partition.key);
        for (final entry in pages.entries) {
          await sink.upsert(partition.key, entry.key, entry.value);
        }
        await sink.enforceBounds(partition.key);
        await observe();
        await descriptors.recordWrite(partition);
      },
    );
    return committed ? null : reasonPartitionFenced;
  } on PullOvertaken catch (stale) {
    return stale.revokedReason ?? reasonCopyChanged;
  } on PullProjectionRefusal catch (refusal) {
    await descriptors.lock(partition, refusal.reason);
    return refusal.reason;
  }
}
