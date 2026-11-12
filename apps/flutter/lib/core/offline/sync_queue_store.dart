import 'sync_operation.dart';

/// Result of loading the persisted queue from storage.
class SyncQueueLoad {
  /// Operations that decoded successfully.
  final List<SyncOperation> operations;

  /// How many persisted entries failed to decode and were skipped/quarantined.
  final int corruptCount;

  /// True when the whole blob was unparseable (not just individual entries).
  final bool wholeBlobReset;

  const SyncQueueLoad({
    required this.operations,
    this.corruptCount = 0,
    this.wholeBlobReset = false,
  });
}

/// Durable storage contract of [SyncQueueManager]: load the whole queue,
/// persist one whole generation, delete it, and read the last quarantine
/// note. Implemented by the Drift operation-record store (feature 27 FR-005)
/// and by the legacy secure-storage persistence, which is kept only so the
/// Drift store can migrate its data once and delete it.
abstract interface class SyncQueueStore {
  Future<SyncQueueLoad> load();

  Future<void> persist(List<SyncOperation> queue);

  Future<void> delete();

  Future<String?> readQuarantine();
}
