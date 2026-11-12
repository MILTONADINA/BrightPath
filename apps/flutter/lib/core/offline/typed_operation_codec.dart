import 'dart:convert';

import 'typed_operation_record.dart';

/// Feature 39 FR-003: strict codec for [OutboxOperationRecord].
///
/// Storage rows and the `POST /sync/operations` wire body are derived from
/// the typed record only. Decoding is strict: an unknown state, a missing
/// field, a `table` key or an unbound idempotency key raises
/// [FormatException] so the caller quarantines the row (never drops it and
/// never replays it as something else).

/// Keys that would turn a typed record back into a generic table write or an
/// arbitrary HTTP replay. Their presence anywhere at the top level of a
/// stored row or payload is a hard rejection.
const Set<String> kForbiddenRecordKeys = {
  'table',
  'path',
  'url',
  'method',
  'headers',
};

/// Payload keys that would carry credentials into a queued body.
const Set<String> kForbiddenPayloadKeys = {
  'password',
  'token',
  'access_token',
  'refresh_token',
  'authorization',
  'secret',
  'otp',
};

String _req(Map<String, Object?> m, String k) {
  final v = m[k];
  if (v is String && v.trim().isNotEmpty) return v;
  throw FormatException('typed outbox: missing "$k"');
}

/// Throws when [payload] carries a forbidden key.
void assertPayloadShape(Map<String, Object?> payload) {
  for (final k in payload.keys) {
    final lower = k.toLowerCase();
    if (kForbiddenRecordKeys.contains(lower) ||
        kForbiddenPayloadKeys.contains(lower)) {
      throw FormatException('typed outbox: forbidden payload key "$k"');
    }
  }
}

/// Storage row (Drift `operation_outbox` columns, snake_case).
Map<String, Object?> encodeOutboxRow(OutboxOperationRecord r) => {
  'intent_id': r.intentId,
  'catalogue_operation_id': r.catalogueOperationId,
  'idempotency_key': r.idempotencyKey,
  'principal_id': r.principalId,
  'tenant_id': r.tenantId,
  'school_id': r.schoolId,
  'schema_profile_version': r.schemaProfileVersion,
  'authored_at': r.authoredAt.toUtc().millisecondsSinceEpoch,
  'base_version': r.baseVersion,
  'dependency_versions': jsonEncode(r.dependencyVersions),
  'payload': jsonEncode(r.payload),
  'state': r.state.name,
  'attempts': r.attempts,
  'last_error': r.lastError,
  'is_reconciliation': r.isReconciliation ? 1 : 0,
  'effect_initiated': r.effectInitiated ? 1 : 0,
};

/// Strict inverse of [encodeOutboxRow].
OutboxOperationRecord decodeOutboxRow(Map<String, Object?> row) {
  for (final k in row.keys) {
    if (kForbiddenRecordKeys.contains(k)) {
      throw FormatException('typed outbox: forbidden row key "$k"');
    }
  }
  final stateName = _req(row, 'state');
  final state = OutboxState.values.where((s) => s.name == stateName);
  if (state.isEmpty) throw FormatException('typed outbox: state $stateName');
  final payload = Map<String, Object?>.from(
    jsonDecode(_req(row, 'payload')) as Map,
  );
  assertPayloadShape(payload);
  final deps = (jsonDecode(
    (row['dependency_versions'] as String?) ?? '{}',
  ) as Map).map((k, v) => MapEntry(k as String, v as String));
  final authored = row['authored_at'];
  if (authored is! int) throw const FormatException('typed outbox: authored');
  final record = OutboxOperationRecord(
    intentId: _req(row, 'intent_id'),
    catalogueOperationId: _req(row, 'catalogue_operation_id'),
    idempotencyKey: _req(row, 'idempotency_key'),
    principalId: _req(row, 'principal_id'),
    tenantId: _req(row, 'tenant_id'),
    schoolId: _req(row, 'school_id'),
    schemaProfileVersion: _req(row, 'schema_profile_version'),
    authoredAt: DateTime.fromMillisecondsSinceEpoch(authored, isUtc: true),
    baseVersion: row['base_version'] as String?,
    dependencyVersions: deps,
    payload: payload,
    state: state.single,
    attempts: (row['attempts'] as int?) ?? 0,
    lastError: row['last_error'] as String?,
    isReconciliation: row['is_reconciliation'] == 1,
    effectInitiated: row['effect_initiated'] == 1,
  );
  if (!record.keyIsBound) {
    throw const FormatException('typed outbox: idempotency key not bound');
  }
  return record;
}

/// Body for `POST /sync/operations`; field names match the backend
/// `TypedOfflineOperationIntakeDto` exactly (forbidNonWhitelisted refuses any
/// other field). The bound key is sent both in the `Idempotency-Key` header
/// and as `idempotency_key`; the server checks they are equal. `school_id` is
/// a claim the server checks against the session scope and tenant, never
/// authority; the tenant is never sent.
Map<String, Object?> encodeWireBody(OutboxOperationRecord r) => {
  'intent_id': r.intentId,
  'catalogue_operation_id': r.catalogueOperationId,
  'idempotency_key': r.idempotencyKey,
  'school_id': r.schoolId,
  'authored_version': r.schemaProfileVersion,
  'base_version': r.baseVersion,
  'dependency_versions': r.dependencyVersions,
  'payload': r.payload,
  'state': r.state.name,
  'recovery': wireRecovery(r.recovery),
};

/// Backend recovery modes (`TYPED_OFFLINE_RECOVERY_MODES`).
String wireRecovery(OutboxRecoveryAction a) => switch (a) {
  OutboxRecoveryAction.none || OutboxRecoveryAction.retry => 'RETRY_SAME_INTENT',
  OutboxRecoveryAction.reviewConflict ||
  OutboxRecoveryAction.reconcile => 'RECONCILE',
  OutboxRecoveryAction.export => 'EXPORT_OR_PURGE',
};
