/// Feature 39 (FR-003, FR-009; BP-BLUEPRINT-0385/0386): replay decision for a
/// queued typed operation. Pure Dart, no I/O. The server remains the
/// authority (it revalidates at effect time); the client never replays an
/// operation whose entitlement, profile or provider gate it already knows is
/// revoked, and only the reconciliation class may resolve an initiated effect.
library;

enum OutboxState { pending, sending, conflict, indeterminate, done, locked }

class TypedOperationRecord {
  const TypedOperationRecord({
    required this.intentId,
    required this.catalogueOperationId,
    required this.idempotencyKey,
    required this.state,
    this.isReconciliation = false,
    this.effectInitiated = false,
  });

  final String intentId;
  final String catalogueOperationId;
  final String idempotencyKey;
  final OutboxState state;
  final bool isReconciliation;
  final bool effectInitiated;
}

/// The idempotency key is bound to the operation and the intent.
String boundIdempotencyKey(String catalogueOperationId, String intentId) =>
    '$catalogueOperationId:$intentId';

class ReplayFacts {
  const ReplayFacts({
    required this.entitlementValid,
    required this.profileValid,
    required this.providerGateOpen,
    required this.withinCompatibilityWindow,
  });
  final bool entitlementValid;
  final bool profileValid;
  final bool providerGateOpen;
  final bool withinCompatibilityWindow;
}

enum ReplayDecision { send, lock, reconcileOnly, skip }

/// Decide whether a queued record may be sent.
ReplayDecision decideReplay(TypedOperationRecord r, ReplayFacts f) {
  if (r.state == OutboxState.done || r.state == OutboxState.locked) {
    return ReplayDecision.skip;
  }
  if (r.idempotencyKey !=
      boundIdempotencyKey(r.catalogueOperationId, r.intentId)) {
    return ReplayDecision.lock;
  }
  if (!f.withinCompatibilityWindow) return ReplayDecision.lock;
  final revoked = !f.entitlementValid || !f.profileValid || !f.providerGateOpen;
  if (!revoked) return ReplayDecision.send;
  if (r.effectInitiated && r.isReconciliation) {
    return ReplayDecision.reconcileOnly;
  }
  return ReplayDecision.lock;
}
