import '../api/error_envelope_contract.dart';

/// Feature 25 (FR-009, US-25.4): after a lost response the same intent,
/// request key, server-issued effect set and reconciliation identity are
/// kept. A new request key is prohibited; a possibly completed effect is
/// resolved by an authenticated status read
/// (GET /sync/native-offline/intents/{intent_id}), never repeated.
class IntentIdentity {
  const IntentIdentity({
    required this.intentId,
    required this.idempotencyKey,
    this.effectIds = const [],
    this.reconciliationId,
  });

  final String intentId;
  final String idempotencyKey;
  final List<String> effectIds;
  final String? reconciliationId;

  /// Merge a server status read. Identity fields never change; only the
  /// server-issued effect set and reconciliation id may be filled in.
  IntentIdentity withServerStatus({
    required List<String> effectIds,
    required String reconciliationId,
  }) {
    if (this.reconciliationId != null &&
        this.reconciliationId != reconciliationId) {
      throw StateError('reconciliation identity changed for one intent');
    }
    return IntentIdentity(
      intentId: intentId,
      idempotencyKey: idempotencyKey,
      effectIds: List.unmodifiable({...this.effectIds, ...effectIds}),
      reconciliationId: reconciliationId,
    );
  }

  bool sameIdentityAs(IntentIdentity other) =>
      intentId == other.intentId &&
      idempotencyKey == other.idempotencyKey &&
      reconciliationId == other.reconciliationId &&
      effectIds.length == other.effectIds.length &&
      effectIds.every(other.effectIds.contains);

  Map<String, Object?> toJson() => {
    'intent_id': intentId,
    'idempotency_key': idempotencyKey,
    'effect_ids': effectIds,
    'reconciliation_id': reconciliationId,
  };

  static IntentIdentity fromJson(Map<String, Object?> json) => IntentIdentity(
    intentId: json['intent_id']! as String,
    idempotencyKey: json['idempotency_key']! as String,
    effectIds: [
      for (final id in (json['effect_ids'] as List? ?? const []))
        if (id is String) id,
    ],
    reconciliationId: json['reconciliation_id'] as String?,
  );
}

enum LostResponseRetryMode { readStatus, replaySameKey }

class LostResponseRetryPlan {
  const LostResponseRetryPlan(this.identity, this.mode);

  final IntentIdentity identity;
  final LostResponseRetryMode mode;

  /// Always false: a lost response never authorizes a fresh request key.
  bool get mintsNewRequestKey => false;

  String statusPath() => '/sync/native-offline/intents/${identity.intentId}';
}

/// The plan after [outcome] left the result unknown.
LostResponseRetryPlan retryPlanAfterLostResponse(
  IntentIdentity identity,
  ErrorOutcome outcome, {
  required bool providerBacked,
}) {
  final mustReadStatus =
      providerBacked ||
      outcome.kind == ErrorOutcomeKind.lostResponse ||
      outcome.transition == ClientTransition.checkResult ||
      outcome.transition == ClientTransition.providerWaitAndCheckStatus;
  return LostResponseRetryPlan(
    identity,
    mustReadStatus
        ? LostResponseRetryMode.readStatus
        : LostResponseRetryMode.replaySameKey,
  );
}

/// Guard used before any send: a replay of [previous] must reuse its key.
void assertNoNewRequestKey(IntentIdentity previous, String requestKey) {
  if (requestKey != previous.idempotencyKey) {
    throw StateError('a new request key is prohibited for an existing intent');
  }
}
