import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../api/error_envelope_contract.dart';
import '../auth/app_secure_storage.dart';
import 'sync_attention_state.dart' show attentionMarkerIndeterminate;
import 'sync_queue.dart';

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

// ---------------------------------------------------------------------------
// Queue binding (FR-009 wiring). The replay key of a queued operation is its
// durable id (AuthInterceptor sends `Idempotency-Key: op.id`), so the intent
// id and request key of a queued intent are both `op.id` and never rotate.
// ---------------------------------------------------------------------------

/// The identity a queued operation already carries.
IntentIdentity identityForQueuedOperation(SyncOperation op) =>
    IntentIdentity(intentId: op.id, idempotencyKey: op.id);

/// Durable side record of the server-issued effect set and reconciliation id
/// for one queued intent. It holds identifiers only (no payload, token or URL)
/// and lives beside the queue in the same platform secure storage. The queued
/// payload itself is sent verbatim on replay, so identity never rides in it.
class IntentIdentityStore {
  IntentIdentityStore({FlutterSecureStorage? storage})
    : _storage = storage ?? appSecureStorage;

  /// Replaceable for tests and background isolates.
  static IntentIdentityStore instance = IntentIdentityStore();

  static const String _prefix = 'native_offline_intent_identity.';
  final FlutterSecureStorage _storage;

  Future<IntentIdentity?> read(String intentId) async {
    try {
      final raw = await _storage.read(key: '$_prefix$intentId');
      if (raw == null) return null;
      final decoded = jsonDecode(raw);
      if (decoded is! Map) return null;
      final identity = IntentIdentity.fromJson(
        Map<String, Object?>.from(decoded),
      );
      return identity.intentId == intentId ? identity : null;
    } catch (_) {
      return null; // unreadable side record: the op still carries its id
    }
  }

  /// Best effort: the durable queue hold is written first, and the intent id
  /// and request key stay derivable from the op if this write fails.
  Future<void> write(IntentIdentity identity) async {
    try {
      await _storage.write(
        key: '$_prefix${identity.intentId}',
        value: jsonEncode(identity.toJson()),
      );
    } catch (_) {}
  }

  Future<void> delete(String intentId) async {
    try {
      await _storage.delete(key: '$_prefix$intentId');
    } catch (_) {}
  }
}

/// The indeterminate-outcome branch of the replay failure handler. The op is
/// held as attention ("wait for reconciliation") with the same intent id and
/// request key; only the authenticated status read by intent may resolve it.
Future<void> holdIndeterminateForReconciliation(
  SyncQueueManager queue,
  SyncOperation op,
  ErrorOutcome outcome, {
  IntentIdentityStore? store,
}) async {
  final identities = store ?? IntentIdentityStore.instance;
  final identity =
      await identities.read(op.id) ?? identityForQueuedOperation(op);
  assertNoNewRequestKey(identity, op.id);
  final plan = retryPlanAfterLostResponse(
    identity,
    outcome,
    providerBacked: false,
  );
  assert(!plan.mintsNewRequestKey);
  await queue.markFailed(op.id, attentionMarkerIndeterminate, permanent: true);
  await identities.write(plan.identity);
}
