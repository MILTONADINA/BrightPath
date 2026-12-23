// FR-030: what a device may keep of pulled and preloaded rows, proven through
// both write paths over the real client, repository, sink and SQLite store.
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/offline_profile_gate.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_projection.dart';
import 'package:brightpath/features/offline_preload/data/offline_preload_repository.dart';
import 'package:brightpath/features/offline_preload/providers/offline_preload_providers.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import 'projection_support.dart';
import 'pull_fakes.dart';

/// Counts every request; with no approval none may be made.
class _CountingApi extends ApiClient {
  _CountingApi() : super(storage: FakeSecureStorage());
  int requests = 0;
  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) {
    requests++;
    throw StateError('no request is allowed without an approval');
  }

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
  }) {
    requests++;
    throw StateError('no request is allowed without an approval');
  }
}

/// A TEST approval of every preload collection; the values are made up.
final _approval = PullProjectionApproval(
  tables: {
    for (final table in [
      'students',
      'classes',
      'subjects',
      'attendance',
      'messages',
    ])
      table: const ApprovedPullTable(columns: {'name'}, maxRows: 2),
  },
  maxBytes: 60,
);

Map<String, dynamic> _row(String id, [String name = 'n']) =>
    {'id': id, 'name': name, 'secret': 'never stored'};

OfflinePreloadRepository _preload(
  ProjectionHarness h,
  List<Map<String, dynamic>> students,
) =>
    OfflinePreloadRepository(
      get: (path, {queryParameters}) async => ok(
        {
          'success': true,
          'data': {
            'dataset': descriptorJson(observedAt: DateTime.utc(2026)),
            'collections': {'students': students},
            'next_cursor': null,
          },
        },
        path,
      ),
      descriptors: h.descriptors,
      leases: LeaseHolder(
        store: h.descriptors,
        post: (path, {data, options}) async => ok(null, path),
        fence: h.fence,
        profileEnabled: true,
        monotonic: FakeMonotonic(),
      ),
      transactions: h.transactions,
      sink: h.sink,
      fence: h.fence,
      profileEnabled: true,
    );

void main() {
  test(
    'BP-OFFLINE-PULL-001 BP-OFFLINE-PRELOAD-001 FR-030: a pulled or preloaded '
    'row is stored only for an approved table, with only its approved columns, '
    'within approved row and byte bounds, and with no approval nothing is '
    'stored and no pull is sent',
    () async {
      TestWidgetsFlutterBinding.ensureInitialized();

      // No approval: the production providers send nothing and store nothing.
      final db = AppDatabase(NativeDatabase.memory());
      final api = _CountingApi();
      final container = ProviderContainer(
        overrides: [
          appDatabaseProvider.overrideWithValue(db),
          apiClientProvider.overrideWithValue(api),
          offlineProfileGateProvider.overrideWithValue(true),
        ],
      );
      addTearDown(() async {
        container.dispose();
        await db.close();
      });
      container.read(partitionFenceProvider).activate(partition());
      expect(
        await container
            .read(offlinePullClientProvider)
            .pullOnce(partition(), ['students']),
        PullOutcome.refused,
      );
      expect(
        await container
            .read(offlinePreloadRepositoryProvider)
            .preload(partition()),
        reasonLocalStoreUnavailable,
      );
      expect(api.requests, 0);
      expect(await db.select(db.pulledRows).get(), isEmpty);

      // An unapproved table: not requested, not stored.
      final narrow = ProjectionHarness();
      addTearDown(narrow.db.close);
      expect(await narrow.pull(tables: ['subjects']), PullOutcome.refused);
      expect(narrow.sent, isEmpty);
      await expectLater(
        narrow.sink.upsert(partition().key, 'subjects', [_row('x')]),
        throwsUnsupportedError,
      );
      expect(await narrow.totalRows(), 0);

      // Pulled rows: approved columns, then the row bound.
      final h = ProjectionHarness(approval: _approval);
      addTearDown(h.db.close);
      Map<String, dynamic> page(String cursor, List<Map<String, dynamic>> r) =>
          pack(rows: {'students': r}, cursor: cursor);
      h.serve(page('c1.sig', [_row('a')]));
      expect(await h.pull(tables: ['students']), PullOutcome.applied);
      expect(await h.stored(), {'students/a': '{"name":"n"}'});
      h.serve(page('c2.sig', [_row('b'), _row('c')]));
      expect(await h.pull(tables: ['students']), PullOutcome.incomplete);
      expect((await h.stored()).keys, ['students/a']);

      // Preloaded rows: approved columns, then both bounds.
      expect(await _preload(h, [_row('p')]).preload(partition()), isNull);
      expect(await h.stored(), {'students/p': '{"name":"n"}'});
      expect(
        await _preload(h, [_row('q'), _row('r'), _row('s')])
            .preload(partition()),
        reasonPageOverBound,
      );
      expect(
        await _preload(h, [_row('q', 'x' * 30), _row('r', 'x' * 30)])
            .preload(partition()),
        reasonStorageBoundExceeded,
      );
      expect((await h.stored()).keys, ['students/p']);

      // Pulled rows: the byte bound.
      final bytes = ProjectionHarness(approval: _approval);
      addTearDown(bytes.db.close);
      bytes.serve(
        page('b1.sig', [_row('q', 'x' * 30), _row('r', 'x' * 30)]),
      );
      expect(await bytes.pull(tables: ['students']), PullOutcome.incomplete);
      expect(await bytes.totalRows(), 0);
    },
  );
}
