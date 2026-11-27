import 'dart:convert';

import 'package:drift/drift.dart';

import 'authorization_lease.dart';
import 'dataset_descriptor.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';

/// Drift stores over the `SyncPullCheckpoints` and `OfflineDatasetDescriptors`
/// tables that the flutter-intent-send group adds to tables.dart. The SQL
/// names follow Drift's snake_case of those classes; the exact columns are
/// listed in the group's wiring notes (p5-stage/flutter-preload-pull).
const _checkpoints = 'sync_pull_checkpoints';
const _descriptors = 'offline_dataset_descriptors';

class DriftTransactionRunner implements LocalTransactionRunner {
  DriftTransactionRunner(this._db);
  final GeneratedDatabase _db;
  @override
  Future<T> run<T>(Future<T> Function() body) => _db.transaction(body);
}

List<Variable<Object>> _owner(PullPartition p) => [
      Variable.withString(p.key),
      Variable.withString(p.principalId),
      Variable.withString(p.tenantId),
      Variable.withString(p.schoolId),
      Variable.withString(p.datasetId),
      Variable.withInt(p.schemaVersion),
    ];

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
          ..._owner(p),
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

class DriftDatasetDescriptorStore implements DatasetDescriptorStore {
  DriftDatasetDescriptorStore(this._db, {DateTime Function()? clock})
      : _clock = clock ?? DateTime.now;
  final GeneratedDatabase _db;
  final DateTime Function() _clock;

  @override
  Future<StoredDataset?> read(PullPartition partition) async {
    final rows = await _db.customSelect(
      'SELECT descriptor_json, lease_json, lock_reason FROM $_descriptors '
      'WHERE partition_key = ? LIMIT 1',
      variables: [Variable.withString(partition.key)],
    ).get();
    if (rows.isEmpty) return null;
    final row = rows.first;
    final lease = row.readNullable<String>('lease_json');
    return StoredDataset(
      partitionKey: partition.key,
      descriptor: DatasetDescriptor.tryParse(
        _decode(row.read<String>('descriptor_json')),
      ),
      custody: lease == null ? null : LeaseCustody.tryParse(_decode(lease)),
      lockReason: row.readNullable<String>('lock_reason'),
    );
  }

  @override
  Future<void> write(
    PullPartition partition,
    DatasetDescriptor descriptor,
    LeaseCustody? custody,
  ) =>
      _db.customInsert(
        'INSERT OR REPLACE INTO $_descriptors (partition_key, principal_id, '
        'tenant_id, school_id, dataset_id, schema_version, descriptor_json, '
        'lease_json, lock_reason, updated_at) '
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        variables: [
          ..._owner(partition),
          Variable.withString(jsonEncode(descriptor.toJson())),
          custody == null
              ? const Variable<String>(null)
              : Variable.withString(jsonEncode(custody.toJson())),
          custody?.lockReason == null
              ? const Variable<String>(null)
              : Variable.withString(custody!.lockReason!),
          Variable.withDateTime(_clock().toUtc()),
        ],
      );

  @override
  Future<void> writeCustody(PullPartition partition, LeaseCustody custody) =>
      _db.customUpdate(
        'UPDATE $_descriptors SET lease_json = ?, '
        'lock_reason = COALESCE(lock_reason, ?) WHERE partition_key = ?',
        variables: [
          Variable.withString(jsonEncode(custody.toJson())),
          custody.lockReason == null
              ? const Variable<String>(null)
              : Variable.withString(custody.lockReason!),
          Variable.withString(partition.key),
        ],
        updateKind: UpdateKind.update,
      );

  @override
  Future<void> lock(PullPartition partition, String reason) => _db.customUpdate(
        'UPDATE $_descriptors SET lock_reason = COALESCE(lock_reason, ?) '
        'WHERE partition_key = ?',
        variables: [
          Variable.withString(reason),
          Variable.withString(partition.key),
        ],
        updateKind: UpdateKind.update,
      );

  @override
  Future<void> lockAllExcept(PullPartition active, String reason) =>
      _db.customUpdate(
        'UPDATE $_descriptors SET lock_reason = COALESCE(lock_reason, ?) '
        'WHERE partition_key <> ?',
        variables: [
          Variable.withString(reason),
          Variable.withString(active.key),
        ],
        updateKind: UpdateKind.update,
      );

  @override
  Future<void> purgeOtherOwners(PullPartition keep) => _db.customUpdate(
        'DELETE FROM $_descriptors WHERE principal_id <> ? OR tenant_id <> ?',
        variables: [
          Variable.withString(keep.principalId),
          Variable.withString(keep.tenantId),
        ],
        updateKind: UpdateKind.delete,
      );
}

Object? _decode(String raw) {
  try {
    return jsonDecode(raw);
  } on FormatException {
    return null;
  }
}
