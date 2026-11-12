import 'dart:convert';

import '../core/offline/native_offline_boundary.dart';
import '../core/offline/typed_operation_codec.dart';
import '../core/offline/typed_operation_record.dart';
import 'offline_envelope_contract.dart';

/// Feature 39 FR-003: the only way to author an offline mutation. The
/// operation must be inside an admitted envelope, the partition must equal
/// the envelope's, a generated payload validator for the operation must
/// exist (none = refused, deny by default), and the envelope's item and byte
/// limits must hold. The record starts `pending` with its key bound.

/// Generated per-operation validator: null when valid, else the reason.
typedef TypedPayloadValidator = String? Function(Map<String, Object?> payload);

class TypedEnqueueRefused implements Exception {
  const TypedEnqueueRefused(this.reason);
  final String reason;
  /// The reason is user-facing (save services show it as the error text).
  @override
  String toString() => reason;
}

final RegExp _uuid = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
);

bool _samePartition(OfflinePartition a, OfflinePartition b) =>
    a.principalId == b.principalId &&
    a.tenantId == b.tenantId &&
    a.schoolId == b.schoolId &&
    a.schemaProfileVersion == b.schemaProfileVersion;

OutboxOperationRecord authorTypedRecord({
  required NativeOfflineBoundary boundary,
  required Map<String, TypedPayloadValidator> validators,
  required String intentId,
  required String catalogueOperationId,
  required OfflinePartition partition,
  required Map<String, Object?> payload,
  required DateTime authoredAt,
  required int openRecordCount,
  String? baseVersion,
  Map<String, String> dependencyVersions = const {},
}) {
  if (!_uuid.hasMatch(intentId)) {
    throw const TypedEnqueueRefused('intent_id must be a lowercase UUID');
  }
  if (!boundary.mayQueue(catalogueOperationId)) {
    throw const TypedEnqueueRefused('operation is not in an admitted envelope');
  }
  final envelope = boundary.envelopeFor(catalogueOperationId)!;
  if (!_samePartition(envelope.partition!, partition)) {
    throw const TypedEnqueueRefused('partition differs from the envelope');
  }
  final validate = validators[catalogueOperationId];
  if (validate == null) {
    throw const TypedEnqueueRefused('no generated validator for operation');
  }
  try {
    assertPayloadShape(payload);
  } on FormatException catch (e) {
    throw TypedEnqueueRefused(e.message);
  }
  final reason = validate(payload);
  if (reason != null) throw TypedEnqueueRefused(reason);
  if (openRecordCount >= envelope.maxItems!) {
    throw const TypedEnqueueRefused('envelope item limit reached');
  }
  if (utf8.encode(jsonEncode(payload)).length > envelope.maxBytes!) {
    throw const TypedEnqueueRefused('payload exceeds the envelope byte limit');
  }
  return OutboxOperationRecord(
    intentId: intentId,
    catalogueOperationId: catalogueOperationId,
    idempotencyKey: boundIdempotencyKey(catalogueOperationId, intentId),
    principalId: partition.principalId,
    tenantId: partition.tenantId,
    schoolId: partition.schoolId,
    schemaProfileVersion: partition.schemaProfileVersion,
    authoredAt: authoredAt.toUtc(),
    baseVersion: baseVersion,
    dependencyVersions: Map.unmodifiable(dependencyVersions),
    payload: Map.unmodifiable(payload),
    state: OutboxState.pending,
  );
}
