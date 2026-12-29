part of 'sync_operation.dart';

Map<String, dynamic> _encodeSyncOperation(SyncOperation operation) => {
      'id': operation.id,
      'type': operation.type.name,
      'table': operation.table,
      'entityId': operation.entityId,
      'data': operation.data,
      'timestamp': operation.timestamp,
      'enqueueSequence': operation.enqueueSequence,
      'indeterminateReconciliation': operation.indeterminateReconciliation,
      'retries': operation.retries,
      'status': operation.status.name,
      'superseded': operation.superseded,
      'conflictStrategy': encodeConflictState(operation.conflict),
      'tenantId': operation.tenantId,
      'userId': operation.userId,
      'organizationId': operation.organizationId,
      'captureGeneration': operation.captureGeneration,
      'lastError': operation.lastError,
      'lastAttemptAt': operation.lastAttemptAt,
      'connectivityRetryNotBeforeAt': operation.connectivityRetryNotBeforeAt,
      'retryNotBeforeAt': operation.retryNotBeforeAt,
      'rateLimitBucket': operation.rateLimitBucket,
      'rateLimitObservedAt': operation.rateLimitObservedAt,
      'leaseAcquiredAt': operation.leaseAcquiredAt,
    };

SyncOperation _decodeSyncOperation(Map<String, dynamic> json) {
  final storedDeadline = json['retryNotBeforeAt'] as int?;
  final storedBucket = json['rateLimitBucket'] as String?;
  final storedObservedAt = json['rateLimitObservedAt'] as int?;
  final validRateLimitTuple = storedDeadline != null &&
      storedBucket != null &&
      storedBucket.isNotEmpty &&
      storedObservedAt != null;
  final stored = SyncStatus.values.byName(
    (json['status'] as String?) ?? 'pending',
  );
  final status = statusOfStoredMode(json['conflictStrategy'], stored);
  return SyncOperation(
    id: json['id'] as String,
    type: SyncOperationType.values.byName(json['type'] as String),
    table: json['table'] as String,
    entityId: (json['entityId'] as String?) ?? '',
    data: Map<String, dynamic>.from(json['data'] as Map),
    tenantId: json['tenantId'] as String,
    userId: (json['userId'] as String?) ?? '',
    organizationId: (json['organizationId'] as String?) ?? '',
    // A row captured before generations existed has no proof of the session it
    // belongs to, so it decodes as "no capture generation" and fails closed.
    captureGeneration: (json['captureGeneration'] as String?) ?? '',
    // A stored label never selects a resolution (FR-020); only a recorded
    // choice does.
    conflict: decodeConflictState(json['conflictStrategy']),
    retries: (json['retries'] as int?) ?? 0,
    status: status,
    superseded: (json['superseded'] as bool?) ?? false,
    lastError:
        status == stored ? json['lastError'] as String? : reviewAgainMessage,
    lastAttemptAt: json['lastAttemptAt'] as int?,
    connectivityRetryNotBeforeAt: json['connectivityRetryNotBeforeAt'] as int?,
    // A pre-bucket deadline cannot be safely scoped/rebased after upgrade.
    retryNotBeforeAt: validRateLimitTuple ? storedDeadline : null,
    rateLimitBucket: validRateLimitTuple ? storedBucket : null,
    rateLimitObservedAt: validRateLimitTuple ? storedObservedAt : null,
    leaseAcquiredAt: json['leaseAcquiredAt'] as int?,
    timestamp: json['timestamp'] as int?,
    enqueueSequence: json['enqueueSequence'] as int?,
    indeterminateReconciliation:
        (json['indeterminateReconciliation'] as bool?) ?? false,
  );
}
