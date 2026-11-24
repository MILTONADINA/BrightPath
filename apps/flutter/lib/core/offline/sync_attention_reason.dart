import 'sync_operation.dart';

/// Feature 25 (FR-006, US-25.2): the closed vocabulary of "Needs attention"
/// states and their one safe next action, plus the durable `lastError`
/// markers the queue transitions write so a reason survives the drain.
enum AttentionNextAction {
  retryNow,
  reviewConflict,
  signInAgain,
  retryLater,
  waitForReconciliation,
  updateApp,
  contactSupport,

  /// The school removed access: only an administrator can restore it.
  contactAdministrator,
}

enum AttentionReason {
  conflict,
  authentication,

  /// The school removed this session's scope, so the replay was refused.
  accessConflict,
  timeout,
  retryBudgetExhausted,
  indeterminate,
  unsupportedVersion,
  other,
}

/// Durable lastError markers written by the queue transitions.
const String attentionMarkerAuth = 'authentication required';
const String attentionMarkerIndeterminate = 'error:indeterminate';
const String attentionMarkerUnsupportedVersion = 'error:update_app';

/// Written when a replay is refused because the session lost its school
/// (`access_removed` envelope): held until an administrator restores access.
const String attentionMarkerAccessConflict = 'error:access_removed';

AttentionReason attentionReasonFor(
  SyncOperation op, {
  required int maxRetries,
}) {
  final note = (op.lastError ?? '').toLowerCase();
  if (op.status == SyncStatus.conflicted) return AttentionReason.conflict;
  if (op.status == SyncStatus.indeterminate ||
      note.startsWith(attentionMarkerIndeterminate) ||
      note.contains('indeterminate')) {
    return AttentionReason.indeterminate;
  }
  if (note.startsWith(attentionMarkerAuth)) {
    return AttentionReason.authentication;
  }
  if (note.startsWith(attentionMarkerAccessConflict)) {
    return AttentionReason.accessConflict;
  }
  if (note.startsWith(attentionMarkerUnsupportedVersion)) {
    return AttentionReason.unsupportedVersion;
  }
  if (op.status == SyncStatus.failed || op.retries >= maxRetries) {
    return AttentionReason.retryBudgetExhausted;
  }
  if (note.startsWith('offline') || note.contains('timeout')) {
    return AttentionReason.timeout;
  }
  return AttentionReason.other;
}

AttentionNextAction nextActionFor(AttentionReason reason) {
  switch (reason) {
    case AttentionReason.conflict:
      return AttentionNextAction.reviewConflict;
    case AttentionReason.authentication:
      return AttentionNextAction.signInAgain;
    case AttentionReason.accessConflict:
      return AttentionNextAction.contactAdministrator;
    case AttentionReason.timeout:
      return AttentionNextAction.retryLater;
    case AttentionReason.retryBudgetExhausted:
      return AttentionNextAction.retryNow;
    case AttentionReason.indeterminate:
      // Never "try again": the effect may already exist.
      return AttentionNextAction.waitForReconciliation;
    case AttentionReason.unsupportedVersion:
      return AttentionNextAction.updateApp;
    case AttentionReason.other:
      return AttentionNextAction.contactSupport;
  }
}
