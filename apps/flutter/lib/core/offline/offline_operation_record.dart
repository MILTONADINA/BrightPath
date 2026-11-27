import 'dart:convert';

import 'package:flutter/foundation.dart';

import 'native_operation_catalogue.dart';
import 'offline_record_schema.dart';
import 'sync_operation.dart';
import 'sync_replay_actions.dart';

part 'offline_operation_record_builder.dart';

/// Device-side state of one offline operation record (feature 27 FR-005).
enum OfflineRecordState {
  queued,
  syncing,
  conflict,
  indeterminate,
  attention,

  /// ADR-012 F7: retained under its owner, never dispatched, because the
  /// session generation it was captured under is no longer current.
  quarantined,
}

/// Thrown when a record would carry an operation outside the catalogue or a
/// field outside its operation's allowlist. Nothing is written.
class OfflineRecordNotAllowlisted extends StateError {
  OfflineRecordNotAllowlisted(this.detail)
      : super('This change cannot be kept on this device. Nothing was saved.');

  /// Field or operation name only; never a value.
  final String detail;
}

/// Replay bookkeeping that is not request content: attempts, leases and
/// backoff deadlines. No header, body or token is ever kept here.
@immutable
class OfflineReplayMeta {
  const OfflineReplayMeta({
    this.attemptCount = 0,
    this.enqueueSequence,
    this.superseded = false,
    this.indeterminateReconciliation = false,
    this.acknowledged = false,
    this.conflictStrategy = ConflictStrategy.lastWriteWins,
    this.lastError,
    this.lastAttemptAt,
    this.connectivityRetryNotBeforeAt,
    this.retryNotBeforeAt,
    this.rateLimitBucket,
    this.rateLimitObservedAt,
    this.leaseAcquiredAt,
  });

  final int attemptCount;
  final int? enqueueSequence;
  final bool superseded;
  final bool indeterminateReconciliation;

  /// The server acknowledged the write; awaiting the read-model handoff.
  final bool acknowledged;
  final ConflictStrategy conflictStrategy;
  final String? lastError;
  final int? lastAttemptAt;
  final int? connectivityRetryNotBeforeAt;
  final int? retryNotBeforeAt;
  final String? rateLimitBucket;
  final int? rateLimitObservedAt;
  final int? leaseAcquiredAt;
}

/// One allowlisted offline operation record. Its constructor is private to
/// this library, so it can be built only by [OfflineOperationRecordBuilder],
/// which accepts only a catalogue operation with a schema and only that
/// schema's fields (the generated allowlist).
@immutable
class OfflineOperationRecord {
  const OfflineOperationRecord._({
    required this.intentId,
    required this.ownerPrincipal,
    required this.tenantId,
    required this.organizationId,
    required this.captureGeneration,
    required this.catalogueOperationId,
    required this.table,
    required this.type,
    required this.entityId,
    required this.state,
    required this.fields,
    required this.meta,
    required this.createdAt,
    required this.updatedAt,
  });

  /// Durable intent identity; unique per device store.
  final String intentId;
  final String ownerPrincipal;
  final String tenantId;

  /// ADR-006 leaf school; empty only for a pre-binding legacy record.
  final String organizationId;

  /// ADR-012 F7: session generation captured with the intent at enqueue.
  /// Empty only for a record that predates capture (never dispatched).
  final String captureGeneration;
  final String catalogueOperationId;
  final String table;
  final SyncOperationType type;
  final String entityId;
  final OfflineRecordState state;

  /// Allowlisted typed fields of [catalogueOperationId]; unmodifiable.
  final Map<String, Object?> fields;
  final OfflineReplayMeta meta;
  final DateTime createdAt;
  final DateTime updatedAt;

  /// The queue's in-memory form of this record.
  SyncOperation toSyncOperation() => SyncOperation(
        id: intentId,
        type: type,
        table: table,
        entityId: entityId,
        data: _deepCopy(fields),
        tenantId: tenantId,
        userId: ownerPrincipal,
        organizationId: organizationId,
        captureGeneration: captureGeneration,
        conflictStrategy: meta.conflictStrategy,
        retries: meta.attemptCount,
        status: syncStatusOf(state, acknowledged: meta.acknowledged),
        superseded: meta.superseded,
        lastError: meta.lastError,
        lastAttemptAt: meta.lastAttemptAt,
        connectivityRetryNotBeforeAt: meta.connectivityRetryNotBeforeAt,
        retryNotBeforeAt: meta.retryNotBeforeAt,
        rateLimitBucket: meta.rateLimitBucket,
        rateLimitObservedAt: meta.rateLimitObservedAt,
        leaseAcquiredAt: meta.leaseAcquiredAt,
        timestamp: createdAt.millisecondsSinceEpoch,
        enqueueSequence: meta.enqueueSequence,
        indeterminateReconciliation: meta.indeterminateReconciliation,
      );
}

/// Queue status to record state. A server-acknowledged (committed) write is
/// kept as `syncing` with `acknowledged` until its read-model handoff.
OfflineRecordState recordStateOf(SyncStatus status) => switch (status) {
      SyncStatus.pending => OfflineRecordState.queued,
      SyncStatus.syncing || SyncStatus.committed => OfflineRecordState.syncing,
      SyncStatus.conflicted => OfflineRecordState.conflict,
      SyncStatus.indeterminate => OfflineRecordState.indeterminate,
      SyncStatus.failed => OfflineRecordState.attention,
      SyncStatus.quarantined => OfflineRecordState.quarantined,
    };

/// Record state back to queue status.
SyncStatus syncStatusOf(
  OfflineRecordState state, {
  bool acknowledged = false,
}) =>
    switch (state) {
      OfflineRecordState.queued => SyncStatus.pending,
      OfflineRecordState.syncing =>
        acknowledged ? SyncStatus.committed : SyncStatus.syncing,
      OfflineRecordState.conflict => SyncStatus.conflicted,
      OfflineRecordState.indeterminate => SyncStatus.indeterminate,
      OfflineRecordState.attention => SyncStatus.failed,
      OfflineRecordState.quarantined => SyncStatus.quarantined,
    };

Map<String, dynamic> _deepCopy(Map<String, Object?> source) => {
      for (final entry in source.entries) entry.key: _copyValue(entry.value),
    };

Object? _copyValue(Object? value) {
  if (value is List) return [for (final item in value) _copyValue(item)];
  if (value is Map) {
    return <String, dynamic>{
      for (final entry in value.entries)
        entry.key as String: _copyValue(entry.value),
    };
  }
  return value;
}
