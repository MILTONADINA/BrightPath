import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'sync_operation.dart';
import 'sync_queue_mutations.dart';
import 'sync_queue_persistence.dart';

// Re-export the SyncOperation types so callers importing sync_queue.dart do not
// need to update their imports to reach them.
export 'sync_operation.dart'
    show SyncOperation, SyncOperationType, SyncStatus, ConflictStrategy;
export 'sync_queue_persistence.dart' show SyncQueuePersistence, SyncQueueLoad;

/// Simple queue backed by secure storage (for MVP).
///
/// MIGRATION NOTE: should migrate to the Drift [SyncOperations] table for
/// atomic, tenant-scoped, uncapped writes (see `app_database.dart`).
class SyncQueueManager extends ChangeNotifier {
  static const maxQueueSize = 500;
  static const maxRetries = 5;

  final SyncQueuePersistence _persistence;
  List<SyncOperation> _queue = [];

  SyncQueueManager({FlutterSecureStorage? storage, SyncQueuePersistence? persistence})
      : _persistence = persistence ??
            SyncQueuePersistence(
              storage: storage ?? const FlutterSecureStorage(),
            );

  Future<void> init() async {
    // F-024: per-entry decode with salvage + quarantine + Sentry capture (in
    // SyncQueuePersistence.load) so one malformed entry never wipes the queue
    // and a corrupt blob can't crash-loop startup (init is awaited before run).
    final load = await _persistence.load();
    _queue = List<SyncOperation>.of(load.operations); // growable copy

    // FLT-1 crash recovery: an op left `syncing` (app killed mid-drain) is
    // invisible to [pending] and orphaned forever. Re-queue it (upserts idempotent).
    var recovered = false;
    for (final op in _queue) {
      if (op.status == SyncStatus.syncing) {
        op.status = SyncStatus.pending;
        recovered = true;
      }
    }
    // Re-persist on syncing recovery or per-entry salvage; a whole-blob reset
    // already deleted the key, so don't re-write an empty list.
    final salvaged = load.corruptCount > 0 && !load.wholeBlobReset;
    if (recovered || salvaged) await _persist();
  }

  List<SyncOperation> get pending =>
      _queue.where((op) => op.status == SyncStatus.pending).toList();

  List<SyncOperation> get failed =>
      _queue.where((op) => op.status == SyncStatus.failed).toList();

  int get pendingCount => pending.length;
  int get failedCount => failed.length;

  /// Read-modify-write against DURABLE storage: re-load the persisted queue,
  /// apply [mutate] to THAT fresh list, then persist it.
  ///
  /// CROSS-ISOLATE SAFETY: the foreground [SyncService] and the WorkManager
  /// background isolate each run their own [SyncQueueManager] with its own
  /// in-memory `_queue`, persisting by whole-blob overwrite. Reloading the
  /// persisted state first means a concurrent change from the other isolate is
  /// MERGED, not lost (mutating the stale snapshot let one clobber the other,
  /// silently dropping a queued write). The residual sub-ms interleave is closed
  /// only by the Drift migration noted above.
  Future<T> _mutate<T>(T Function(List<SyncOperation> q) mutate) async {
    final fresh = List<SyncOperation>.of((await _persistence.load()).operations);
    final result = mutate(fresh); // may throw (e.g. queue full) → no persist
    _queue = fresh;
    await _persistence.persist(fresh);
    notifyListeners(); // FLT-3: badges/banner track the queue live
    return result;
  }

  Future<void> enqueue(SyncOperation operation) async {
    // Dedup / capacity-guard logic lives in SyncQueueMutations; it runs against
    // the freshly re-loaded queue so cross-isolate merges are preserved.
    await _mutate(
      (q) => SyncQueueMutations.enqueue(
        q,
        operation,
        maxQueueSize: maxQueueSize,
        maxRetries: maxRetries,
      ),
    );
  }

  /// Atomically CLAIM a pending op (pending→syncing in one RMW). Returns false
  /// when missing or already claimed by a concurrent drain, so each op sends —
  /// and its retry is charged — exactly once (Fix: double-drain).
  Future<bool> claim(String id) async {
    return _mutate((q) {
      final i = q.indexWhere((o) => o.id == id);
      if (i == -1 || q[i].status != SyncStatus.pending) return false;
      q[i].status = SyncStatus.syncing;
      return true;
    });
  }

  Future<void> markSyncing(String id) async {
    await _mutate((q) {
      final opIndex = q.indexWhere((o) => o.id == id);
      if (opIndex == -1) return; // Operation already removed
      q[opIndex].status = SyncStatus.syncing;
    });
  }

  Future<void> markCompleted(String id) async {
    await _mutate((q) => q.removeWhere((o) => o.id == id));
  }

  /// Record a failed drain attempt. [permanent] (R4-44) sends a non-retryable op
  /// straight to `failed` so a lost upload surfaces, not drops.
  Future<void> markFailed(String id, String error, {bool permanent = false}) async {
    await _mutate((q) {
      final opIndex = q.indexWhere((o) => o.id == id);
      if (opIndex == -1) return; // Operation already removed
      final op = q[opIndex];
      op.retries = permanent ? maxRetries : op.retries + 1;
      op.lastError = error;
      op.lastAttemptAt = DateTime.now().millisecondsSinceEpoch;
      op.status =
          op.retries >= maxRetries ? SyncStatus.failed : SyncStatus.pending;
    });
  }

  /// R68: durable replay CHECKPOINT — merge [patch] into a queued op's `data` so
  /// the upload replay resumes from the confirmed fileId instead of re-uploading.
  Future<void> patchData(String id, Map<String, dynamic> patch) async {
    await _mutate((q) {
      final i = q.indexWhere((o) => o.id == id);
      if (i != -1) q[i].data.addAll(patch);
    });
  }
  Future<void> markConflicted(String id, String reason) async {
    await _mutate((q) {
      final opIndex = q.indexWhere((o) => o.id == id);
      if (opIndex == -1) return; // Operation already removed
      final op = q[opIndex];
      op.status = SyncStatus.conflicted;
      op.lastError = reason;
    });
  }

  /// F-007: record a connectivity-failure attempt that did NOT consume the retry
  /// budget. Reverts syncing→pending and re-anchors backoff without a retry bump.
  Future<void> touchAttempt(String id, [String? note]) async {
    await _mutate((q) {
      final opIndex = q.indexWhere((o) => o.id == id);
      if (opIndex == -1) return;
      final op = q[opIndex];
      if (op.status == SyncStatus.syncing) op.status = SyncStatus.pending;
      op.lastAttemptAt = DateTime.now().millisecondsSinceEpoch;
      op.lastError = note ?? op.lastError;
    });
  }

  /// F-007 recovery: resurrect failed ops to pending (clean counter) for the
  /// banner's "Tap to retry". Returns the count.
  Future<int> requeueFailed() async {
    return _mutate((q) {
      var count = 0;
      for (final op in q) {
        if (op.status == SyncStatus.failed) {
          op.status = SyncStatus.pending;
          op.retries = 0;
          op.lastAttemptAt = null;
          op.lastError = null;
          count++;
        }
      }
      return count;
    });
  }

  /// All ops regardless of status — diagnostics / fencing (F-008).
  List<SyncOperation> get all => List.unmodifiable(_queue);

  int get conflictedCount =>
      _queue.where((op) => op.status == SyncStatus.conflicted).length;

  Future<void> clearAll() async {
    _queue = []; // intentional whole-blob clear (logout / user switch)
    await _persistence.persist(_queue);
    notifyListeners();
  }

  Future<void> _persist() async {
    await _persistence.persist(_queue);
    notifyListeners(); // FLT-3: badges/banner track the queue live
  }

  /// Diagnostics: the quarantined corrupt payload from the last load, if any.
  Future<String?> readCorruptQuarantine() => _persistence.readQuarantine();
}
