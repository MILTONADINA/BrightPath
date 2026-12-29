import 'dart:convert';

import 'package:drift/drift.dart';

import 'authorization_lease.dart';
import 'dataset_descriptor.dart';
import 'pull_partition.dart';
import 'pull_stores.dart';

/// Drift store over `OfflineDatasetDescriptors` and the copy counters of
/// `PulledCopyStates`, by their SQL names.
const _descriptors = 'offline_dataset_descriptors';
const _copyStates = 'pulled_copy_states';

/// The partition columns shared by the checkpoint and descriptor rows.
List<Variable<Object>> ownerColumns(PullPartition p) => [
      Variable.withString(p.key),
      Variable.withString(p.principalId),
      Variable.withString(p.tenantId),
      Variable.withString(p.schoolId),
      Variable.withString(p.datasetId),
      Variable.withInt(p.schemaVersion),
    ];

class DriftDatasetDescriptorStore implements DatasetDescriptorStore {
  DriftDatasetDescriptorStore(this._db, {DateTime Function()? clock})
      : _clock = clock ?? DateTime.now;
  final GeneratedDatabase _db;
  final DateTime Function() _clock;

  @override
  Future<CopyStamp> stamp(PullPartition partition) async {
    final variables = [Variable.withString(partition.key)];
    final counts = await _db
        .customSelect(
          'SELECT writes, revocations FROM $_copyStates '
          'WHERE partition_key = ?',
          variables: variables,
        )
        .get();
    final lock = await _db
        .customSelect(
          'SELECT lock_reason FROM $_descriptors WHERE partition_key = ?',
          variables: variables,
        )
        .get();
    return CopyStamp(
      writes: counts.isEmpty ? 0 : counts.first.read<int>('writes'),
      revocations: counts.isEmpty ? 0 : counts.first.read<int>('revocations'),
      lockReason:
          lock.isEmpty ? null : lock.first.readNullable<String>('lock_reason'),
    );
  }

  Future<void> _count(PullPartition p, {int writes = 0, int revocations = 0}) =>
      _db.customInsert(
        'INSERT INTO $_copyStates (partition_key, writes, revocations) '
        'VALUES (?, ?, ?) ON CONFLICT(partition_key) DO UPDATE SET '
        'writes = writes + excluded.writes, '
        'revocations = revocations + excluded.revocations',
        variables: [
          Variable.withString(p.key),
          Variable.withInt(writes),
          Variable.withInt(revocations),
        ],
      );

  @override
  Future<void> recordWrite(PullPartition partition) =>
      _count(partition, writes: 1);

  /// The reason replaces a weaker lock. Where nothing was stored it leaves a
  /// record with no descriptor, which reads as unavailable and locked.
  @override
  Future<void> revoke(PullPartition partition, String reason) =>
      _db.transaction(() async {
        await _count(partition, revocations: 1);
        final marked = await _db.customUpdate(
          'UPDATE $_descriptors SET lock_reason = ? WHERE partition_key = ?',
          variables: [
            Variable.withString(reason),
            Variable.withString(partition.key),
          ],
          updateKind: UpdateKind.update,
        );
        if (marked > 0) return;
        await _db.customInsert(
          'INSERT INTO $_descriptors (partition_key, principal_id, tenant_id, '
          'school_id, dataset_id, schema_version, descriptor_json, '
          'lock_reason, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          variables: [
            ...ownerColumns(partition),
            Variable.withString('{}'),
            Variable.withString(reason),
            Variable.withDateTime(_clock().toUtc()),
          ],
        );
      });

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
          ...ownerColumns(partition),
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
