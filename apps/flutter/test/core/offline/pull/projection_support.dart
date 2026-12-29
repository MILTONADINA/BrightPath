import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/pull/drift_pull_page_sink.dart';
import 'package:brightpath/core/offline/pull/drift_pull_stores.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_page.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_projection.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:brightpath/features/offline_preload/data/offline_preload_repository.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';

import 'pull_fakes.dart';

/// A TEST approval. Production has none: the columns and bounds here are made
/// up to drive the mechanism and are not a proposal.
const testApproval = PullProjectionApproval(
  tables: {
    'students': ApprovedPullTable(
      columns: {'first_name', 'updated_at'},
      maxRows: 10,
    ),
    'classes': ApprovedPullTable(columns: {'name'}, maxRows: 10),
  },
  maxBytes: 100000,
);

/// One POST /sync/offline-pack answer in the server's envelope.
Map<String, dynamic> pack({
  Map<String, List<Map<String, dynamic>>> rows = const {},
  Map<String, List<String>> gone = const {},
  required String cursor,
}) =>
    {
      'success': true,
      'data': {'data': rows, 'deletes': gone, 'cursor': cursor},
    };

/// One preload page answer in the server's envelope.
Map<String, dynamic> preloadBody(List<String> students, {String? next}) => {
      'success': true,
      'data': {
        'dataset': descriptorJson(observedAt: DateTime.utc(2026)),
        'collections': {
          'students': [
            for (final id in students) {'id': id, 'first_name': 'A'},
          ],
        },
        'next_cursor': next,
      },
    };

/// The production client, Drift stores and Drift sink over one real SQLite
/// database. Only the HTTP answer is faked.
class ProjectionHarness {
  ProjectionHarness({
    AppDatabase? database,
    this.approval = testApproval,
  }) : db = database ?? AppDatabase(NativeDatabase.memory()) {
    fence.activate(partition());
  }

  final AppDatabase db;
  final PullProjectionApproval approval;
  final fence = PartitionFence();
  final sent = <Map<String, dynamic>>[];
  late Future<Response<dynamic>> Function(String path) answer;

  late final DriftPullPageSink sink = DriftPullPageSink(db, approval);
  late final checkpoints = DriftPullCheckpointStore(db);
  late final descriptors = DriftDatasetDescriptorStore(db);
  late final transactions = DriftTransactionRunner(db);

  void serve(Map<String, dynamic> body) =>
      answer = (path) async => ok(body, path);

  OfflinePullClient client({PullPageSink? through}) => OfflinePullClient(
        post: (path, {data}) {
          sent.add(Map.of(data as Map<String, dynamic>));
          return answer(path);
        },
        fence: fence,
        checkpoints: checkpoints,
        descriptors: descriptors,
        transactions: transactions,
        sink: through ?? sink,
        profileEnabled: true,
      );

  Future<PullOutcome> pull({
    PullPartition? at,
    List<String> tables = const ['classes', 'students'],
    PullPageSink? through,
  }) =>
      client(through: through).pullOnce(at ?? partition(), tables);

  /// The preload repository over the same stores; [get] is the server.
  OfflinePreloadRepository preloader(
    Future<Response<dynamic>> Function(String path) get, {
    LocalTransactionRunner? through,
  }) =>
      OfflinePreloadRepository(
        get: (path, {queryParameters}) => get(path),
        descriptors: descriptors,
        leases: LeaseHolder(
          store: descriptors,
          post: (path, {data, options}) async => ok(null, path),
          fence: fence,
          profileEnabled: true,
          monotonic: FakeMonotonic(),
        ),
        transactions: through ?? transactions,
        sink: sink,
        fence: fence,
        profileEnabled: true,
      );

  Future<String?> lockReason([PullPartition? at]) async =>
      (await descriptors.read(at ?? partition()))?.lockReason;

  Future<String?> cursor([PullPartition? at]) async =>
      (await checkpoints.read(at ?? partition()))?.cursor;

  /// Stored rows of one partition as `table/id` -> stored JSON text.
  Future<Map<String, String>> stored([PullPartition? at]) async {
    final rows = await (db.select(db.pulledRows)
          ..where((t) => t.partitionKey.equals((at ?? partition()).key)))
        .get();
    return {for (final r in rows) '${r.sourceTable}/${r.rowId}': r.data};
  }

  Future<int> totalRows() async =>
      (await db.select(db.pulledRows).get()).length;

  /// Makes SQLite itself fail a statement, as a crash or a full disk would.
  Future<void> failOn(String event, String table, [String? when]) =>
      db.customStatement(
        'CREATE TRIGGER simulated_failure BEFORE $event ON $table '
        '${when == null ? '' : 'WHEN $when '}'
        "BEGIN SELECT RAISE(ABORT, 'simulated failure'); END",
      );
}

/// Delegates to the real sink and runs [afterUpsert] / [afterPurge] between
/// two statements of the caller's transaction.
class HookedSink implements PullPageSink {
  HookedSink(this.inner, {this.afterUpsert, this.afterPurge});
  final PullPageSink inner;
  final void Function()? afterUpsert;
  final void Function()? afterPurge;

  @override
  Set<String> get supportedTables => inner.supportedTables;
  @override
  Future<void> purgePartition(String key) async {
    await inner.purgePartition(key);
    afterPurge?.call();
  }

  @override
  Future<void> purgeOtherOwners(PullPartition keep) =>
      inner.purgeOtherOwners(keep);
  @override
  Future<void> upsert(
    String key,
    String table,
    List<Map<String, dynamic>> rows,
  ) async {
    await inner.upsert(key, table, rows);
    afterUpsert?.call();
  }

  @override
  Future<void> tombstone(String key, String table, List<String> ids) =>
      inner.tombstone(key, table, ids);
  @override
  Future<void> enforceBounds(String key) => inner.enforceBounds(key);
}
