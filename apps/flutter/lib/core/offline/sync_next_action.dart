import 'sync_operation.dart';

/// Typed next action for an offline intent that needs the user's attention
/// (FR-024, BP-OFFLINE-REPAIR-001). It is derived from the intent's recorded
/// state only and never deletes or rewrites the intent.
enum SyncNextAction {
  none,
  retryWhenOnline,
  retryLater,
  signInAgain,
  reviewConflict,
  reconcileIndeterminate,
  copyThenDiscard,
}

/// Recorded by the drain for a 401 (see sync_dio_failure_helper.dart). The
/// intent stays pending with its retry budget intact.
const kAuthenticationRequiredNote = 'authentication required';

/// Measured RPO is not yet recorded (open question in the round report), so
/// this statement claims only what the architecture guarantees.
const kUnsyncedDataRpoStatement =
    'Changes that have not synced are stored only on this device. If the '
    'device is lost, or its local store is corrupted, before they sync, those '
    'changes cannot be recovered.';

SyncNextAction typedNextAction(SyncOperation op) {
  switch (op.status) {
    case SyncStatus.conflicted:
      return SyncNextAction.reviewConflict;
    case SyncStatus.indeterminate:
      return SyncNextAction.reconcileIndeterminate;
    case SyncStatus.failed:
      return SyncNextAction.copyThenDiscard;
    case SyncStatus.quarantined:
      // ADR-012 F7: never replayed automatically; only its owner can act.
      return SyncNextAction.copyThenDiscard;
    case SyncStatus.pending:
      if (op.lastError == kAuthenticationRequiredNote) {
        return SyncNextAction.signInAgain;
      }
      if (op.connectivityRetryNotBeforeAt != null) {
        return SyncNextAction.retryWhenOnline;
      }
      if (op.retryNotBeforeAt != null) return SyncNextAction.retryLater;
      return SyncNextAction.none;
    case SyncStatus.syncing:
    case SyncStatus.committed:
      return SyncNextAction.none;
  }
}
