import 'package:drift/drift.dart';

import '../core/offline/typed_operation_codec.dart';
import '../core/offline/typed_operation_record.dart';

/// Feature 39 FR-003: durable store for typed outbox records. Every read is
/// partitioned by principal + tenant + school, and bounded.

/// Upper bound for one drain batch (explicitly bounded read).
const int kOutboxBatchLimit = 100;

/// One row that failed strict decoding; kept for export, never replayed.
class QuarantinedOutboxRow {
  const QuarantinedOutboxRow(this.intentId, this.reason);
  final String? intentId;
  final String reason;
}

abstract class TypedOutboxStore {
  /// Inserts a new intent; an existing (principal, tenant, intent) is kept
  /// unchanged so a double tap never creates a second intent.
  Future<void> insert(OutboxOperationRecord record);
  Future<void> save(OutboxOperationRecord record);
  Future<List<OutboxOperationRecord>> open({
    required String principalId,
    required String tenantId,
    required String schoolId,
    int limit = kOutboxBatchLimit,
  });
  List<QuarantinedOutboxRow> get quarantined;
}

/// In-memory store (tests and the pre-registration fallback).
class MemoryTypedOutboxStore implements TypedOutboxStore {
  final List<OutboxOperationRecord> _rows = [];
  @override
  final List<QuarantinedOutboxRow> quarantined = [];

  int _find(OutboxOperationRecord r) => _rows.indexWhere(
        (x) =>
            x.principalId == r.principalId &&
            x.tenantId == r.tenantId &&
            x.intentId == r.intentId,
      );

  @override
  Future<void> insert(OutboxOperationRecord record) async {
    if (_find(record) == -1) _rows.add(record);
  }

  @override
  Future<void> save(OutboxOperationRecord record) async {
    final i = _find(record);
    if (i == -1) {
      _rows.add(record);
    } else {
      _rows[i] = record;
    }
  }

  @override
  Future<List<OutboxOperationRecord>> open({
    required String principalId,
    required String tenantId,
    required String schoolId,
    int limit = kOutboxBatchLimit,
  }) async =>
      _rows
          .where(
            (r) =>
                r.principalId == principalId &&
                r.tenantId == tenantId &&
                r.schoolId == schoolId &&
                r.state != OutboxState.done,
          )
          .take(limit)
          .toList();

  List<OutboxOperationRecord> get all => List.unmodifiable(_rows);
}

/// Drift-backed store using plain SQL against `operation_outbox`, so it
/// needs no generated accessor. Valid once the table is registered.
class DriftTypedOutboxStore implements TypedOutboxStore {
  DriftTypedOutboxStore(this._db);
  final GeneratedDatabase _db;
  @override
  final List<QuarantinedOutboxRow> quarantined = [];

  static const _cols = 'intent_id, catalogue_operation_id, idempotency_key, '
      'principal_id, tenant_id, school_id, schema_profile_version, '
      'authored_at, base_version, dependency_versions, payload, state, '
      'attempts, last_error, is_reconciliation, effect_initiated';

  List<Object?> _args(OutboxOperationRecord r) =>
      encodeOutboxRow(r).values.toList();

  /// Plain SQL notifies no drift stream by itself: every write says so, or
  /// an open screen keeps showing what was there before.
  Future<void> _write(String sql, List<Object?> args) async {
    await _db.customStatement(sql, args);
    _db.notifyUpdates({const TableUpdate('operation_outbox')});
  }

  @override
  Future<void> insert(OutboxOperationRecord record) => _write(
        'INSERT OR IGNORE INTO operation_outbox ($_cols) '
        'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        _args(record),
      );

  @override
  Future<void> save(OutboxOperationRecord record) => _write(
        'UPDATE operation_outbox SET state = ?, attempts = ?, last_error = ?, '
        'effect_initiated = ? WHERE principal_id = ? AND tenant_id = ? '
        'AND intent_id = ?',
        [
          record.state.name,
          record.attempts,
          record.lastError,
          record.effectInitiated ? 1 : 0,
          record.principalId,
          record.tenantId,
          record.intentId,
        ],
      );

  @override
  Future<List<OutboxOperationRecord>> open({
    required String principalId,
    required String tenantId,
    required String schoolId,
    int limit = kOutboxBatchLimit,
  }) async {
    final bounded = limit.clamp(1, kOutboxBatchLimit);
    final rows = await _db.customSelect(
      'SELECT $_cols FROM operation_outbox WHERE principal_id = ? '
      "AND tenant_id = ? AND school_id = ? AND state <> 'done' "
      'ORDER BY seq ASC LIMIT ?',
      variables: [
        Variable.withString(principalId),
        Variable.withString(tenantId),
        Variable.withString(schoolId),
        Variable.withInt(bounded),
      ],
    ).get();
    final out = <OutboxOperationRecord>[];
    for (final row in rows) {
      try {
        out.add(decodeOutboxRow(row.data));
      } on FormatException catch (e) {
        quarantined.add(
          QuarantinedOutboxRow(row.data['intent_id'] as String?, e.message),
        );
      }
    }
    return out;
  }
}
