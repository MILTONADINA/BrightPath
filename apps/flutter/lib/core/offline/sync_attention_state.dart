import '../api/error_envelope_contract.dart';
import 'sync_queue.dart';
import 'sync_retry_policy.dart';

/// Feature 25 (FR-006, US-25.2): every unresolved intent that an error stopped
/// is shown in "Needs attention" with its preserved work and one safe, typed
/// next action. This is a read model over the durable queue: it never deletes
/// or mutates an operation, and nothing here reports a limit as success.
enum AttentionNextAction {
  retryNow,
  reviewConflict,
  signInAgain,
  retryLater,
  waitForReconciliation,
  updateApp,
  contactSupport,
}

enum AttentionReason {
  conflict,
  authentication,
  timeout,
  retryBudgetExhausted,
  indeterminate,
  unsupportedVersion,
  other,
}

class SyncAttentionItem {
  const SyncAttentionItem({
    required this.operationId,
    required this.table,
    required this.reason,
    required this.nextAction,
    required this.preservedWork,
    required this.savedOnServer,
  });

  final String operationId;
  final String table;
  final AttentionReason reason;
  final AttentionNextAction nextAction;

  /// The work exactly as entered; shown on the card, never discarded here.
  final Map<String, dynamic> preservedWork;

  /// Always false: queued work is labelled "not yet saved on the server".
  final bool savedOnServer;
}

/// Durable lastError markers written by the queue transitions.
const String attentionMarkerAuth = 'authentication required';
const String attentionMarkerIndeterminate = 'error:indeterminate';
const String attentionMarkerUnsupportedVersion = 'error:update_app';

AttentionReason _reasonFor(SyncOperation op, {required int maxRetries}) {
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

/// True when [op] needs the user: anything not plainly pending or committed,
/// or a pending op that an error already touched.
bool needsAttention(SyncOperation op) {
  if (op.status == SyncStatus.committed) return false;
  if (op.status == SyncStatus.syncing) return false;
  if (op.status == SyncStatus.pending) return op.lastError != null;
  return true;
}

SyncAttentionItem attentionItemFor(
  SyncOperation op, {
  required int maxRetries,
}) {
  final reason = _reasonFor(op, maxRetries: maxRetries);
  return SyncAttentionItem(
    operationId: op.id,
    table: op.table,
    reason: reason,
    nextAction: nextActionFor(reason),
    preservedWork: Map<String, dynamic>.unmodifiable(op.data),
    savedOnServer: false,
  );
}

/// The "Needs attention" list, oldest first. Pure: the queue is untouched.
List<SyncAttentionItem> attentionList(
  Iterable<SyncOperation> operations, {
  required int maxRetries,
}) {
  final items = operations.where(needsAttention).toList()
    ..sort((a, b) => a.timestamp.compareTo(b.timestamp));
  return [for (final op in items) attentionItemFor(op, maxRetries: maxRetries)];
}

/// Gateway/unavailable statuses come from an intermediary, so the API was not
/// really reached (Feature 25 FR-005); any other 4xx/5xx is an origin answer.
bool _isOriginFailureStatus(int? status) =>
    status != null &&
    status >= 400 &&
    status != 502 &&
    status != 503 &&
    status != 504;

/// Feature 25 FR-005/FR-007: every other answer is a typed outcome. Nothing
/// here deletes the intent or persists the raw error text.
Future<bool> handleTypedSyncOutcome(
  SyncQueueManager queue,
  SyncOperation op,
  ErrorOutcome outcome,
) async {
  switch (outcome.kind) {
    case ErrorOutcomeKind.nonJson:
    case ErrorOutcomeKind.oversized:
      // Proxy HTML / captive portal: the API was not really reached. A bodyless
      // origin answer (e.g. a plain 403 or 500) did reach it and is a real
      // failure that consumes the retry budget (F-007); the intent is kept
      // and surfaces as attention when exhausted, never deleted.
      if (_isOriginFailureStatus(outcome.status)) {
        await queue.markFailed(op.id, outcome.safeSummary);
        return false;
      }
      final observedAt = DateTime.now();
      await queue.deferConnectivity(
        op.id,
        observedAt
            .add(SyncRetryPolicy.connectivityBackoff)
            .millisecondsSinceEpoch,
        observedAt.millisecondsSinceEpoch,
        'offline: ${outcome.safeSummary}',
      );
      return true;
    default:
      break;
  }
  if (outcome.transition == ClientTransition.updateApp) {
    await queue.touchAttempt(op.id, attentionMarkerUnsupportedVersion);
    return true;
  }
  if (outcome.transition == ClientTransition.accessRemoved ||
      outcome.transition == ClientTransition.notAvailableForSchool ||
      outcome.transition == ClientTransition.providerWaitAndCheckStatus) {
    await queue.touchAttempt(op.id, outcome.safeSummary);
    return true;
  }
  await queue.markFailed(op.id, outcome.safeSummary);
  return false;
}
