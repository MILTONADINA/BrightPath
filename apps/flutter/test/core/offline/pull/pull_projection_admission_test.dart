// AC1: with no approval nothing is pulled or stored; with an approval only the
// named tables and columns are kept (FR-016, CLAUDE.md offline rule: only
// explicitly approved data).
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/pull/offline_profile_gate.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_projection.dart';
import 'package:brightpath/features/offline_preload/providers/offline_preload_providers.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import 'projection_support.dart';
import 'pull_fakes.dart';

/// Counts every POST; answering one at all would already be a defect.
class _CountingApi extends ApiClient {
  _CountingApi() : super(storage: FakeSecureStorage());
  int posts = 0;
  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) {
    posts++;
    throw StateError('a refused pull must not reach HTTP');
  }
}

void main() {
  test(
    'BP-OFFLINE-PULL-001 FR-016: with no approval the production providers '
    'refuse a pull before any request and write nothing',
    () async {
      TestWidgetsFlutterBinding.ensureInitialized();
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

      expect(container.read(pullPageSinkProvider).supportedTables, isEmpty);
      for (final table in ['students', 'classes', 'subjects']) {
        expect(
          await container
              .read(offlinePullClientProvider)
              .pullOnce(partition(), [table]),
          PullOutcome.refused,
          reason: table,
        );
      }
      expect(api.posts, 0);
      expect(await db.select(db.pulledRows).get(), isEmpty);
      expect(await db.select(db.syncPullCheckpoints).get(), isEmpty);
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016: a pulled row is stored with the approved '
    'columns only',
    () async {
      final h = ProjectionHarness();
      addTearDown(h.db.close);
      h.serve(
        pack(
          rows: {
            'students': [
              {
                'id': 's1',
                'first_name': 'Amina',
                'national_id': 'NID-SECRET',
                'guardian': {'phone': '+254700000000'},
              },
            ],
          },
          cursor: 'c1.sig',
        ),
      );

      expect(await h.pull(), PullOutcome.applied);
      expect(await h.stored(), {'students/s1': '{"first_name":"Amina"}'});
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016: a table the approval does not name, or names '
    'without columns or bounds, is refused before any request',
    () async {
      const partial = PullProjectionApproval(
        tables: {
          'students': ApprovedPullTable(columns: {}, maxRows: 10),
          'classes': ApprovedPullTable(columns: {'name'}, maxRows: 0),
        },
        maxBytes: 1000,
      );
      const noByteBound = PullProjectionApproval(
        tables: {
          'students': ApprovedPullTable(columns: {'first_name'}, maxRows: 10),
        },
        maxBytes: 0,
      );
      for (final (approval, table) in [
        (partial, 'students'),
        (partial, 'classes'),
        (testApproval, 'subjects'),
        (noByteBound, 'students'),
      ]) {
        final h = ProjectionHarness(approval: approval);
        h.serve(pack(cursor: 'c1.sig'));
        expect(await h.pull(tables: [table]), PullOutcome.refused);
        expect(h.sent, isEmpty, reason: table);
        await expectLater(
          h.sink.upsert(partition().key, table, [
            {'id': 'x'},
          ]),
          throwsUnsupportedError,
        );
        await expectLater(
          h.sink.tombstone(partition().key, table, ['x']),
          throwsUnsupportedError,
        );
        expect(await h.totalRows(), 0);
        await h.db.close();
      }
    },
  );
}
