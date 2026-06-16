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

  Future<void> enqueue(SyncOperation operation) async {
    // Deduplicate FIRST: an in-place update of an existing pending op never
    // grows the queue, so it must be allowed even when the queue is full.
    final existingIndex = _queue.indexWhere(
      (op) =>
          op.table == operation.table &&
          op.entityId == operation.entityId &&
          op.type == operation.type &&
          op.status == SyncStatus.pending,
    );

    if (existingIndex >= 0) {
      _queue[existingIndex] = operation.copyWith(
        data: operation.data,
        timestamp: operation.timestamp,
      );
      await _persist();
      return;
    }

    // Capacity guard (Finding #23). Only evict TERMINAL (retry-exhausted)
    // ops, oldest-first; never drop an unresolved op — surface an error.
    if (_queue.length >= maxQueueSize) {
      _evictOldestTerminal();
      if (_queue.length >= maxQueueSize) {
        throw StateError(
          'Sync queue is full ($maxQueueSize unresolved operations); '
          'cannot accept new offline write without dropping pending data. '
          'Reconnect to sync before saving more.',
        );
      }
    }

    _queue.add(operation);
    await _persist();
  }

  /// Removes the oldest terminal op to make room (R4-24: conflicted ops are
  /// server-wins-resolved + never otherwise drained, so they are evictable too).
  void _evictOldestTerminal() {
    var oldestIndex = -1;
    int? oldestTs;
    for (var i = 0; i < _queue.length; i++) {
      final op = _queue[i];
      final terminal = op.status == SyncStatus.conflicted ||
          (op.status == SyncStatus.failed && op.retries >= maxRetries);
      if (!terminal) continue;
      if (oldestTs == null || op.timestamp < oldestTs) {
        oldestTs = op.timestamp;
        oldestIndex = i;
      }
    }
    if (oldestIndex >= 0) _queue.removeAt(oldestIndex);
  }

  Future<void> markSyncing(String id) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return; // Operation already removed
    _queue[opIndex].status = SyncStatus.syncing;
    await _persist();
  }

  Future<void> markCompleted(String id) async {
    _queue.removeWhere((o) => o.id == id);
    await _persist();
  }

  /// Record a failed drain attempt. [permanent] (R4-44 dead-letter) sends a
  /// NON-retryable op straight to `failed` so a lost upload surfaces, not drops.
  Future<void> markFailed(String id, String error, {bool permanent = false}) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return; // Operation already removed
    final op = _queue[opIndex];
    op.retries = permanent ? maxRetries : op.retries + 1;
    op.lastError = error;
    op.lastAttemptAt = DateTime.now().millisecondsSinceEpoch;
    op.status =
        op.retries >= maxRetries ? SyncStatus.failed : SyncStatus.pending;
    await _persist();
  }

  Future<void> markConflicted(String id, String reason) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return; // Operation already removed
    final op = _queue[opIndex];
    op.status = SyncStatus.conflicted;
    op.lastError = reason;
    await _persist();
  }

  /// F-007: record a connectivity-failure attempt that did NOT consume the
  /// retry budget. Reverts syncing→pending (keeps the op replayable) and
  /// anchors backoff to now without incrementing retries.
  Future<void> touchAttempt(String id, [String? note]) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return;
    final op = _queue[opIndex];
    if (op.status == SyncStatus.syncing) op.status = SyncStatus.pending;
    op.lastAttemptAt = DateTime.now().millisecondsSinceEpoch;
    op.lastError = note ?? op.lastError;
    await _persist();
  }

  /// F-007 recovery: resurrect failed ops to pending (clean counter) so the
  /// banner's "Tap to retry" replays them. Returns the count.
  Future<int> requeueFailed() async {
    var count = 0;
    for (final op in _queue) {
      if (op.status == SyncStatus.failed) {
        op.status = SyncStatus.pending;
        op.retries = 0;
        op.lastAttemptAt = null;
        op.lastError = null;
        count++;
      }
    }
    if (count > 0) await _persist();
    return count;
  }

  /// All ops regardless of status — diagnostics / fencing (F-008).
  List<SyncOperation> get all => List.unmodifiable(_queue);

  int get conflictedCount =>
      _queue.where((op) => op.status == SyncStatus.conflicted).length;

  Future<void> clearAll() async {
    _queue.clear();
    await _persist();
  }

  Future<void> _persist() async {
    await _persistence.persist(_queue);
    notifyListeners(); // FLT-3: badges/banner track the queue live
  }

  /// Diagnostics: the quarantined corrupt payload from the last load, if any.
  Future<String?> readCorruptQuarantine() => _persistence.readQuarantine();
}
