import 'package:brightpath/core/offline/pull/authorization_lease.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_page.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:dio/dio.dart';

/// In-memory world with snapshot/rollback transactions, standing in for the
/// Drift tables so the row tests do not depend on tables.dart.
class FakeWorld implements LocalTransactionRunner {
  Map<String, PullCheckpoint> checkpoints = {};
  Map<String, StoredDataset> datasets = {};
  Map<String, Map<String, Map<String, Map<String, dynamic>>>> rows = {};
  Map<String, int> writes = {};
  Map<String, int> revocations = {};

  @override
  Future<T> run<T>(Future<T> Function() body) async {
    final wr = Map.of(writes);
    final rv = Map.of(revocations);
    final cp = Map.of(checkpoints);
    final ds = Map.of(datasets);
    final rs = {
      for (final p in rows.entries)
        p.key: {for (final t in p.value.entries) t.key: Map.of(t.value)},
    };
    try {
      return await body();
    } catch (_) {
      checkpoints = cp;
      datasets = ds;
      rows = rs;
      writes = wr;
      revocations = rv;
      rethrow;
    }
  }
}

class FakeCheckpoints implements PullCheckpointStore {
  FakeCheckpoints(this.w);
  final FakeWorld w;
  @override
  Future<PullCheckpoint?> read(PullPartition p) async => w.checkpoints[p.key];
  @override
  Future<void> advance(PullPartition p, String cursor) async =>
      w.checkpoints[p.key] = PullCheckpoint(
        partitionKey: p.key,
        cursor: cursor,
        resyncRequired: false,
      );
  @override
  Future<void> requireResync(PullPartition p) async => w.checkpoints[p.key] =
      PullCheckpoint(partitionKey: p.key, cursor: null, resyncRequired: true);
  @override
  Future<void> purgeOtherOwners(PullPartition keep) async =>
      w.checkpoints.removeWhere((k, _) => !k.startsWith(_ownerPrefix(keep)));
}

String _ownerPrefix(PullPartition p) =>
    '${p.principalId.length}:${p.principalId}|${p.tenantId.length}:${p.tenantId}|';

class FakeDescriptors implements DatasetDescriptorStore {
  FakeDescriptors(this.w);
  final FakeWorld w;
  @override
  Future<CopyStamp> stamp(PullPartition p) async => CopyStamp(
        writes: w.writes[p.key] ?? 0,
        revocations: w.revocations[p.key] ?? 0,
        lockReason: w.datasets[p.key]?.lockReason,
      );
  @override
  Future<void> recordWrite(PullPartition p) async =>
      w.writes[p.key] = (w.writes[p.key] ?? 0) + 1;
  @override
  Future<void> revoke(PullPartition p, String reason) async {
    w.revocations[p.key] = (w.revocations[p.key] ?? 0) + 1;
    await lock(p, reason);
  }

  @override
  Future<StoredDataset?> read(PullPartition p) async => w.datasets[p.key];
  @override
  Future<void> write(
    PullPartition p,
    DatasetDescriptor d,
    LeaseCustody? c,
  ) async =>
      w.datasets[p.key] = StoredDataset(
        partitionKey: p.key,
        descriptor: d,
        custody: c,
        lockReason: c?.lockReason,
      );
  @override
  Future<void> writeCustody(PullPartition p, LeaseCustody c) async {
    final s = w.datasets[p.key];
    if (s == null) return;
    w.datasets[p.key] = StoredDataset(
      partitionKey: p.key,
      descriptor: s.descriptor,
      custody: c,
      lockReason: s.lockReason ?? c.lockReason,
    );
  }

  @override
  Future<void> lock(PullPartition p, String reason) async {
    final s = w.datasets[p.key];
    if (s == null) return;
    w.datasets[p.key] = StoredDataset(
      partitionKey: p.key,
      descriptor: s.descriptor,
      custody: s.custody,
      lockReason: s.lockReason ?? reason,
    );
  }

  @override
  Future<void> lockAllExcept(PullPartition active, String reason) async {
    for (final k in [...w.datasets.keys]) {
      final s = w.datasets[k]!;
      if (k == active.key) continue;
      w.datasets[k] = StoredDataset(
        partitionKey: k,
        descriptor: s.descriptor,
        custody: s.custody,
        lockReason: s.lockReason ?? reason,
      );
    }
  }

  @override
  Future<void> purgeOtherOwners(PullPartition keep) async =>
      w.datasets.removeWhere((k, _) => !k.startsWith(_ownerPrefix(keep)));
}

/// Partition-keyed sink; [crashAfter] throws after that many upserted rows.
class FakeSink implements PullPageSink {
  FakeSink(this.w, {this.crashAfter});
  final FakeWorld w;
  int? crashAfter;
  int _written = 0;
  @override
  Set<String> get supportedTables =>
      const {'students', 'classes', 'subjects', 'attendance', 'messages'};
  @override
  Future<void> purgePartition(String key) async => w.rows.remove(key);
  @override
  Future<void> purgeOtherOwners(PullPartition keep) async =>
      w.rows.removeWhere((k, _) => !k.startsWith(keep.ownerKeyPrefix));
  @override
  Future<void> enforceBounds(String key) async {}
  @override
  Future<void> upsert(
    String key,
    String table,
    List<Map<String, dynamic>> r,
  ) async {
    for (final row in r) {
      if (crashAfter != null && _written++ >= crashAfter!) {
        throw StateError('simulated crash');
      }
      w.rows
          .putIfAbsent(key, () => {})
          .putIfAbsent(table, () => {})[row['id'] as String] = row;
    }
  }

  @override
  Future<void> tombstone(String key, String table, List<String> ids) async {
    for (final id in ids) {
      if (crashAfter != null && _written++ >= crashAfter!) {
        throw StateError('simulated crash');
      }
      w.rows[key]?[table]?.remove(id);
    }
  }
}

class FakeMonotonic implements MonotonicClock {
  Duration now = Duration.zero;
  @override
  Duration elapsed() => now;
}

PullPartition partition({
  String principal = 'user-a',
  String tenant = 'tenant-1',
  String school = 'school-1',
  String dataset = 'staff_offline_preload',
  String profile = 'teacher',
}) =>
    PullPartition(
      principalId: principal,
      tenantId: tenant,
      schoolId: school,
      datasetId: dataset,
      schemaVersion: 1,
      profile: profile,
    );

Response<dynamic> ok(Object? data, String path) => Response(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data,
    );

DioException refusal(
  String path,
  int status,
  String code, [
  Map<String, dynamic>? details,
]) =>
    DioException(
      requestOptions: RequestOptions(path: path),
      response: Response(
        requestOptions: RequestOptions(path: path),
        statusCode: status,
        data: {
          'success': false,
          'data': null,
          'error': {'code': code, 'message': code, 'details': details},
        },
      ),
    );

DioException offline(String path) => DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
    );

Map<String, dynamic> descriptorJson({
  String status = 'AVAILABLE',
  String completeness = 'COMPLETE',
  List<String> reasons = const [],
  required DateTime observedAt,
  DateTime? expiresAt,
  String leaseState = 'ACTIVE',
  DateTime? leaseExpiresAt,
}) =>
    {
      'dataset_id': 'staff_offline_preload',
      'schema_version': 1,
      'source_version': 'sv1',
      'observed_at': observedAt.toIso8601String(),
      'completeness': completeness,
      'page_count': 1,
      'truncated_collections': <String>[],
      'expires_at': expiresAt?.toIso8601String(),
      'capacity': {
        'max_rows': {'students': 1000},
        'max_bytes': null,
      },
      'revocation_policy': 'lock_on_next_authenticated_observation',
      'lease': {
        'lease_id': '6f1c2c1e-1111-4222-8333-944455556666',
        'state': leaseState,
        'issued_at': observedAt.toIso8601String(),
        'expires_at': (leaseExpiresAt ?? expiresAt)?.toIso8601String(),
        'token': 'tok',
      },
      'status': status,
      'reasons': reasons,
    };
