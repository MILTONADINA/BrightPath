// AC5: a retention gap or cursor refusal purges that partition only and marks a
// full resync; a switch during a pull writes nothing into either partition; an
// owner change leaves no earlier owner's row behind (FR-017, FR-003).
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:flutter_test/flutter_test.dart';

import 'projection_support.dart';
import 'pull_fakes.dart';

Map<String, dynamic> _page(String id, String cursor) => pack(
      rows: {
        'students': [
          {'id': id, 'first_name': 'A'},
        ],
      },
      cursor: cursor,
    );

void main() {
  late ProjectionHarness h;
  final other = partition(school: 'school-2');

  setUp(() async {
    h = ProjectionHarness()..serve(_page('s1', 'c1.sig'));
    expect(await h.pull(), PullOutcome.applied);
    await h.sink.upsert(other.key, 'students', [
      {'id': 's9', 'first_name': 'Other'},
    ]);
    await h.checkpoints.advance(other, 'other.sig');
  });
  tearDown(() => h.db.close());

  for (final (status, code) in [
    (409, 'SYNC.CURSOR.RESYNC_REQUIRED'),
    (403, 'SYNC.CURSOR.PARTITION'),
  ]) {
    test(
      'BP-OFFLINE-PULL-001:$code purges this partition only, marks a '
      'full resync and the next pull bootstraps',
      () async {
        h.answer =
            (p) async => throw refusal(p, status, code, {'resync': 'FULL'});
        expect(await h.pull(), PullOutcome.fullResyncRequired);
        expect(await h.stored(), isEmpty);
        expect((await h.checkpoints.read(partition()))!.resyncRequired, isTrue);
        expect(await h.cursor(), isNull);
        expect((await h.stored(other)).keys, ['students/s9']);
        expect(await h.cursor(other), 'other.sig');

        h.serve(_page('s2', 'fresh.sig'));
        expect(await h.pull(), PullOutcome.applied);
        expect(h.sent.last.containsKey('cursor'), isFalse);
        expect((await h.stored()).keys, ['students/s2']);
      },
    );
  }

  final switches = <String, PullPartition>{
    'principal': partition(principal: 'user-b'),
    'school': other,
  };
  for (final MapEntry(key: what, value: next) in switches.entries) {
    test(
      'BP-OFFLINE-PULL-001:a $what switch while the page is being '
      'written writes nothing into either partition',
      () async {
        final rows = await h.stored();
        final theirs = await h.stored(next);
        final theirCursor = await h.cursor(next);
        h.serve(_page('late', 'c2.sig'));
        final hooked = HookedSink(
          h.sink,
          afterUpsert: () => h.fence.activate(next),
        );

        expect(await h.pull(through: hooked), PullOutcome.fenced);
        expect(await h.stored(), rows);
        expect(await h.cursor(), 'c1.sig');
        expect(await h.stored(next), theirs);
        expect(await h.cursor(next), theirCursor);
      },
    );
  }

  test(
    'BP-OFFLINE-PULL-001:a switch while a resync purge is running '
    'leaves the old partition as it was',
    () async {
      h.answer = (p) async => throw refusal(
            p,
            409,
            'SYNC.CURSOR.RESYNC_REQUIRED',
            {'resync': 'FULL'},
          );
      final hooked = HookedSink(
        h.sink,
        afterPurge: () => h.fence.activate(other),
      );

      expect(await h.pull(through: hooked), PullOutcome.fenced);
      expect((await h.stored()).keys, ['students/s1']);
      expect(await h.cursor(), 'c1.sig');
    },
  );

  test(
    'BP-OFFLINE-PULL-001:a revocation locks the partition, applies '
    'nothing and sends no further pull',
    () async {
      await h.db.customStatement(
        'INSERT INTO offline_dataset_descriptors (partition_key, principal_id, '
        'tenant_id, school_id, dataset_id, schema_version, descriptor_json, '
        "updated_at) VALUES (?, 'user-a', 'tenant-1', 'school-1', "
        "'staff_offline_preload', 1, '{}', 0)",
        [partition().key],
      );
      h.answer = (p) async => throw refusal(p, 403, 'SYNC.LEASE.REVOKED');

      expect(await h.pull(), PullOutcome.locked);
      expect((await h.stored()).keys, ['students/s1']);
      expect(await h.cursor(), 'c1.sig');
      final requests = h.sent.length;
      expect(await h.pull(), PullOutcome.locked);
      expect(h.sent.length, requests);
    },
  );

  Future<void> switchTo(PullPartition? next) => switchActivePartition(
        fence: h.fence,
        next: next,
        checkpoints: h.checkpoints,
        descriptors: h.descriptors,
        sink: h.sink,
        transactions: h.transactions,
      );

  test(
    'BP-OFFLINE-PULL-001:an owner change removes every row of the '
    'earlier owner, also of a school left behind by a school switch',
    () async {
      await switchTo(other);
      // A school switch keeps both partitions' rows, each under its own key.
      expect(await h.totalRows(), 2);
      final incoming = partition(principal: 'user-b');
      await h.sink.upsert(incoming.key, 'students', [
        {'id': 'kept', 'first_name': 'B'},
      ]);

      await switchTo(incoming);

      expect(await h.stored(), isEmpty);
      expect(await h.stored(other), isEmpty);
      expect((await h.stored(incoming)).keys, ['students/kept']);
    },
  );

  test(
    'BP-OFFLINE-PULL-001: the same person in another tenant keeps none of the '
    'first tenant rows',
    () async {
      final elsewhere = partition(tenant: 'tenant-2');
      await h.sink.upsert(elsewhere.key, 'students', [
        {'id': 'theirs', 'first_name': 'B'},
      ]);

      await switchTo(elsewhere);

      expect(await h.stored(), isEmpty);
      expect(await h.stored(other), isEmpty);
      expect((await h.stored(elsewhere)).keys, ['students/theirs']);
      expect(await h.totalRows(), 1);
    },
  );

  test(
    'BP-OFFLINE-PULL-001:losing the session purges the active '
    'partition rows and keeps only a resync mark',
    () async {
      await switchTo(null);
      expect(await h.stored(), isEmpty);
      expect((await h.checkpoints.read(partition()))!.resyncRequired, isTrue);
      expect(await h.cursor(), isNull);
    },
  );

  test(
    'BP-OFFLINE-PULL-001:a first activation removes rows another owner '
    'left on the device',
    () async {
      // As after a restart: the new process has no previous partition.
      final fresh = PartitionFence();
      await switchActivePartition(
        fence: fresh,
        next: partition(principal: 'user-b'),
        checkpoints: h.checkpoints,
        descriptors: h.descriptors,
        sink: h.sink,
        transactions: h.transactions,
      );
      expect(await h.totalRows(), 0);
    },
  );
}
