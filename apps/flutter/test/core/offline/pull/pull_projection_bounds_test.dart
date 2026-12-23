// AC6 (bounds): the approval's row and byte bounds hold across pages, the
// reviewed device caps are never exceeded, and the preload write path obeys the
// same bounds and fence (FR-001, FR-016).
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_page.dart';
import 'package:brightpath/core/offline/pull/pull_projection.dart';
import 'package:brightpath/features/offline_preload/data/offline_preload_repository.dart';
import 'package:flutter_test/flutter_test.dart';

import 'projection_support.dart';
import 'pull_fakes.dart';

PullProjectionApproval _approval({
  int maxRows = 2,
  int maxBytes = 100000,
  List<String> tables = const ['students', 'classes'],
}) =>
    PullProjectionApproval(
      tables: {
        for (final table in tables)
          table: ApprovedPullTable(columns: const {'name'}, maxRows: maxRows),
      },
      maxBytes: maxBytes,
    );

Map<String, dynamic> _page(
  String cursor,
  Iterable<String> ids, {
  String name = 'n',
  List<String> gone = const [],
}) =>
    pack(
      rows: {
        'students': [
          for (final id in ids) {'id': id, 'name': name},
        ],
      },
      gone: {'students': gone},
      cursor: cursor,
    );

/// A descriptor row for the partition, so a lock has somewhere to be recorded.
Future<void> _describe(ProjectionHarness h) => h.descriptors.write(
      partition(),
      DatasetDescriptor.tryParse(
        descriptorJson(observedAt: DateTime.utc(2026)),
      )!,
      null,
    );

Future<String?> _lockReason(ProjectionHarness h) async =>
    (await h.descriptors.read(partition()))!.lockReason;

void main() {
  late ProjectionHarness h;

  Future<void> start(PullProjectionApproval approval) async {
    h = ProjectionHarness(approval: approval);
    addTearDown(h.db.close);
    await _describe(h);
  }

  test(
    'BP-OFFLINE-PULL-001 FR-016: a page that would pass the approved row bound '
    'applies nothing, keeps the cursor and locks the partition',
    () async {
      await start(_approval());
      h.serve(_page('c1.sig', ['a', 'b']));
      expect(await h.pull(), PullOutcome.applied);

      h.serve(_page('c2.sig', ['c']));
      expect(await h.pull(), PullOutcome.incomplete);
      expect((await h.stored()).keys.toSet(), {'students/a', 'students/b'});
      expect(await h.cursor(), 'c1.sig');
      expect(await _lockReason(h), reasonPageOverBound);
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016: a page that removes one row and adds one at '
    'the bound is applied',
    () async {
      await start(_approval());
      h.serve(_page('c1.sig', ['a', 'b']));
      expect(await h.pull(), PullOutcome.applied);

      h.serve(_page('c2.sig', ['c'], gone: ['a']));
      expect(await h.pull(), PullOutcome.applied);
      expect((await h.stored()).keys.toSet(), {'students/b', 'students/c'});
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016: a page that would pass the approved byte bound '
    'applies nothing and keeps the cursor',
    () async {
      // {"name":"..........."} is 21 bytes for a ten character name.
      await start(_approval(maxRows: 10, maxBytes: 50));
      h.serve(_page('c1.sig', ['a', 'b'], name: 'x' * 10));
      expect(await h.pull(), PullOutcome.applied);

      h.serve(_page('c2.sig', ['c'], name: 'x' * 10));
      expect(await h.pull(), PullOutcome.incomplete);
      expect((await h.stored()).length, 2);
      expect(await h.cursor(), 'c1.sig');
      expect(await _lockReason(h), reasonStorageBoundExceeded);
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016: an approval cannot raise a table above its '
    'reviewed device cap',
    () async {
      await start(_approval(maxRows: 100000, maxBytes: 1000000));
      final cap = pullRowBounds['classes']!;
      Map<String, dynamic> classes(String cursor, Iterable<String> ids) => pack(
            rows: {
              'classes': [
                for (final id in ids) {'id': id, 'name': 'n'},
              ],
            },
            cursor: cursor,
          );
      h.serve(classes('c1.sig', [for (var i = 0; i < cap; i++) 'k$i']));
      expect(await h.pull(), PullOutcome.applied);

      h.serve(classes('c2.sig', ['one-more']));
      expect(await h.pull(), PullOutcome.incomplete);
      expect((await h.stored()).length, cap);
    },
  );

  group('preload', () {
    const all = [
      'students',
      'classes',
      'subjects',
      'attendance',
      'messages',
    ];

    OfflinePreloadRepository repository({
      required List<Map<String, dynamic>> students,
      PullPageSink? through,
    }) =>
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
          sink: through ?? h.sink,
          fence: h.fence,
          profileEnabled: true,
        );

    Future<void> seed() async {
      await start(_approval(tables: all));
      h.serve(_page('c1.sig', ['old']));
      expect(await h.pull(), PullOutcome.applied);
    }

    test(
      'BP-OFFLINE-PRELOAD-001: a preload replaces the partition rows '
      'and drops the pull cursor that described the old ones',
      () async {
        await seed();
        final refused = await repository(
          students: [
            {'id': 'new', 'name': 'n', 'secret': 'no'},
          ],
        ).preload(partition());

        expect(refused, isNull);
        expect(await h.stored(), {'students/new': '{"name":"n"}'});
        expect(await h.checkpoints.read(partition()), isNull);
      },
    );

    test(
      'BP-OFFLINE-PRELOAD-001: a preload over the approved bound writes '
      'nothing and locks the partition',
      () async {
        await seed();
        final refused = await repository(
          students: [
            for (final id in ['p', 'q', 'r']) {'id': id, 'name': 'n'},
          ],
        ).preload(partition());

        expect(refused, reasonPageOverBound);
        expect((await h.stored()).keys, ['students/old']);
        expect(await h.cursor(), 'c1.sig');
        expect(await _lockReason(h), reasonPageOverBound);
      },
    );

    test(
      'BP-OFFLINE-PRELOAD-001: a preload row without an id is refused '
      'and keeps the stored copy',
      () async {
        await seed();
        final refused = await repository(
          students: [
            {'id': 'new', 'name': 'n'},
            {'name': 'nameless'},
          ],
        ).preload(partition());

        expect(refused, 'DESCRIPTOR_UNREADABLE');
        expect((await h.stored()).keys, ['students/old']);
        expect(await h.cursor(), 'c1.sig');
      },
    );

    test(
      'BP-OFFLINE-PRELOAD-001: a school switch while a preload page is '
      'being written writes nothing',
      () async {
        await seed();
        final refused = await repository(
          students: [
            {'id': 'late', 'name': 'n'},
          ],
          through: HookedSink(
            h.sink,
            afterUpsert: () => h.fence.activate(partition(school: 'school-2')),
          ),
        ).preload(partition());

        expect(refused, reasonPartitionFenced);
        expect((await h.stored()).keys, ['students/old']);
        expect(await h.cursor(), 'c1.sig');
      },
    );
  });
}
