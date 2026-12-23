// AC3: a tombstone or purge of one partition never reaches another. Each
// neighbour differs from the pulled partition in exactly one key part, so
// dropping that part from the key fails its test (FR-016, FR-017).
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:flutter_test/flutter_test.dart';

import 'projection_support.dart';
import 'pull_fakes.dart';

PullPartition _neighbour({int schemaVersion = 1}) => PullPartition(
      principalId: 'user-a',
      tenantId: 'tenant-1',
      schoolId: 'school-1',
      datasetId: 'staff_offline_preload',
      schemaVersion: schemaVersion,
      profile: 'teacher',
    );

void main() {
  final neighbours = <String, PullPartition>{
    'principal': partition(principal: 'user-b'),
    'tenant': partition(tenant: 'tenant-2'),
    'school': partition(school: 'school-2'),
    'dataset': partition(dataset: 'another_dataset'),
    'schema version': _neighbour(schemaVersion: 2),
    'role profile': partition(profile: 'admin'),
  };

  for (final MapEntry(key: part, value: other) in neighbours.entries) {
    test(
      'BP-OFFLINE-PULL-001 FR-016: a tombstone leaves a partition that differs '
      'only by $part untouched',
      () async {
        final h = ProjectionHarness();
        addTearDown(h.db.close);
        await h.sink.upsert(other.key, 'students', [
          {'id': 's1', 'first_name': 'Theirs'},
        ]);
        h.serve(
          pack(
            rows: {
              'students': [
                {'id': 's1', 'first_name': 'Mine'},
              ],
            },
            cursor: 'c1.sig',
          ),
        );
        expect(await h.pull(), PullOutcome.applied);
        h.serve(
          pack(
            gone: {
              'students': ['s1'],
            },
            cursor: 'c2.sig',
          ),
        );
        expect(await h.pull(), PullOutcome.applied);

        expect(await h.stored(), isEmpty);
        expect(
          await h.stored(other),
          {'students/s1': '{"first_name":"Theirs"}'},
        );
      },
    );
  }

  test(
    'BP-OFFLINE-PULL-001 FR-016: a tombstone removes the named table and row '
    'only',
    () async {
      final h = ProjectionHarness();
      addTearDown(h.db.close);
      final key = partition().key;
      await h.sink.upsert(key, 'students', [
        {'id': 'x', 'first_name': 'A'},
        {'id': 'y', 'first_name': 'B'},
      ]);
      await h.sink.upsert(key, 'classes', [
        {'id': 'x', 'name': 'One'},
      ]);

      await h.sink.tombstone(key, 'students', ['x']);

      expect((await h.stored()).keys.toSet(), {'students/y', 'classes/x'});
    },
  );
}
