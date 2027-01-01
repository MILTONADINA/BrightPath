import 'package:drift/drift.dart';

import '../../database/app_database.dart';
import '../intent/device_key_intent_sealer.dart';
import '../intent/intent_catalogue.dart';
import '../intent/intent_partition.dart';
import '../intent/intent_record.dart';
import '../intent/intent_sealer.dart';
import '../intent/intent_store.dart' show intentRetryExhaustedCode;
import '../intent/intent_store_rows.dart';
import '../native_operation_catalogue.dart';
import '../offline_operation_record_rows.dart';
import '../typed_operation_codec.dart';
import '../typed_operation_record.dart';
import 'unified_offline_counts.dart';

/// Read-only readers of the three durable mutation stores. Every query carries
/// the principal, tenant and school predicates; nothing here writes, sends,
/// moves or deletes a row, and nothing creates a table.

/// Catalogue operation of a typed intent's wire id. A delete or an unknown id
/// has none and keeps its wire id, which no release boundary admits.
String catalogueOperationOfIntent(String wireId) =>
    switch (IntentOperationId.fromWireId(wireId)) {
      IntentOperationId.attendanceUpsert =>
        NativeCatalogueOperation.attendanceCommit,
      IntentOperationId.gradeUpsert => NativeCatalogueOperation.gradeRecord,
      IntentOperationId.securityRoundUpsert =>
        NativeCatalogueOperation.securityRoundRecord,
      _ => wireId,
    };

/// A queued record that an error already touched needs attention, as the
/// attention screen treats it (`needsAttention`, FR-024). So does a pending
/// outbox row: a refused sign-in (401) stays `pending` there and the stored
/// error is its only trace. A send that is in flight is still waiting.
OfflineWorkState _waitingUnlessStopped(String? error) =>
    error == null ? OfflineWorkState.waiting : OfflineWorkState.needsAttention;

/// An absent table is an empty store; any other failure is thrown.
Future<bool> _tableExists(AppDatabase db, String name) async {
  final found = await db.customSelect(
    "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
    variables: [Variable.withString(name)],
  ).get();
  return found.isNotEmpty;
}

/// [replays] is the queue's own rule: a queued record whose operation it will
/// not replay by itself is held, and needs a person, exactly as the queue
/// shows it. A record bound to no school matches no partition.
Future<List<OfflineWorkRow>> readOperationRecords(
  AppDatabase db,
  IntentPartition partition,
  bool Function(String catalogueOperationId) replays,
) async {
  if (!await _tableExists(db, db.offlineOperationRecords.actualTableName)) {
    return const [];
  }
  final rows = await (db.select(db.offlineOperationRecords)
        ..where(
          (row) =>
              row.ownerPrincipal.equals(partition.principalId) &
              row.tenantId.equals(partition.tenantId) &
              row.organizationId.equals(partition.schoolId),
        ))
      .get();
  return [
    for (final row in rows)
      // Server-acknowledged and only awaiting the read-model handoff.
      if (!(row.state == 'syncing' && row.acknowledged))
        (
          intentId: row.intentId,
          operationId: row.catalogueOperationId,
          state: offlineRecordOfRow(row) == null
              ? OfflineWorkState.locked
              : switch (row.state) {
                  'queued' when !replays(row.catalogueOperationId) =>
                    OfflineWorkState.needsAttention,
                  'queued' => _waitingUnlessStopped(row.lastError),
                  'syncing' => OfflineWorkState.waiting,
                  'indeterminate' => OfflineWorkState.unknownOutcome,
                  'conflict' || 'attention' => OfflineWorkState.needsAttention,
                  _ => OfflineWorkState.locked,
                },
        ),
  ];
}

Future<List<OfflineWorkRow>> readTypedIntents(
  AppDatabase db,
  IntentPartition partition,
  IntentPayloadSealer sealer, {
  Map<String, IntentState>? stopped,
}) async {
  if (!await _tableExists(db, db.offlineIntents.actualTableName)) {
    return const [];
  }
  final rows = await (db.select(db.offlineIntents)
        ..where(
          (row) =>
              row.principalId.equals(partition.principalId) &
              row.tenantId.equals(partition.tenantId) &
              row.schoolId.equals(partition.schoolId),
        ))
      .get();
  final out = <OfflineWorkRow>[];
  final opener = sealerForOpen(sealer, db);
  for (final row in rows) {
    final stored = IntentState.fromName(row.state);
    if (stored == IntentState.committed) continue;
    // The store's own definition of a locked row; the payload is discarded.
    final opened = await openIntentRow(row, partition, opener);
    if (opened is! LockedIntent && stored.needsAttention) {
      stopped?[row.intentId] = stored;
    }
    out.add(
      (
        intentId: row.intentId,
        operationId: catalogueOperationOfIntent(row.operationId),
        state: switch (stored) {
          _ when opened is LockedIntent => OfflineWorkState.locked,
          IntentState.indeterminate => OfflineWorkState.unknownOutcome,
          _ when stored.needsAttention => OfflineWorkState.needsAttention,
          // Every other stored code is a deferral the dispatcher retries by
          // itself; an exhausted budget waits for a person (FR-024).
          _ when row.lastCode == intentRetryExhaustedCode =>
            OfflineWorkState.needsAttention,
          _ => OfflineWorkState.waiting,
        },
      ),
    );
  }
  return out;
}

const _outboxTable = 'operation_outbox';

Future<List<OfflineWorkRow>> readTypedOutbox(
  AppDatabase db,
  IntentPartition partition,
) async {
  if (!await _tableExists(db, _outboxTable)) return const [];
  final rows = await db.customSelect(
    'SELECT * FROM $_outboxTable WHERE principal_id = ? AND tenant_id = ? '
    "AND school_id = ? AND state <> 'done'",
    variables: [
      Variable.withString(partition.principalId),
      Variable.withString(partition.tenantId),
      Variable.withString(partition.schoolId),
    ],
  ).get();
  return [
    for (final row in rows)
      (
        intentId: '${row.data['intent_id']}',
        operationId: '${row.data['catalogue_operation_id']}',
        state: _outboxState(row.data),
      ),
  ];
}

OfflineWorkState _outboxState(Map<String, Object?> row) {
  final OutboxState state;
  final String? lastError;
  try {
    final record = decodeOutboxRow(row);
    state = record.state;
    lastError = record.lastError;
  } on Object {
    return OfflineWorkState.locked;
  }
  return switch (state) {
    OutboxState.pending => _waitingUnlessStopped(lastError),
    OutboxState.sending => OfflineWorkState.waiting,
    OutboxState.indeterminate => OfflineWorkState.unknownOutcome,
    OutboxState.conflict => OfflineWorkState.needsAttention,
    OutboxState.locked || OutboxState.done => OfflineWorkState.locked,
  };
}
