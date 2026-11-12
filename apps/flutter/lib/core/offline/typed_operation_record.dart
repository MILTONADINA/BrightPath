import 'package:flutter/foundation.dart';

import '../../offline/revoked_entitlement_replay.dart'
    show OutboxState, TypedOperationRecord, boundIdempotencyKey;

export '../../offline/revoked_entitlement_replay.dart'
    show OutboxState, boundIdempotencyKey;

/// Feature 39 FR-003 (BP-BLUEPRINT-0017-001): a typed offline operation
/// record — the only shape an offline mutation may take. It names one
/// allowlisted catalogue operation, never a table, and carries a stable
/// intent id, an idempotency key bound to (operation, intent), the
/// authored/base/dependency versions, the minimum validated payload, its
/// lifecycle state and the recovery action the user is offered.

/// What the pending list offers for a record that needs a person.
enum OutboxRecoveryAction { none, retry, reviewConflict, reconcile, export }

/// Recovery action implied by a state.
OutboxRecoveryAction recoveryFor(OutboxState state) => switch (state) {
  OutboxState.pending || OutboxState.sending => OutboxRecoveryAction.none,
  OutboxState.conflict => OutboxRecoveryAction.reviewConflict,
  OutboxState.indeterminate => OutboxRecoveryAction.reconcile,
  OutboxState.locked => OutboxRecoveryAction.export,
  OutboxState.done => OutboxRecoveryAction.none,
};

/// Legal lifecycle transitions. `done` is terminal; `locked` leaves only by
/// an explicit export/discard (never automatically). An indeterminate record
/// is resent only with the SAME bound key so the server reconciles it.
const Map<OutboxState, Set<OutboxState>> kOutboxTransitions = {
  OutboxState.pending: {OutboxState.sending, OutboxState.locked},
  OutboxState.sending: {
    OutboxState.done,
    OutboxState.conflict,
    OutboxState.indeterminate,
    OutboxState.pending,
    OutboxState.locked,
  },
  OutboxState.conflict: {OutboxState.pending, OutboxState.locked},
  OutboxState.indeterminate: {OutboxState.sending, OutboxState.locked},
  OutboxState.done: {},
  OutboxState.locked: {},
};

bool canTransition(OutboxState from, OutboxState to) =>
    kOutboxTransitions[from]!.contains(to);

@immutable
class OutboxOperationRecord {
  const OutboxOperationRecord({
    required this.intentId,
    required this.catalogueOperationId,
    required this.idempotencyKey,
    required this.principalId,
    required this.tenantId,
    required this.schoolId,
    required this.schemaProfileVersion,
    required this.authoredAt,
    required this.payload,
    required this.state,
    this.baseVersion,
    this.dependencyVersions = const <String, String>{},
    this.attempts = 0,
    this.lastError,
    this.isReconciliation = false,
    this.effectInitiated = false,
  });

  final String intentId;
  final String catalogueOperationId;

  /// Always `boundIdempotencyKey(catalogueOperationId, intentId)`; a record
  /// whose key does not match is locked, never sent.
  final String idempotencyKey;

  /// Partition the record was authored under (principal/tenant/school/
  /// schema-profile). It is never replayed under another partition.
  final String principalId;
  final String tenantId;
  final String schoolId;
  final String schemaProfileVersion;

  /// Device time the user authored the intent (UTC).
  final DateTime authoredAt;

  /// Server version of the target the user saw when authoring, if any.
  final String? baseVersion;

  /// Versions of other resources this intent depends on (id -> version).
  final Map<String, String> dependencyVersions;

  /// Minimum validated payload for the operation. Never credentials.
  final Map<String, Object?> payload;
  final OutboxState state;
  final int attempts;
  final String? lastError;
  final bool isReconciliation;
  final bool effectInitiated;

  bool get keyIsBound =>
      idempotencyKey == boundIdempotencyKey(catalogueOperationId, intentId);

  OutboxRecoveryAction get recovery => recoveryFor(state);

  /// Local intent is never shown as server-committed; only `done` is.
  bool get serverCommitted => state == OutboxState.done;

  /// The replay-decision view used by `decideReplay` (FR-009).
  TypedOperationRecord get replayView => TypedOperationRecord(
    intentId: intentId,
    catalogueOperationId: catalogueOperationId,
    idempotencyKey: idempotencyKey,
    state: state,
    isReconciliation: isReconciliation,
    effectInitiated: effectInitiated,
  );

  /// Moves to [next], or throws [StateError] on an illegal transition so a
  /// bug can never silently drop or resurrect a record.
  OutboxOperationRecord transition(
    OutboxState next, {
    String? error,
    bool countAttempt = false,
    bool? effectInitiated,
  }) {
    if (!canTransition(state, next)) {
      throw StateError('outbox: ${state.name} -> ${next.name} is not allowed');
    }
    return OutboxOperationRecord(
      intentId: intentId,
      catalogueOperationId: catalogueOperationId,
      idempotencyKey: idempotencyKey,
      principalId: principalId,
      tenantId: tenantId,
      schoolId: schoolId,
      schemaProfileVersion: schemaProfileVersion,
      authoredAt: authoredAt,
      payload: payload,
      state: next,
      baseVersion: baseVersion,
      dependencyVersions: dependencyVersions,
      attempts: countAttempt ? attempts + 1 : attempts,
      lastError: error ?? (next == OutboxState.done ? null : lastError),
      isReconciliation: isReconciliation,
      effectInitiated: effectInitiated ?? this.effectInitiated,
    );
  }
}
