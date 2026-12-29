import 'dart:convert';
import 'dart:math';

import 'package:drift/drift.dart';

import '../../database/app_database.dart';
import 'dataset_descriptor.dart';
import 'preload_byte_budget.dart';
import 'pull_page.dart';
import 'pull_partition.dart';
import 'pull_projection.dart';

/// The partition-keyed projection over the encrypted Drift store. Stores only
/// what [approval] names. Every write joins the caller's transaction, so a page,
/// its tombstones and the checkpoint commit or roll back together (FR-016).
class DriftPullPageSink implements PullPageSink {
  DriftPullPageSink(this._db, this.approval);
  final AppDatabase _db;
  final PullProjectionApproval approval;

  @override
  Set<String> get supportedTables => approval.supportedTables;

  /// The cursor goes with the rows: a cursor that outlived them would resume
  /// past data the device no longer holds.
  @override
  Future<void> purgePartition(String partitionKey) async {
    await (_db.delete(_db.pulledRows)
          ..where((t) => t.partitionKey.equals(partitionKey)))
        .go();
    await (_db.delete(_db.syncPullCheckpoints)
          ..where((t) => t.partitionKey.equals(partitionKey)))
        .go();
  }

  @override
  Future<void> purgeOtherOwners(PullPartition keep) async {
    // instr, not LIKE: an identifier may contain `%` or `_`.
    await _db.customUpdate(
      'DELETE FROM pulled_rows WHERE instr(partition_key, ?) <> 1',
      variables: [Variable.withString(keep.ownerKeyPrefix)],
      updates: {_db.pulledRows},
      updateKind: UpdateKind.delete,
    );
    // An earlier owner's counters carry its identifiers; its in-flight answers
    // are stopped by the fence.
    await _db.customUpdate(
      'DELETE FROM pulled_copy_states WHERE instr(partition_key, ?) <> 1',
      variables: [Variable.withString(keep.ownerKeyPrefix)],
      updates: {_db.pulledCopyStates},
      updateKind: UpdateKind.delete,
    );
  }

  @override
  Future<void> upsert(
    String partitionKey,
    String table,
    List<Map<String, dynamic>> rows,
  ) async {
    final columns = _approved(table).columns;
    final stored = [
      for (final row in rows) _row(partitionKey, table, row, columns),
    ];
    await _db.batch(
      (batch) => batch.insertAllOnConflictUpdate(_db.pulledRows, stored),
    );
  }

  @override
  Future<void> tombstone(
    String partitionKey,
    String table,
    List<String> ids,
  ) async {
    _approved(table);
    await (_db.delete(_db.pulledRows)
          ..where(
            (t) =>
                t.partitionKey.equals(partitionKey) &
                t.sourceTable.equals(table) &
                t.rowId.isIn(ids),
          ))
        .go();
  }

  @override
  Future<void> enforceBounds(String partitionKey) async {
    final count = _db.pulledRows.rowId.count();
    final bytes = _db.pulledRows.byteCount.sum();
    final perTable = await (_db.selectOnly(_db.pulledRows)
          ..addColumns([_db.pulledRows.sourceTable, count, bytes])
          ..where(_db.pulledRows.partitionKey.equals(partitionKey))
          ..groupBy([_db.pulledRows.sourceTable]))
        .get();
    var total = 0;
    for (final row in perTable) {
      final table = row.read(_db.pulledRows.sourceTable)!;
      if (row.read(count)! > _rowBound(table)) {
        throw const PullProjectionRefusal(reasonPageOverBound);
      }
      total += row.read(bytes) ?? 0;
    }
    if (total > approval.maxBytes) {
      throw const PullProjectionRefusal(reasonStorageBoundExceeded);
    }
  }

  /// The approved bound, never above the reviewed device cap of the table.
  int _rowBound(String table) {
    final approved = approval.tables[table]?.maxRows ?? 0;
    return min(approved, pullRowBounds[table] ?? approved);
  }

  ApprovedPullTable _approved(String table) => supportedTables.contains(table)
      ? approval.tables[table]!
      : throw UnsupportedError('No approved local projection for $table');

  PulledRowsCompanion _row(
    String partitionKey,
    String table,
    Map<String, dynamic> row,
    Set<String> columns,
  ) {
    final id = row['id'];
    if (id is! String) {
      throw const PullProjectionRefusal('DESCRIPTOR_UNREADABLE');
    }
    final kept = <String, dynamic>{
      for (final column in columns)
        if (row.containsKey(column)) column: row[column],
    };
    return PulledRowsCompanion.insert(
      partitionKey: partitionKey,
      sourceTable: table,
      rowId: id,
      data: jsonEncode(kept),
      byteCount: PreloadByteBudget.bytesOf(kept),
    );
  }
}
