import 'package:drift/drift.dart';

import '../database/app_database.dart';
import 'conflict_resolution_codec.dart';
import 'offline_operation_record.dart';

/// The `state` column vocabulary, fixed by the table's CHECK constraint
/// (`offline_operation_records_table.dart`). It differs from the enum names
/// for [OfflineRecordState.quarantined], so rows never use `.name` directly.
const _stateColumns = <OfflineRecordState, String>{
  OfflineRecordState.queued: 'queued',
  OfflineRecordState.syncing: 'syncing',
  OfflineRecordState.conflict: 'conflict',
  OfflineRecordState.indeterminate: 'indeterminate',
  OfflineRecordState.attention: 'attention',
  OfflineRecordState.quarantined: 'quarantine',
};

/// The stored column value of [state].
String offlineRecordStateColumn(OfflineRecordState state) =>
    _stateColumns[state]!;

/// The record state of a stored column value; null outside the vocabulary.
OfflineRecordState? offlineRecordStateOfColumn(String column) {
  for (final entry in _stateColumns.entries) {
    if (entry.value == column) return entry.key;
  }
  return null;
}

/// Drift row form of an allowlisted record (feature 27 FR-005). Only an
/// [OfflineOperationRecord] can become a row, so only the typed builder's
/// output is ever written.
OfflineOperationRecordsCompanion offlineRecordCompanion(
  OfflineOperationRecord record,
) {
  final meta = record.meta;
  return OfflineOperationRecordsCompanion.insert(
    intentId: record.intentId,
    ownerPrincipal: record.ownerPrincipal,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
    captureGeneration: Value(record.captureGeneration),
    catalogueOperationId: record.catalogueOperationId,
    entityId: record.entityId,
    state: offlineRecordStateColumn(record.state),
    payloadFields: OfflineOperationRecordBuilder.encodeFields(record),
    attemptCount: Value(meta.attemptCount),
    enqueueSequence: Value(meta.enqueueSequence),
    superseded: Value(meta.superseded),
    indeterminateReconciliation: Value(meta.indeterminateReconciliation),
    acknowledged: Value(meta.acknowledged),
    conflictStrategy: Value(encodeConflictState(meta.conflict)),
    lastError: Value(meta.lastError),
    lastAttemptAt: Value(meta.lastAttemptAt),
    connectivityRetryNotBeforeAt: Value(meta.connectivityRetryNotBeforeAt),
    retryNotBeforeAt: Value(meta.retryNotBeforeAt),
    rateLimitBucket: Value(meta.rateLimitBucket),
    rateLimitObservedAt: Value(meta.rateLimitObservedAt),
    leaseAcquiredAt: Value(meta.leaseAcquiredAt),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  );
}

/// The record of a stored row, re-validated; null when the row is outside
/// the allowlist (it is then quarantined and dropped, never replayed).
OfflineOperationRecord? offlineRecordOfRow(OfflineOperationRecordRow row) {
  final stored = offlineRecordStateOfColumn(row.state);
  if (stored == null) return null;
  // An unproven old choice loads held for review; the row is not rewritten.
  final status = syncStatusOf(stored, acknowledged: row.acknowledged);
  final loaded = statusOfStoredMode(row.conflictStrategy, status);
  final state = loaded == status ? stored : recordStateOf(loaded);
  return OfflineOperationRecordBuilder.restore(
    intentId: row.intentId,
    ownerPrincipal: row.ownerPrincipal,
    tenantId: row.tenantId,
    organizationId: row.organizationId,
    captureGeneration: row.captureGeneration,
    catalogueOperationId: row.catalogueOperationId,
    entityId: row.entityId,
    state: state.name,
    payloadFields: row.payloadFields,
    meta: OfflineReplayMeta(
      attemptCount: row.attemptCount,
      enqueueSequence: row.enqueueSequence,
      superseded: row.superseded,
      indeterminateReconciliation: row.indeterminateReconciliation,
      acknowledged: row.acknowledged,
      conflict: decodeConflictState(row.conflictStrategy),
      lastError: loaded == status ? row.lastError : reviewAgainMessage,
      lastAttemptAt: row.lastAttemptAt,
      connectivityRetryNotBeforeAt: row.connectivityRetryNotBeforeAt,
      retryNotBeforeAt: row.retryNotBeforeAt,
      rateLimitBucket: row.rateLimitBucket,
      rateLimitObservedAt: row.rateLimitObservedAt,
      leaseAcquiredAt: row.leaseAcquiredAt,
    ),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  );
}
