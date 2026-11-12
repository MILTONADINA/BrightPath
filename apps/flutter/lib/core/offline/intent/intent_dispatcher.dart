import 'intent_dispatch_order.dart';
import 'intent_outcome_apply.dart';
import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_release_gate.dart';
import 'intent_store.dart';
import 'intent_transport.dart';

final class IntentDrainReport {
  /// False when the release gate admits nothing or no session is known.
  final bool ran;
  final int sent;
  final int resolvedByStatus;
  final int locked;
  final Map<IntentState, int> outcomes;

  const IntentDrainReport({
    required this.ran,
    this.sent = 0,
    this.resolvedByStatus = 0,
    this.locked = 0,
    this.outcomes = const {},
  });

  static const idle = IntentDrainReport(ran: false);
}

/// Sends typed intents by `intent_id` under their bound idempotency keys
/// (FR-011, FR-012, US-57.3), behind the native release-profile gate.
///
/// One drain: recover interrupted sends as INDETERMINATE, resolve due
/// INDETERMINATE intents by authenticated status, plan dependency/record
/// order, atomically claim, send one batch, and apply one typed transition
/// per item. A crash at any point leaves each intent in a state from which
/// the next drain continues with the same identity; nothing is re-authored
/// and nothing is discarded as success. Conflicts become CONFLICTED intents
/// for the conflict UI; no timestamp, server-wins or client-wins rule
/// resolves them (FR-020).
class IntentDispatcher {
  final IntentStore _store;
  final IntentTransport _transport;
  final IntentReleaseGate _gate;
  final IntentPartitionResolver _partition;
  final IntentClock _now;
  bool _running = false;

  IntentDispatcher({
    required IntentStore store,
    required IntentTransport transport,
    required IntentReleaseGate gate,
    required IntentPartitionResolver partition,
    IntentClock? clock,
  })  : _store = store,
        _transport = transport,
        _gate = gate,
        _partition = partition,
        _now = clock ?? (() => DateTime.now().millisecondsSinceEpoch);

  Future<IntentDrainReport> drain() async {
    // Deny by default: a disabled profile never touches the network.
    if (!_gate.anyAdmitted || _running) return IntentDrainReport.idle;
    final partition = _partition();
    if (partition == null) return IntentDrainReport.idle;
    _running = true;
    try {
      return await _drain(partition);
    } finally {
      _running = false;
    }
  }

  Future<IntentDrainReport> _drain(IntentPartition partition) async {
    await _store.recoverInterruptedSends(partition);
    var snapshot = await _store.load(partition);
    final resolved = await reconcileIndeterminateIntents(
      store: _store,
      transport: _transport,
      partition: partition,
      intents: snapshot.intents,
      now: _now(),
    );
    if (resolved > 0) snapshot = await _store.load(partition);
    final plan = planIntentDispatch(
      snapshot.intents,
      now: _now(),
      admitted: _gate.admits,
    );
    for (final intent in plan.blockedByDependency) {
      if (intent.lastCode == intentDependencyBlockedCode) continue;
      await _store.transition(
        partition,
        intent.intentId,
        from: intent.state,
        to: intent.state,
        notBeforeAt: intent.notBeforeAt,
        code: intentDependencyBlockedCode,
      );
    }
    if (plan.send.isEmpty) {
      return IntentDrainReport(
        ran: true,
        resolvedByStatus: resolved,
        locked: snapshot.locked.length,
      );
    }
    final claimedIds = await _store.claimForSend(
      partition,
      plan.send.map((intent) => intent.intentId),
    );
    final claimed = [
      for (final intent in plan.send)
        if (claimedIds.contains(intent.intentId)) intent,
    ];
    if (claimed.isEmpty) {
      return IntentDrainReport(ran: true, resolvedByStatus: resolved);
    }
    // A session switch between planning and sending must not send one
    // principal's work under another's credentials.
    final reply = _partition() == partition
        ? await _transport.submitBatch(partition, claimed)
        : const IntentBatchNotDelivered();
    final outcomes = await applyIntentBatchReply(
      store: _store,
      partition: partition,
      claimed: claimed,
      reply: reply,
      now: _now(),
    );
    return IntentDrainReport(
      ran: true,
      sent: reply is IntentBatchDelivered ? claimed.length : 0,
      resolvedByStatus: resolved,
      locked: snapshot.locked.length,
      outcomes: outcomes,
    );
  }

  /// Foreground "save now": one drain, then the current states of
  /// [intentIds]. Intents that were not sent keep their retained state.
  Future<Map<String, IntentState>> sendNow(Iterable<String> intentIds) async {
    final ids = intentIds.toList();
    await drain();
    final partition = _partition();
    if (partition == null) return const {};
    return _store.states(partition, ids);
  }
}
