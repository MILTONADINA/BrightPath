import 'package:drift/drift.dart';

import '../../database/app_database.dart';
import 'device_key_intent_sealer.dart';
import 'intent_capture_stamp.dart';
import 'intent_catalogue.dart';
import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_refusal.dart';
import 'intent_sealer.dart';
import 'intent_store_rows.dart';

export 'intent_store_rows.dart' show IntentDraft, LockedIntent;

part 'intent_store_generation.dart';
part 'intent_store_transitions.dart';

/// Every row of one partition, in sequence order. Locked rows are disclosed,
/// never sent and never deleted.
final class IntentSnapshot {
  final List<OperationIntent> intents;
  final List<LockedIntent> locked;
  const IntentSnapshot(this.intents, this.locked);
}

typedef IntentClock = int Function();

/// Atomic, partitioned Drift store for typed intents (FR-007, FR-010).
///
/// `retain` is the only way an intent comes into existence. It seals the
/// semantic request first (refusing on key failure), then inside ONE SQLite
/// write transaction collapses a duplicate gesture onto the existing intent,
/// checks that every dependency exists in the same partition, allocates the
/// partition sequence and inserts the row. Either the committed row exists
/// when `retain` returns or an [IntentRefusal] is thrown and nothing exists,
/// so the UI may say "queued" only after a successful return.
class IntentStore {
  final AppDatabase _db;
  final IntentPayloadSealer _sealer;
  final IntentClock _now;

  IntentStore(this._db, IntentPayloadSealer sealer, {IntentClock? clock})
      : _sealer = sealerForOpen(sealer, _db),
        _now = clock ?? (() => DateTime.now().millisecondsSinceEpoch);

  $OfflineIntentsTable get _table => _db.offlineIntents;

  Expression<bool> _inPartition($OfflineIntentsTable t, IntentPartition p) =>
      t.principalId.equals(p.principalId) &
      t.tenantId.equals(p.tenantId) &
      t.schoolId.equals(p.schoolId);

  Future<OperationIntent> retain(IntentDraft draft) async {
    final partition = draft.partition;
    final String sealed;
    try {
      sealed = await _sealer.seal(partition, draft.canonicalPayload);
    } on Object {
      throw const IntentRefusal(IntentRefusalReason.sealUnavailable);
    }
    final OfflineIntent row;
    try {
      row = await _db.transaction(() async {
        final candidates = await (_db.select(_table)
              ..where(
                (t) =>
                    _inPartition(t, partition) &
                    t.operationId.equals(draft.operation.wireId) &
                    t.recordId.equals(draft.recordId) &
                    t.semanticDigest.equals(draft.semanticDigest) &
                    t.state.equals(IntentState.committed.name).not(),
              ))
            .get();
        // A double tap or a retried save of the same semantic request keeps
        // exactly one visible intent. Only an intent of the same capture
        // generation is the same gesture: a re-entry after re-login must not
        // collapse onto a stale, fenced intent (ADR-012 F7).
        final duplicate = candidates
            .where(
              (row) =>
                  captureColumnGeneration(row.capturedAuthority) ==
                  draft.captureGeneration,
            )
            .firstOrNull;
        if (duplicate != null) return duplicate;
        await _requireDependencies(partition, draft.dependencies);
        final maxSequence = _table.sequence.max();
        final current = await (_db.selectOnly(_table)
              ..addColumns([maxSequence])
              ..where(_inPartition(_table, partition)))
            .getSingle();
        final next = (current.read(maxSequence) ?? -1) + 1;
        final insert = intentInsertRow(
          draft,
          sealedRequest: sealed,
          sequence: next,
          now: _now(),
        );
        return _db.into(_table).insertReturning(insert);
      });
    } on IntentRefusal {
      rethrow;
    } on Object {
      // Storage pressure, a constraint failure or a closed database: nothing
      // was committed, and the caller must not claim a save.
      throw const IntentRefusal(IntentRefusalReason.storageFailure);
    }
    // Same digest means the same semantic request, so the draft payload is
    // the stored payload; no reopen is needed to answer the caller.
    final intent =
        intentFromRow(row, partition, draft.operation, draft.payload);
    if (intent is OperationIntent) return intent;
    throw const IntentRefusal(IntentRefusalReason.storageFailure);
  }

  Future<void> _requireDependencies(
    IntentPartition partition,
    List<String> dependencies,
  ) async {
    if (dependencies.isEmpty) return;
    final found = await (_db.select(_table)
          ..where(
            (t) => _inPartition(t, partition) & t.intentId.isIn(dependencies),
          ))
        .get();
    if (found.length != dependencies.length) {
      throw const IntentRefusal(IntentRefusalReason.unknownDependency);
    }
  }

  /// All intents of [partition] in sequence order, opened through the sealer.
  Future<IntentSnapshot> load(IntentPartition partition) async {
    final rows = await (_db.select(_table)
          ..where((t) => _inPartition(t, partition))
          ..orderBy([(t) => OrderingTerm.asc(t.sequence)]))
        .get();
    final intents = <OperationIntent>[];
    final locked = <LockedIntent>[];
    for (final row in rows) {
      final opened = await openIntentRow(row, partition, _sealer);
      if (opened is OperationIntent) {
        intents.add(opened);
      } else if (opened is LockedIntent) {
        locked.add(opened);
      }
    }
    return IntentSnapshot(intents, locked);
  }

  /// Current states of [intentIds] inside [partition] only.
  Future<Map<String, IntentState>> states(
    IntentPartition partition,
    Iterable<String> intentIds,
  ) async {
    final ids = intentIds.toList();
    if (ids.isEmpty) return const {};
    final rows = await (_db.select(_table)
          ..where((t) => _inPartition(t, partition) & t.intentId.isIn(ids)))
        .get();
    return {
      for (final row in rows) row.intentId: IntentState.fromName(row.state),
    };
  }

  /// Attention list for the conflict/repair UI (FR-020, FR-024): typed state,
  /// codes and conflict ids only. Payloads stay sealed.
  Stream<List<OfflineIntent>> watchAttention(IntentPartition partition) {
    final names = [
      for (final state in IntentState.values)
        if (state.needsAttention || state == IntentState.indeterminate)
          state.name,
    ];
    return (_db.select(_table)
          ..where((t) => _inPartition(t, partition) & t.state.isIn(names))
          ..orderBy([(t) => OrderingTerm.asc(t.sequence)]))
        .watch();
  }

  /// Exposed for the row tests: the operation an id resolves to.
  static IntentOperationId? operationOf(OfflineIntent row) =>
      IntentOperationId.fromWireId(row.operationId);
}
