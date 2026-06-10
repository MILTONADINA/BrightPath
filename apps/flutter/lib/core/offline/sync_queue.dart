import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'sync_operation.dart';

// Re-export the SyncOperation types so callers importing sync_queue.dart do not
// need to update their imports to reach them.
export 'sync_operation.dart'
    show SyncOperation, SyncOperationType, SyncStatus, ConflictStrategy;

/// Simple queue backed by secure storage (for MVP).
///
/// MIGRATION NOTE: This class should be migrated to the Drift [SyncOperations]
/// table defined in `lib/core/database/tables.dart`. The Drift-backed
/// implementation provides:
///   - Atomic writes (no risk of JSON truncation on crash)
///   - Indexed queries (fast tenant-scoped lookups)
///   - Transactional upserts alongside cached entity writes
///   - No size limits from secure-storage encryption overhead
///
/// Migration steps (incremental — both implementations can coexist):
///   1. Create a `SyncOperationsDao` in `lib/core/database/daos/`.
///   2. Wire [SyncQueueManager.enqueue] to write to the Drift table.
///   3. Wire [SyncQueueManager.pending] getter to query the Drift table.
///   4. Remove the FlutterSecureStorage backing once migration is verified.
///
/// See `lib/core/database/app_database.dart` for the database setup.
class SyncQueueManager extends ChangeNotifier {
  static const _storageKey = 'sync_queue';
  static const maxQueueSize = 500;
  static const maxRetries = 5;

  final FlutterSecureStorage _storage;
  List<SyncOperation> _queue = [];

  SyncQueueManager({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  Future<void> init() async {
    // FLT-2: a corrupt persisted queue must never crash startup — init() is
    // awaited before runApp, so an unguarded decode here is a crash LOOP
    // (every launch re-reads the same bad blob). Reset instead: losing queued
    // ops is bad, but an unopenable app guarantees losing them anyway.
    try {
      final data = await _storage.read(key: _storageKey);
      if (data != null) {
        final list = jsonDecode(data) as List;
        _queue = list
            .map((e) => SyncOperation.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    } catch (e) {
      debugPrint('[SyncQueue] corrupt persisted queue — resetting: $e');
      _queue = [];
      await _storage.delete(key: _storageKey);
    }
    // FLT-1 crash recovery: an op left in `syncing` (app killed between
    // markSyncing and markCompleted) is invisible to the pending getter and
    // would be orphaned FOREVER — silent offline data loss. Re-queue it:
    // server upserts are idempotent on the client-generated id, so replaying
    // a possibly-already-applied op is safe.
    var recovered = false;
    for (final op in _queue) {
      if (op.status == SyncStatus.syncing) {
        op.status = SyncStatus.pending;
        recovered = true;
      }
    }
    if (recovered) await _persist();
  }

  List<SyncOperation> get pending =>
      _queue.where((op) => op.status == SyncStatus.pending).toList();

  List<SyncOperation> get failed =>
      _queue.where((op) => op.status == SyncStatus.failed).toList();

  int get pendingCount => pending.length;
  int get failedCount => failed.length;

  Future<void> enqueue(SyncOperation operation) async {
    // Deduplicate FIRST: an in-place update of an existing pending op never
    // grows the queue, so it must never trip the capacity guard (and must be
    // allowed even when the queue is full).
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

    // Capacity guard (Finding #23). Only ever evict TERMINAL ops — failed ops
    // that have exhausted their retries — oldest-first. NEVER drop a still
    // pending/syncing/conflicted op: those are unresolved offline writes and
    // discarding one is silent data loss. If the queue is full of unresolved
    // ops, surface an error instead of dropping the NEW write.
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

  /// Removes the single oldest terminal (retry-exhausted failed) op to make
  /// room. Oldest-first by insertion order ([timestamp]).
  void _evictOldestTerminal() {
    var oldestIndex = -1;
    int? oldestTs;
    for (var i = 0; i < _queue.length; i++) {
      final op = _queue[i];
      final terminal =
          op.status == SyncStatus.failed && op.retries >= maxRetries;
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

  Future<void> markFailed(String id, String error) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return; // Operation already removed
    final op = _queue[opIndex];
    op.retries++;
    op.lastError = error;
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

  int get conflictedCount =>
      _queue.where((op) => op.status == SyncStatus.conflicted).length;

  Future<void> clearAll() async {
    _queue.clear();
    await _persist();
  }

  Future<void> _persist() async {
    await _storage.write(
      key: _storageKey,
      value: jsonEncode(_queue.map((e) => e.toJson()).toList()),
    );
    // FLT-3: every mutation funnels through here — notify so syncStateProvider
    // (badges, failure banner) tracks the queue live instead of one snapshot.
    notifyListeners();
  }
}
