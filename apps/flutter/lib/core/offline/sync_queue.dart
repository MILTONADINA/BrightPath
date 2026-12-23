import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../auth/app_secure_storage.dart';
import '../auth/refresh_only_session.dart';
import 'conflict_resolution_keep_mine.dart';
import 'sync_connectivity_mutations.dart';
import 'sync_failed_queue_mutations.dart';
import 'sync_operation.dart';
import 'sync_quarantine_mutations.dart';
import 'sync_queue_conflict_mutations.dart';
import 'sync_queue_lock.dart';
import 'sync_queue_mutations.dart';
import 'sync_queue_persistence.dart';
import 'sync_queue_state_mutations.dart';
import 'sync_rate_limit_mutations.dart';

// Re-export the SyncOperation types so callers importing sync_queue.dart do not
// need to update their imports to reach them.
export 'sync_operation.dart'
    show
        SyncOperation,
        SyncOperationType,
        SyncStatus,
        ConflictState,
        ConflictResolution,
        ServerVersion;
export 'sync_queue_persistence.dart'
    show SyncQueuePersistence, SyncQueueLoad, SyncQueueStore;

part 'sync_queue_payload_ops.dart';
part 'sync_queue_scoped_ops.dart';

/// Offline queue over a [SyncQueueStore]. Production uses the Drift
/// operation-record store (feature 27 FR-005, `sync_queue_drift_store.dart`);
/// the secure-storage default remains only for legacy callers and migration.
class SyncQueueManager extends ChangeNotifier {
  static const maxQueueSize = 500;
  static const maxRetries = 5;

  final SyncQueueStore _persistence;
  final SyncQueueLock _lock;
  final Future<String?> Function() _currentGeneration;
  List<SyncOperation> _queue = [];

  SyncQueueManager({
    FlutterSecureStorage? storage,
    SyncQueueStore? persistence,
    SyncQueueLock? lock,
    Future<String?> Function()? currentGeneration,
  })  : _persistence = persistence ??
            SyncQueuePersistence(
              storage: storage ?? appSecureStorage,
            ),
        _lock = lock ?? SyncQueueLock(),
        _currentGeneration = currentGeneration ??
            (() => persistedSessionGeneration(storage ?? appSecureStorage));

  /// The session generation an enqueue records now (ADR-012 F7). Typed
  /// intents read the same source, so both queues fence on one authority.
  Future<String?> sessionGeneration() => _currentGeneration();

  Future<void> init() async {
    var changed = false;
    await _lock.synchronized(() async {
      // F-024: per-entry decode with salvage + quarantine + Sentry capture (in
      // SyncQueuePersistence.load) so one malformed entry never wipes the queue
      // and a corrupt blob can't crash-loop startup (init is awaited before run).
      final load = await _persistence.load();
      _queue = List<SyncOperation>.of(load.operations); // growable copy

      // FLT-1 crash recovery: an op left `syncing` (app killed mid-drain) is
      // invisible to [pending] and orphaned forever. Re-queue it (upserts idempotent).
      // A fresh claim is still a live request in another engine, so only a legacy
      // unleased claim or one older than the documented safe lease is recovered.
      final now = DateTime.now().millisecondsSinceEpoch;
      final recovered = SyncQueueStateMutations.recoverStaleClaims(_queue, now);
      final rebased = SyncRateLimitMutations.rebaseClockRollback(_queue, now);
      // Re-persist on syncing recovery or per-entry salvage; a whole-blob reset
      // already deleted the key, so don't re-write an empty list.
      final salvaged = load.corruptCount > 0 && !load.wholeBlobReset;
      changed = recovered || rebased || salvaged;
      if (changed) await _persistence.persist(_queue);
    });
    if (changed) {
      notifyListeners(); // FLT-3: badges/banner track the queue live
    }
  }

  List<SyncOperation> get pending => _queue
      .where(
        (op) =>
            op.status == SyncStatus.pending ||
            op.status == SyncStatus.indeterminate,
      )
      .toList();

  List<SyncOperation> get failed =>
      _queue.where((op) => op.status == SyncStatus.failed).toList();

  /// ADR-012 F7: retained intents that may never dispatch because the session
  /// generation they were captured under is not the current one (or is
  /// unknown). They stay durable under their owner, never dropped or re-bound.
  List<SyncOperation> get quarantined =>
      _queue.where((op) => op.status == SyncStatus.quarantined).toList();

  int get pendingCount => pending.length;
  int get failedCount => failed.length;
  int get quarantinedCount => quarantined.length;

  /// Read-modify-write against DURABLE storage: re-load the persisted queue,
  /// apply [mutate] to THAT fresh list, then persist it.
  ///
  /// CROSS-ISOLATE SAFETY: the foreground [SyncService] and the WorkManager
  /// background isolate each run their own [SyncQueueManager] with its own
  /// in-memory `_queue`, persisting by whole-blob overwrite. Reloading the
  /// persisted state first means a concurrent change from the other isolate is
  /// MERGED, not lost (mutating the stale snapshot let one clobber the other,
  /// silently dropping a queued write). The residual sub-ms interleave previously
  /// left for the Drift migration is now closed by an OS cross-isolate file lock.
  Future<T> _mutate<T>(T Function(List<SyncOperation> q) mutate) async {
    final result = await _lock.synchronized(() async {
      final fresh =
          List<SyncOperation>.of((await _persistence.load()).operations);
      final value = mutate(fresh); // may throw (e.g. queue full) → no persist
      await _persistence.persist(fresh);
      _queue = fresh;
      return value;
    });
    notifyListeners(); // FLT-3: badges/banner track the queue live
    return result;
  }

  /// ADR-012 F7: record the session generation at enqueue, from the custody
  /// entry. Every enqueue path goes through this, so a queued intent always
  /// carries the generation it was captured under. A generation that cannot be
  /// read stays empty, which the drain treats as unprovable (fail closed).
  Future<SyncOperation> captureGenerationOf(SyncOperation operation) async {
    if (operation.captureGeneration.isNotEmpty) return operation;
    final generation = await _currentGeneration();
    if (generation == null || generation.isEmpty) return operation;
    return operation.copyWith(captureGeneration: generation);
  }

  Future<void> enqueue(SyncOperation operation) async {
    // Dedup / capacity-guard logic lives in SyncQueueMutations; it runs against
    // the freshly re-loaded queue so cross-isolate merges are preserved.
    final stamped = await captureGenerationOf(operation);
    await _mutate(
      (q) => SyncQueueMutations.enqueue(
        q,
        stamped,
        maxQueueSize: maxQueueSize,
      ),
    );
  }

  /// Atomically CLAIM a pending op (pending→syncing in one RMW). Returns false
  /// when missing or already claimed by a concurrent drain, so each op sends —
  /// and its retry is charged — exactly once (Fix: double-drain).
  Future<bool> claim(String id) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    return _mutate((q) {
      SyncRateLimitMutations.rebaseClockRollback(q, now);
      return SyncQueueStateMutations.claim(q, id, now);
    });
  }

  /// See [SyncQueueConflictMutations.tryAgain].
  Future<bool> tryAgainAtomically(String id, String userId, String tenantId) =>
      _mutate(
        (q) => SyncQueueConflictMutations.tryAgain(
          q,
          id,
          userId: userId,
          tenantId: tenantId,
        ),
      );

  /// All ops regardless of status — diagnostics / fencing (F-008).
  List<SyncOperation> get all => List.unmodifiable(_queue);

  int get conflictedCount =>
      _queue.where((op) => op.status == SyncStatus.conflicted).length;

  Future<void> clearAll() async {
    await _lock.synchronized(() async {
      final cleared = <SyncOperation>[];
      // intentional whole-blob clear (logout / user switch)
      await _persistence.persist(cleared);
      _queue = cleared;
    });
    notifyListeners();
  }

  /// Diagnostics: the quarantined corrupt payload from the last load, if any.
  Future<String?> readCorruptQuarantine() => _persistence.readQuarantine();
}
