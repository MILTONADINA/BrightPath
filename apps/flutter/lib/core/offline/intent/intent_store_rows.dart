import 'dart:convert';

import 'package:drift/drift.dart';

import '../../database/app_database.dart';
import 'intent_capture_stamp.dart';
import 'intent_catalogue.dart';
import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_sealer.dart';

/// Everything an author fixes before the atomic insert. The sequence is
/// allocated inside the store's write transaction, never by the caller.
final class IntentDraft {
  final String intentId;
  final IntentPartition partition;
  final IntentOperationId operation;
  final String recordId;
  final Map<String, Object?> payload;
  final String canonicalPayload;
  final String? baseVersion;
  final List<String> dependencies;
  final String semanticDigest;
  final CapturedAuthority? capturedAuthority;

  /// Session generation current at capture (ADR-012 F7); null when unknown.
  final String? captureGeneration;

  const IntentDraft({
    required this.intentId,
    required this.partition,
    required this.operation,
    required this.recordId,
    required this.payload,
    required this.canonicalPayload,
    required this.baseVersion,
    required this.dependencies,
    required this.semanticDigest,
    required this.capturedAuthority,
    this.captureGeneration,
  });
}

/// A stored row that could not be opened (missing/rotated key, corrupt text,
/// unknown operation after a downgrade). It is never sent and never deleted:
/// the repair flow discloses it (FR-023).
final class LockedIntent {
  final String intentId;
  final String operationId;
  final int sequence;
  final String reason;
  final String recordId;
  final IntentState state;

  LockedIntent(OfflineIntent row, this.reason)
      : intentId = row.intentId,
        operationId = row.operationId,
        sequence = row.sequence,
        recordId = row.recordId,
        state = IntentState.fromName(row.state);
}

OfflineIntentsCompanion intentInsertRow(
  IntentDraft draft, {
  required String sealedRequest,
  required int sequence,
  required int now,
}) =>
    OfflineIntentsCompanion.insert(
      intentId: draft.intentId,
      principalId: draft.partition.principalId,
      tenantId: draft.partition.tenantId,
      schoolId: draft.partition.schoolId,
      operationId: draft.operation.wireId,
      recordId: draft.recordId,
      sealedRequest: sealedRequest,
      baseVersion: Value(draft.baseVersion),
      dependencies: jsonEncode(draft.dependencies),
      idempotencyKey: idempotencyKeyForIntent(draft.intentId),
      semanticDigest: draft.semanticDigest,
      sequence: sequence,
      capturedAuthority: Value(
        encodeCaptureColumn(draft.capturedAuthority, draft.captureGeneration),
      ),
      state: IntentState.queued.name,
      createdAt: now,
      updatedAt: now,
    );

/// Opens a stored row into an [OperationIntent], or describes why it is
/// locked. Identity fields come from the row verbatim; nothing is recomputed.
Future<Object> openIntentRow(
  OfflineIntent row,
  IntentPartition partition,
  IntentPayloadSealer sealer,
) async {
  final operation = IntentOperationId.fromWireId(row.operationId);
  if (operation == null) {
    return LockedIntent(row, 'operation');
  }
  final Map<String, Object?> payload;
  try {
    final opened = await sealer.open(partition, row.sealedRequest);
    payload = Map<String, Object?>.from(jsonDecode(opened) as Map);
  } on Object {
    return LockedIntent(row, 'seal');
  }
  return intentFromRow(row, partition, operation, payload);
}

/// Builds the record from stored identity columns and an opened payload.
Object intentFromRow(
  OfflineIntent row,
  IntentPartition partition,
  IntentOperationId operation,
  Map<String, Object?> payload,
) {
  try {
    return OperationIntent(
      intentId: row.intentId,
      partition: partition,
      operation: operation,
      recordId: row.recordId,
      payload: payload,
      baseVersion: row.baseVersion,
      dependencies: [
        for (final id in jsonDecode(row.dependencies) as List) id as String,
      ],
      idempotencyKey: row.idempotencyKey,
      semanticDigest: row.semanticDigest,
      sequence: row.sequence,
      capturedAuthority: captureColumnAuthority(row.capturedAuthority),
      captureGeneration: captureColumnGeneration(row.capturedAuthority),
      state: IntentState.fromName(row.state),
      attempts: row.attempts,
      notBeforeAt: row.notBeforeAt,
      lastCode: row.lastCode,
      conflictId: row.conflictId,
      createdAt: row.createdAt,
    );
  } on Object {
    // Corrupt identity columns: lock, never resend or drop (FR-023).
    return LockedIntent(row, 'corrupt');
  }
}
