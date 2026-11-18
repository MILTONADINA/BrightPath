part of 'intent_store.dart';

/// State transitions. Each is a single partition-predicated UPDATE; none
/// deletes a row, and none changes identity, digest, key, sequence or
/// dependencies (FR-008, FR-011).
extension IntentStoreTransitions on IntentStore {
  /// Atomically claims dispatchable intents for one send. Only rows still in
  /// a dispatchable state are claimed, so a concurrent drain cannot send the
  /// same intent twice from this device.
  Future<Set<String>> claimForSend(
    IntentPartition partition,
    Iterable<String> intentIds,
  ) {
    final ids = intentIds.toList();
    if (ids.isEmpty) return Future.value(const {});
    final dispatchable = [
      for (final state in IntentState.values)
        if (state.dispatchable) state.name,
    ];
    return _db.transaction(() async {
      final eligible = await (_db.select(_table)
            ..where(
              (t) =>
                  _inPartition(t, partition) &
                  t.intentId.isIn(ids) &
                  t.state.isIn(dispatchable),
            ))
          .get();
      final claimed = {for (final row in eligible) row.intentId};
      if (claimed.isEmpty) return claimed;
      await (_db.update(_table)
            ..where(
              (t) => _inPartition(t, partition) & t.intentId.isIn(claimed),
            ))
          .write(
        OfflineIntentsCompanion(
          state: Value(IntentState.sending.name),
          updatedAt: Value(_now()),
        ),
      );
      return claimed;
    });
  }

  /// Records a typed outcome. [from] fences the write to the state the
  /// caller observed so a stale writer cannot overwrite a newer outcome.
  Future<bool> transition(
    IntentPartition partition,
    String intentId, {
    required IntentState from,
    required IntentState to,
    bool countAttempt = false,
    int? notBeforeAt,
    String? code,
    String? conflictId,
    bool resetAttempts = false,
  }) async {
    final current = await (_db.select(_table)
          ..where(
            (t) =>
                _inPartition(t, partition) &
                t.intentId.equals(intentId) &
                t.state.equals(from.name),
          ))
        .getSingleOrNull();
    if (current == null) return false;
    final attempts =
        resetAttempts ? 0 : current.attempts + (countAttempt ? 1 : 0);
    final updated = await (_db.update(_table)
          ..where(
            (t) =>
                _inPartition(t, partition) &
                t.intentId.equals(intentId) &
                t.state.equals(from.name),
          ))
        .write(
      OfflineIntentsCompanion(
        state: Value(to.name),
        attempts: Value(attempts),
        notBeforeAt: Value(notBeforeAt),
        lastCode: Value(code),
        conflictId: Value(conflictId ?? current.conflictId),
        updatedAt: Value(_now()),
      ),
    );
    return updated == 1;
  }

  /// Startup/drain recovery (FR-012): a row still `sending` was interrupted
  /// by process death after a possible effect. It becomes INDETERMINATE and
  /// is resolved only through the authenticated status endpoint.
  Future<int> recoverInterruptedSends(IntentPartition partition) =>
      (_db.update(_table)
            ..where(
              (t) =>
                  _inPartition(t, partition) &
                  t.state.equals(IntentState.sending.name),
            ))
          .write(
        OfflineIntentsCompanion(
          state: Value(IntentState.indeterminate.name),
          lastCode: const Value(intentInterruptedCode),
          notBeforeAt: const Value(null),
          updatedAt: Value(_now()),
        ),
      );

  /// The user's explicit "try again" on an exhausted pending intent: the
  /// same intent, key and digest are resent; nothing new is authored.
  Future<bool> retryExhausted(IntentPartition partition, String intentId) =>
      transition(
        partition,
        intentId,
        from: IntentState.pending,
        to: IntentState.pending,
        resetAttempts: true,
      );
}

/// Client-side codes recorded in `lastCode` (never shown raw to users).
const intentInterruptedCode = 'SYNC.SEND.INTERRUPTED';
const intentRetryExhaustedCode = 'SYNC.RETRY.EXHAUSTED';
const intentBatchRefusedCode = 'SYNC.BATCH.REFUSED';
const intentNotAdmittedCode = 'SYNC.OPERATION.NOT_ADMITTED';
const intentDependencyBlockedCode = 'SYNC.DEPENDENCY.BLOCKED';
