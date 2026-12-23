import 'pull_partition.dart';
import 'pull_stores.dart';

/// The cursor a pull resumes from; null means a full (bootstrap) pull.
String? resumeCursor(PullCheckpoint? checkpoint) =>
    checkpoint == null || checkpoint.resyncRequired ? null : checkpoint.cursor;

/// The partition moved on while the answer travelled; nothing of it applies.
class PullOvertaken implements Exception {
  const PullOvertaken({required this.locked});

  /// Lost authority was observed meanwhile.
  final bool locked;
}

/// An answer applies only to the state it was asked from (FR-016): another
/// pull, a resync, a preload purge or a revocation may have landed since. Call
/// inside the transaction that applies the page.
Future<void> requireUnchanged({
  required PullCheckpointStore checkpoints,
  required DatasetDescriptorStore descriptors,
  required PullPartition partition,
  required String? sentCursor,
}) async {
  if ((await descriptors.read(partition))?.isLocked ?? false) {
    throw const PullOvertaken(locked: true);
  }
  if (resumeCursor(await checkpoints.read(partition)) != sentCursor) {
    throw const PullOvertaken(locked: false);
  }
}
