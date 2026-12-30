import 'intent_catalogue.dart';
import 'intent_record.dart';
import 'intent_retry_policy.dart';
import 'intent_store.dart' show LockedIntent, intentRetryExhaustedCode;

/// Backend batch ceiling (`SyncOperationBatchDto` maxItems).
const intentBatchLimit = 100;

/// A future deadline further out than any schedule step plus this slack can
/// only come from a wall clock that was later corrected backwards.
const _implausibleDeadlineMs = 2 * 60 * 60 * 1000;

final class IntentDispatchPlan {
  /// Intents to send now, in partition sequence order.
  final List<OperationIntent> send;

  /// Dispatchable intents that can never proceed automatically because a
  /// dependency ended in an attention state. They are kept, not discarded.
  final List<OperationIntent> blockedByDependency;

  const IntentDispatchPlan(this.send, this.blockedByDependency);
}

/// Dependency and per-record order (FR-011).
///
/// - An intent is sent only after every dependency is COMMITTED or placed
///   earlier in the same batch (the server applies batch items in order and
///   answers PENDING for a dependency it has not committed).
/// - At most one uncommitted intent per record is in flight; a later edit of
///   the same record waits for the earlier one to commit, so a conflict on the
///   earlier edit is never overtaken by a later one.
/// - Backoff, an exhausted budget and a non-admitted operation hold an intent
///   and everything after it on the same record.
/// - A [locked] intent holds every later intent of its record until it is
///   committed: it cannot be sent, so nothing may overtake it.
IntentDispatchPlan planIntentDispatch(
  List<OperationIntent> intents, {
  required int now,
  required bool Function(IntentOperationId operation) admitted,
  int limit = intentBatchLimit,
  List<LockedIntent> locked = const [],
}) {
  final ordered = [...intents]
    ..sort((a, b) => a.sequence.compareTo(b.sequence));
  final stateById = {for (final i in ordered) i.intentId: i.state};
  final selected = <String>{};
  final busyRecords = <String>{};
  final send = <OperationIntent>[];
  final blocked = <OperationIntent>[];
  // The first unsettled locked sequence of each record.
  final lockedAt = <String, int>{};
  for (final held in locked) {
    if (held.state == IntentState.committed) continue;
    final record = _recordKey(held.operationId, held.recordId);
    final first = lockedAt[record];
    if (first == null || held.sequence < first) {
      lockedAt[record] = held.sequence;
    }
  }

  for (final intent in ordered) {
    if (intent.state == IntentState.committed) continue;
    final record = _recordKey(intent.operation.wireId, intent.recordId);
    final held = lockedAt[record];
    if (held != null && held < intent.sequence) continue;
    if (!intent.state.dispatchable || busyRecords.contains(record)) {
      busyRecords.add(record);
      continue;
    }
    if (!_due(intent, now) || !admitted(intent.operation)) {
      busyRecords.add(record);
      continue;
    }
    var ready = true;
    var failed = false;
    for (final dependency in intent.dependencies) {
      final state = stateById[dependency];
      if (state == IntentState.committed || selected.contains(dependency)) {
        continue;
      }
      ready = false;
      if (state == null || state.needsAttention) failed = true;
    }
    busyRecords.add(record);
    if (failed) {
      blocked.add(intent);
      continue;
    }
    if (!ready || send.length >= limit) continue;
    send.add(intent);
    selected.add(intent.intentId);
  }
  return IntentDispatchPlan(send, blocked);
}

String _recordKey(String operationId, String recordId) =>
    '${operationId.split('.').first}:$recordId';

bool _due(OperationIntent intent, int now) {
  if (intent.lastCode == intentRetryExhaustedCode) return false;
  final schedule = IntentRetryPolicy.scheduleFor(intent.operation.retryClass);
  if (intent.state == IntentState.pending &&
      schedule.exhausted(intent.attempts)) {
    return false;
  }
  final notBefore = intent.notBeforeAt;
  if (notBefore == null || notBefore <= now) return true;
  return notBefore - now > _implausibleDeadlineMs;
}
