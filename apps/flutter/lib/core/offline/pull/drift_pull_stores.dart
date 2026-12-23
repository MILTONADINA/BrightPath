import 'package:drift/drift.dart';

import 'drift_descriptor_store.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';

export 'drift_descriptor_store.dart' show DriftDatasetDescriptorStore;

/// Drift stores over the `SyncPullCheckpoints` and `OfflineDatasetDescriptors`
/// tables that the flutter-intent-send group adds to tables.dart. The SQL
/// names follow Drift's snake_case of those classes; the exact columns are
/// listed in the group's wiring notes (p5-stage/flutter-preload-pull).
const _checkpoints = 'sync_pull_checkpoints';

class DriftTransactionRunner implements LocalTransactionRunner {
  DriftTransactionRunner(this._db);
  final GeneratedDatabase _db;
  @override
  Future<T> run<T>(Future<T> Function() body) => _db.transaction(body);
}

class DriftPullCheckpointStore implements PullCheckpointStore {
  DriftPullCheckpointStore(this._db, {DateTime Function()? clock})
      : _clock = clock ?? DateTime.now;
  final GeneratedDatabase _db;
  final DateTime Function() _clock;

  @override
  Future<PullCheckpoint?> read(PullPartition partition) async {
    final rows = await _db.customSelect(
      'SELECT cursor, resync_required FROM $_checkpoints '
      'WHERE partition_key = ? LIMIT 1',
      variables: [Variable.withString(partition.key)],
    ).get();
    if (rows.isEmpty) return null;
    final row = rows.first;
    return PullCheckpoint(
      partitionKey: partition.key,
      cursor: row.readNullable<String>('cursor'),
      resyncRequired: row.read<bool>('resync_required'),
    );
  }

  Future<void> _upsert(PullPartition p, String? cursor, bool resync) =>
      _db.customInsert(
        'INSERT OR REPLACE INTO $_checkpoints (partition_key, principal_id, '
        'tenant_id, school_id, dataset_id, schema_version, cursor, '
        'resync_required, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        variables: [
          ...ownerColumns(p),
          cursor == null
              ? const Variable<String>(null)
              : Variable.withString(cursor),
          Variable.withBool(resync),
          Variable.withDateTime(_clock().toUtc()),
        ],
      );

  @override
  Future<void> advance(PullPartition partition, String cursor) =>
      _upsert(partition, cursor, false);

  @override
  Future<void> requireResync(PullPartition partition) =>
      _upsert(partition, null, true);

  @override
  Future<void> purgeOtherOwners(PullPartition keep) => _db.customUpdate(
        'DELETE FROM $_checkpoints WHERE principal_id <> ? OR tenant_id <> ?',
        variables: [
          Variable.withString(keep.principalId),
          Variable.withString(keep.tenantId),
        ],
        updateKind: UpdateKind.delete,
      );
}
