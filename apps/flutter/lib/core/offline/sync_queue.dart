import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'sync_operation.dart';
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
    // F-024: decode is per-entry with salvage + quarantine + Sentry capture
    // (in SyncQueuePersistence.load) so one malformed entry never wipes the
    // whole queue, and a corrupt blob can never crash-loop startup (init is
    // awaited before runApp).
    final load = await _persistence.load();
    _queue = List<SyncOperation>.of(load.operations); // growable copy

    // FLT-1 crash recovery: an op left in `syncing` (app killed between
    // markSyncing and markCompleted) is invisible to [pending] and would be
    // orphaned FOREVER. Re-queue it — server upserts are idempotent.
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
  /// in-memory `_queue`, and both persist by whole-blob overwrite. Mutating the
  /// STALE in-memory snapshot (the old behaviour) let one isolate's write clobber
  /// the other's — e.g. a background `markCompleted` persisting a reduced list on
  /// top of a foreground `enqueue`, silently dropping a queued offline attendance/
  /// grade write. Reloading the persisted state first means a concurrent change
  /// from the other isolate is MERGED, not lost. (The residual sub-millisecond
  /// read→write interleave is fully closed only by the Drift migration noted
  /// above; this removes the wide-window loss that spanned a whole drain.)
  Future<T> _mutate<T>(T Function(List<SyncOperation> q) mutate) async {
    final fresh = List<SyncOperation>.of((await _persistence.load()).operations);
    final result = mutate(fresh); // may throw (e.g. queue full) → no persist
    _queue = fresh;
    await _persistence.persist(fresh);
    notifyListeners(); // FLT-3: badges/banner track the queue live
    return result;
  }

  Future<void> enqueue(SyncOperation operation) async {
    await _mutate((q) {
      // Deduplicate FIRST: an in-place update of an existing pending op never
      // grows the queue, so it must be allowed even when the queue is full.
      final existingIndex = q.indexWhere(
        (op) =>
            op.table == operation.table &&
            op.entityId == operation.entityId &&
            op.type == operation.type &&
            op.status == SyncStatus.pending,
      );

      if (existingIndex >= 0) {
        q[existingIndex] = operation.copyWith(
          data: operation.data,
          timestamp: operation.timestamp,
        );
        return;
      }

      // Capacity guard (Finding #23). Only evict TERMINAL (retry-exhausted)
      // ops, oldest-first; never drop an unresolved op — surface an error.
      if (q.length >= maxQueueSize) {
        _evictOldestTerminal(q);
        if (q.length >= maxQueueSize) {
          throw StateError(
            'Sync queue is full ($maxQueueSize unresolved operations); '
            'cannot accept new offline write without dropping pending data. '
            'Reconnect to sync before saving more.',
          );
        }
      }

      q.add(operation);
    });
  }

  /// Removes the oldest terminal op to make room (R4-24: conflicted ops are
  /// server-wins-resolved + never otherwise drained, so they are evictable too).
  void _evictOldestTerminal(List<SyncOperation> q) {
    var oldestIndex = -1;
    int? oldestTs;
    for (var i = 0; i < q.length; i++) {
      final op = q[i];
      final terminal = op.status == SyncStatus.conflicted ||
          (op.status == SyncStatus.failed && op.retries >= maxRetries);
      if (!terminal) continue;
      if (oldestTs == null || op.timestamp < oldestTs) {
        oldestTs = op.timestamp;
        oldestIndex = i;
      }
    }
    if (oldestIndex >= 0) q.removeAt(oldestIndex);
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

  /// Record a failed drain attempt. [permanent] (R4-44 dead-letter) sends a
  /// NON-retryable op straight to `failed` so a lost upload surfaces, not drops.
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

  Future<void> markConflicted(String id, String reason) async {
    await _mutate((q) {
      final opIndex = q.indexWhere((o) => o.id == id);
      if (opIndex == -1) return; // Operation already removed
      final op = q[opIndex];
      op.status = SyncStatus.conflicted;
      op.lastError = reason;
    });
  }

  /// F-007: record a connectivity-failure attempt that did NOT consume the
  /// retry budget. Reverts syncing→pending (keeps the op replayable) and
  /// anchors backoff to now without incrementing retries.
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

  /// F-007 recovery: resurrect failed ops to pending (clean counter) so the
  /// banner's "Tap to retry" replays them. Returns the count.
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
    // Intentional whole-blob clear (logout / user switch): drop everything.
    _queue = [];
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
