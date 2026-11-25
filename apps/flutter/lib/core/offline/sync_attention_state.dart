import '../api/error_envelope_contract.dart';
import 'sync_attention_reason.dart';
import 'sync_queue.dart';
import 'sync_retry_policy.dart';

export 'sync_attention_reason.dart';

/// Feature 25 (FR-006, US-25.2): every unresolved intent that an error stopped
/// is shown in "Needs attention" with its preserved work and one safe, typed
/// next action. This is a read model over the durable queue: it never deletes
/// or mutates an operation, and nothing here reports a limit as success.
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
  final reason = attentionReasonFor(op, maxRetries: maxRetries);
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
  // Access removed is its own durable hold: the school revoked this session's
  // scope, so the reason is recorded and the item is never shown as "other".
  final accessRemoved = outcome.transition == ClientTransition.accessRemoved;
  if (accessRemoved ||
      outcome.transition == ClientTransition.notAvailableForSchool ||
      outcome.transition == ClientTransition.providerWaitAndCheckStatus) {
    await queue.touchAttempt(
      op.id,
      accessRemoved ? attentionMarkerAccessConflict : outcome.safeSummary,
    );
    return true;
  }
  await queue.markFailed(op.id, outcome.safeSummary);
  return false;
}
