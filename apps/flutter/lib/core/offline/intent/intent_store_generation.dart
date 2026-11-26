part of 'intent_store.dart';

/// `lastCode` of an intent fenced because its capture generation is no
/// longer the session's (ADR-012 section 6, F7). It is retained under its
/// owner, never sent, and counts in the profile RPO until re-bound (O10).
const intentStaleGenerationCode = 'SESSION.GENERATION.STALE';

/// Generation custody of typed intents. Like every transition these are
/// partition-predicated UPDATEs; none deletes a row or changes identity.
extension IntentStoreGeneration on IntentStore {
  /// O10 re-bind: stamps [generation] on a never-sent intent of [partition]
  /// that is still in [from], and returns it to QUEUED. The partition
  /// predicate is the same-principal-and-scope bound; nothing crosses it.
  Future<bool> rebindGeneration(
    IntentPartition partition,
    String intentId, {
    required IntentState from,
    required String generation,
  }) async {
    Expression<bool> match($OfflineIntentsTable t) =>
        _inPartition(t, partition) &
        t.intentId.equals(intentId) &
        t.state.equals(from.name) &
        t.attempts.equals(0);
    return _db.transaction(() async {
      final row = await (_db.select(_table)..where(match)).getSingleOrNull();
      if (row == null) return false;
      final column = encodeCaptureColumn(
        captureColumnAuthority(row.capturedAuthority),
        generation,
      );
      final updated = await (_db.update(_table)..where(match)).write(
        OfflineIntentsCompanion(
          capturedAuthority: Value(column),
          state: Value(IntentState.queued.name),
          lastCode: const Value(null),
          notBeforeAt: const Value(null),
          updatedAt: Value(_now()),
        ),
      );
      return updated == 1;
    });
  }

  /// Intents of [partition] fenced for a stale generation: captured work the
  /// user has not had delivered. The profile RPO counts this number.
  Future<int> staleGenerationCount(IntentPartition partition) async {
    final count = _table.intentId.count();
    final result = await (_db.selectOnly(_table)
          ..addColumns([count])
          ..where(
            _inPartition(_table, partition) &
                _table.state.equals(IntentState.changedAuthority.name) &
                _table.lastCode.equals(intentStaleGenerationCode),
          ))
        .getSingle();
    return result.read(count) ?? 0;
  }
}
