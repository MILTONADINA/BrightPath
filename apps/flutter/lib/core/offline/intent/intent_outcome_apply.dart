import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_retry_policy.dart';
import 'intent_store.dart';
import 'intent_transport.dart';
import 'intent_wire_results.dart';

/// Applies a batch reply to intents claimed as `sending` (FR-011, FR-012).
/// Every claimed intent receives exactly one durable transition; none is
/// deleted, and none is re-authored.
Future<Map<IntentState, int>> applyIntentBatchReply({
  required IntentStore store,
  required IntentPartition partition,
  required List<OperationIntent> claimed,
  required IntentBatchReply reply,
  required int now,
}) async {
  final counts = <IntentState, int>{};
  if (reply is IntentBatchNotDelivered) {
    // Provably no effect: return each intent to the state it was claimed
    // from, without consuming its retry budget.
    for (final intent in claimed) {
      await store.transition(
        partition,
        intent.intentId,
        from: IntentState.sending,
        to: intent.state,
        notBeforeAt: reply.retryNotBeforeAt ??
            now + IntentRetryPolicy.connectivityDelayMs,
        code: intent.lastCode,
      );
      counts.update(intent.state, (n) => n + 1, ifAbsent: () => 1);
    }
    return counts;
  }
  final outcomes = {
    for (final outcome in (reply as IntentBatchDelivered).outcomes)
      outcome.intentId: outcome,
  };
  for (final intent in claimed) {
    final outcome = outcomes[intent.intentId] ??
        IntentItemOutcome(
          intent.intentId,
          IntentState.indeterminate,
          intentResultMissingCode,
        );
    final state = _settled(outcome.state);
    final attempts = intent.attempts + 1;
    final schedule = IntentRetryPolicy.scheduleFor(intent.operation.retryClass);
    final exhausted =
        state == IntentState.pending && schedule.exhausted(attempts);
    await store.transition(
      partition,
      intent.intentId,
      from: IntentState.sending,
      to: state,
      countAttempt: true,
      notBeforeAt: state == IntentState.pending
          ? now + schedule.delayAfter(attempts)
          : null,
      code: exhausted ? intentRetryExhaustedCode : outcome.code,
    );
    counts.update(state, (n) => n + 1, ifAbsent: () => 1);
  }
  return counts;
}

/// A reply can only settle into an outcome state; anything else (a stale or
/// impossible value) is treated as a possible effect.
IntentState _settled(IntentState state) => switch (state) {
      IntentState.queued || IntentState.sending => IntentState.indeterminate,
      _ => state,
    };

/// Resolves INDETERMINATE intents through the authenticated status endpoint
/// only (FR-012). Bounded per drain so a long outage cannot fan out.
Future<int> reconcileIndeterminateIntents({
  required IntentStore store,
  required IntentTransport transport,
  required IntentPartition partition,
  required List<OperationIntent> intents,
  required int now,
  int limit = 20,
}) async {
  var resolved = 0;
  var asked = 0;
  for (final intent in intents) {
    if (intent.state != IntentState.indeterminate) continue;
    if ((intent.notBeforeAt ?? 0) > now) continue;
    if (asked++ >= limit) break;
    final answer = await transport.status(partition, intent.intentId);
    switch (answer) {
      case IntentStatusResolved(:final state, :final conflictId):
        await store.transition(
          partition,
          intent.intentId,
          from: IntentState.indeterminate,
          to: state,
          conflictId: conflictId,
          code: state == IntentState.conflicted ? intent.lastCode : null,
        );
        resolved++;
      case IntentStatusNotFound():
        // No effect recorded for this principal/tenant/school: the SAME
        // intent is resent later under its bound idempotency key.
        await store.transition(
          partition,
          intent.intentId,
          from: IntentState.indeterminate,
          to: IntentState.pending,
        );
        resolved++;
      case IntentStatusUnreadable():
        await store.transition(
          partition,
          intent.intentId,
          from: IntentState.indeterminate,
          to: IntentState.indeterminate,
          notBeforeAt: now + IntentRetryPolicy.statusRecheckDelayMs,
          code: intent.lastCode,
        );
    }
  }
  return resolved;
}
