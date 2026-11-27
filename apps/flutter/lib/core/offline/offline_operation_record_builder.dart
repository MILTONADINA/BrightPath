part of 'offline_operation_record.dart';

/// The only way to construct an [OfflineOperationRecord] (feature 27 FR-005).
///
/// A record exists only for a catalogue operation that has an allowlist
/// schema, and only with that schema's fields and value kinds: an arbitrary
/// HTTP mutation, an unknown field or a wrongly typed value cannot become a
/// record. The same check runs when a stored row is read back, so a row
/// edited outside this builder is never trusted.
abstract final class OfflineOperationRecordBuilder {
  static const maxLastErrorLength = 200;

  /// The record of a queued [operation]; throws [OfflineRecordNotAllowlisted].
  static OfflineOperationRecord fromSyncOperation(
    SyncOperation operation, {
    required DateTime updatedAt,
  }) {
    final catalogueId = catalogueOperationIdOf(operation);
    if (catalogueId == null) {
      throw OfflineRecordNotAllowlisted(
        'operation ${operation.table}/${operation.type.name}',
      );
    }
    final lastError = operation.lastError;
    return _build(
      catalogueOperationId: catalogueId,
      intentId: operation.id,
      ownerPrincipal: operation.userId,
      tenantId: operation.tenantId,
      organizationId: operation.organizationId,
      captureGeneration: operation.captureGeneration,
      entityId: operation.entityId,
      state: recordStateOf(operation.status),
      fields: operation.data,
      meta: OfflineReplayMeta(
        attemptCount: operation.retries,
        enqueueSequence: operation.enqueueSequence,
        superseded: operation.superseded,
        indeterminateReconciliation: operation.indeterminateReconciliation,
        acknowledged: operation.status == SyncStatus.committed,
        conflictStrategy: operation.conflictStrategy,
        lastError: lastError == null || lastError.length <= maxLastErrorLength
            ? lastError
            : lastError.substring(0, maxLastErrorLength),
        lastAttemptAt: operation.lastAttemptAt,
        connectivityRetryNotBeforeAt: operation.connectivityRetryNotBeforeAt,
        retryNotBeforeAt: operation.retryNotBeforeAt,
        rateLimitBucket: operation.rateLimitBucket,
        rateLimitObservedAt: operation.rateLimitObservedAt,
        leaseAcquiredAt: operation.leaseAcquiredAt,
      ),
      createdAt: DateTime.fromMillisecondsSinceEpoch(operation.timestamp),
      updatedAt: updatedAt,
    );
  }

  /// Rebuilds a stored row; null when it is outside the allowlist.
  static OfflineOperationRecord? restore({
    required String intentId,
    required String ownerPrincipal,
    required String tenantId,
    required String organizationId,
    required String captureGeneration,
    required String catalogueOperationId,
    required String entityId,
    required String state,
    required String payloadFields,
    required OfflineReplayMeta meta,
    required DateTime createdAt,
    required DateTime updatedAt,
  }) {
    try {
      final decoded = jsonDecode(payloadFields);
      if (decoded is! Map) return null;
      final fields = Map<String, Object?>.from(decoded);
      final entry = catalogueEntryFor(catalogueOperationId);
      if (entry == null) return null;
      final derived = catalogueOperationIdFor(
        table: entry.table,
        type: entry.type,
        offlineAction: fields[offlineActionKey] as String?,
      );
      if (derived != catalogueOperationId) return null;
      return _build(
        catalogueOperationId: catalogueOperationId,
        intentId: intentId,
        ownerPrincipal: ownerPrincipal,
        tenantId: tenantId,
        organizationId: organizationId,
        captureGeneration: captureGeneration,
        entityId: entityId,
        state: OfflineRecordState.values.byName(state),
        fields: fields,
        meta: meta,
        createdAt: createdAt,
        updatedAt: updatedAt,
      );
    } on Object {
      return null;
    }
  }

  /// Canonical encoding of the allowlisted fields for the store.
  static String encodeFields(OfflineOperationRecord record) =>
      jsonEncode(record.fields);

  static OfflineOperationRecord _build({
    required String catalogueOperationId,
    required String intentId,
    required String ownerPrincipal,
    required String tenantId,
    required String organizationId,
    required String captureGeneration,
    required String entityId,
    required OfflineRecordState state,
    required Map<String, Object?> fields,
    required OfflineReplayMeta meta,
    required DateTime createdAt,
    required DateTime updatedAt,
  }) {
    final entry = catalogueEntryFor(catalogueOperationId);
    final schema = offlineRecordSchemas[catalogueOperationId];
    if (entry == null || schema == null) {
      throw OfflineRecordNotAllowlisted('operation $catalogueOperationId');
    }
    if (intentId.trim().isEmpty ||
        ownerPrincipal.trim().isEmpty ||
        tenantId.trim().isEmpty) {
      throw OfflineRecordNotAllowlisted('unbound owner or tenant');
    }
    for (final name in schema.required.keys) {
      if (!fields.containsKey(name)) {
        throw OfflineRecordNotAllowlisted('missing field $name');
      }
    }
    for (final field in fields.entries) {
      final kind = schema.kindOf(field.key);
      if (kind == null || !offlineFieldMatches(kind, field.value)) {
        throw OfflineRecordNotAllowlisted('field ${field.key}');
      }
    }
    return OfflineOperationRecord._(
      intentId: intentId,
      ownerPrincipal: ownerPrincipal,
      tenantId: tenantId,
      organizationId: organizationId.trim(),
      captureGeneration: captureGeneration,
      catalogueOperationId: catalogueOperationId,
      table: entry.table,
      type: entry.type,
      entityId: entityId,
      state: state,
      fields: Map<String, Object?>.unmodifiable(_deepCopy(fields)),
      meta: meta,
      createdAt: createdAt,
      updatedAt: updatedAt,
    );
  }
}
