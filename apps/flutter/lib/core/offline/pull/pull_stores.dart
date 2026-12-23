import 'authorization_lease.dart';
import 'dataset_descriptor.dart';
import 'pull_partition.dart';

/// Durable pull checkpoint of one partition (FR-016). `cursor` is the opaque
/// signed server cursor; null means the next pull is a full (bootstrap) pull.
class PullCheckpoint {
  const PullCheckpoint({
    required this.partitionKey,
    required this.cursor,
    required this.resyncRequired,
  });
  final String partitionKey;
  final String? cursor;

  /// Set when the server demanded a bounded full resync; cleared only by a
  /// committed full pull.
  final bool resyncRequired;
}

/// Stored dataset descriptor with its lease custody and lock (FR-001, FR-003).
class StoredDataset {
  const StoredDataset({
    required this.partitionKey,
    required this.descriptor,
    required this.custody,
    required this.lockReason,
  });
  final String partitionKey;

  /// Null when the stored JSON no longer parses: shown as unavailable.
  final DatasetDescriptor? descriptor;
  final LeaseCustody? custody;
  final String? lockReason;
  bool get isLocked => lockReason != null;
}

/// Checkpoint store. Writes MUST run inside the caller's local transaction so
/// the checkpoint commits atomically with the applied page.
abstract class PullCheckpointStore {
  Future<PullCheckpoint?> read(PullPartition partition);

  /// Writes the cursor and clears `resyncRequired`.
  Future<void> advance(PullPartition partition, String cursor);

  /// Drops the cursor and records that a full resync is demanded.
  Future<void> requireResync(PullPartition partition);

  /// Deletes every checkpoint not owned by [keep]'s principal and tenant.
  Future<void> purgeOtherOwners(PullPartition keep);
}

/// A partition's copy at one moment; taken before a request is sent.
class CopyStamp {
  const CopyStamp({
    required this.writes,
    required this.revocations,
    this.lockReason,
  });

  /// Committed writes of the copy (a page or a resync purge).
  final int writes;

  /// Observations of lost authority, counted even when nothing is stored.
  final int revocations;
  final String? lockReason;
}

abstract class DatasetDescriptorStore {
  Future<CopyStamp> stamp(PullPartition partition);

  /// Counts a committed write of the copy; call inside its transaction.
  Future<void> recordWrite(PullPartition partition);

  /// Lost authority was observed: locks the partition and counts it, so no
  /// answer asked for earlier can write or unlock the copy.
  Future<void> revoke(PullPartition partition, String reason);

  Future<StoredDataset?> read(PullPartition partition);
  Future<void> write(
    PullPartition partition,
    DatasetDescriptor descriptor,
    LeaseCustody? custody,
  );
  Future<void> writeCustody(PullPartition partition, LeaseCustody custody);
  Future<void> lock(PullPartition partition, String reason);

  /// Locks every partition except [active] (school/profile switch).
  Future<void> lockAllExcept(PullPartition active, String reason);

  /// Deletes every descriptor not owned by [keep]'s principal and tenant.
  Future<void> purgeOtherOwners(PullPartition keep);
}

/// Runs [body] in one local transaction; a throw rolls everything back.
abstract class LocalTransactionRunner {
  Future<T> run<T>(Future<T> Function() body);
}
