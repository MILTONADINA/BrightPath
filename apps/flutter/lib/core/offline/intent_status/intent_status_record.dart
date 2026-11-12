/// Durable intent status (feature 41 FR-007, BP-UX-STATUS-CORRECTION-001).
///
/// Native mirror of `backend/src/common/ux-journeys/status-correction.policy.ts`
/// (StatusRecord / RestoredStatus). A record is a derived, display-only view of
/// one allowlisted typed sync-queue operation. It deliberately carries no
/// credential, no PII, no entity id, no error text and no HTTP body: only the
/// intent identity, the operation-inventory id, a status key, the device time
/// the intent was first queued and a recovery action key.
library;

/// Semantic status (programmatic state for assistive technology). Mirrors the
/// policy `IntentStatus` union exactly.
enum IntentStatusKey {
  pending,
  syncing,
  failed,
  conflicted,
  indeterminate,
  committed,
  quarantined,
}

/// Recovery action key. Mirrors the policy `RecoveryAction` union exactly.
enum IntentRecoveryActionKey {
  waitForSync,
  retrySameIntent,
  resolveConflict,
  reconcileOutcome,
  none,
  contactSchoolQuarantined,
}

/// Policy `STATUS_RECOVERY`, as an exhaustive switch (no default branch, so a
/// new status cannot silently inherit a recovery action).
IntentRecoveryActionKey recoveryActionFor(IntentStatusKey status) {
  switch (status) {
    case IntentStatusKey.pending:
      return IntentRecoveryActionKey.waitForSync;
    case IntentStatusKey.syncing:
      return IntentRecoveryActionKey.waitForSync;
    case IntentStatusKey.failed:
      return IntentRecoveryActionKey.retrySameIntent;
    case IntentStatusKey.conflicted:
      return IntentRecoveryActionKey.resolveConflict;
    case IntentStatusKey.indeterminate:
      return IntentRecoveryActionKey.reconcileOutcome;
    case IntentStatusKey.committed:
      return IntentRecoveryActionKey.none;
    case IntentStatusKey.quarantined:
      return IntentRecoveryActionKey.contactSchoolQuarantined;
  }
}

/// One restored durable intent status.
class IntentStatusRecord {
  /// The durable operation id. It is the `Idempotency-Key` the replay sends
  /// (see `auth_interceptor.dart`), so it is the intent identity.
  final String intentId;

  /// Committed operation-inventory id from `backend/operation-catalogue.json`,
  /// or null when the queued operation maps to no inventory entry. A null id
  /// never hides the record: hidden pending state is never silent.
  final String? catalogueOperationId;

  final IntentStatusKey statusKey;

  /// Device epoch ms when the intent was first queued (the operation's
  /// creation timestamp, never the last attempt).
  final int firstSeenAtMs;

  final IntentRecoveryActionKey recoveryActionKey;

  const IntentStatusRecord({
    required this.intentId,
    required this.catalogueOperationId,
    required this.statusKey,
    required this.firstSeenAtMs,
    required this.recoveryActionKey,
  });

  /// Only a server-committed intent is ever presented as "Saved".
  bool get presentsAsSaved => statusKey == IntentStatusKey.committed;

  /// Whole seconds since first seen, clamped at zero when the device clock
  /// moved backwards.
  int ageSeconds(int nowMs) {
    final seconds = (nowMs - firstSeenAtMs) ~/ 1000;
    return seconds < 0 ? 0 : seconds;
  }

  @override
  bool operator ==(Object other) =>
      other is IntentStatusRecord &&
      other.intentId == intentId &&
      other.catalogueOperationId == catalogueOperationId &&
      other.statusKey == statusKey &&
      other.firstSeenAtMs == firstSeenAtMs &&
      other.recoveryActionKey == recoveryActionKey;

  @override
  int get hashCode => Object.hash(
    intentId,
    catalogueOperationId,
    statusKey,
    firstSeenAtMs,
    recoveryActionKey,
  );
}

/// Where a piece of work stands for the purpose of a timed undo.
enum IntentUndoState { localDraft, pendingIntent, committed }

/// Policy `undoAllowed`: a timed undo applies only before commit. A committed
/// record is corrected with a reasoned, versioned correction owned by its
/// domain feature; it is never rewritten and has no expiring undo.
bool undoAllowed(IntentUndoState state) => state != IntentUndoState.committed;
