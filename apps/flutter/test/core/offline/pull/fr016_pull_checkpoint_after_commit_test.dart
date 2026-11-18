// FR-016 (BP-OFFLINE-PULL-001): pages are bounded and the checkpoint advances
// only after the local commit; tombstones, duplicates, tamper and tenant switch
// never advance past unapplied data or cross partitions. Written, not run.
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pull_fakes.dart';

Map<String, dynamic> pack({
  List<Map<String, dynamic>> students = const [],
  List<String> gone = const [],
  String? cursor = 'c2.sig',
  bool partial = false,
}) =>
    {
      'success': true,
      'data': {
        'data': {'students': students},
        if (gone.isNotEmpty) 'deletes': {'students': gone},
        if (partial) 'partial': true,
        if (partial) 'failedTables': ['students'],
        if (!partial) 'cursor': cursor,
        if (!partial) 'lastSync': '2026-11-01T08:00:00.000Z',
      },
    };

void main() {
  late FakeWorld w;
  late PartitionFence fence;
  late List<Map<String, dynamic>> sent;
  late Future<Response<dynamic>> Function(String, dynamic) answer;

  OfflinePullClient client({FakeSink? sink, bool enabled = true}) =>
      OfflinePullClient(
        post: (path, {data}) {
          sent.add(Map.of(data as Map<String, dynamic>));
          return answer(path, data);
        },
        fence: fence,
        checkpoints: FakeCheckpoints(w),
        descriptors: FakeDescriptors(w),
        transactions: w,
        sink: sink ?? FakeSink(w),
        profileEnabled: enabled,
      );

  setUp(() {
    w = FakeWorld();
    fence = PartitionFence()..activate(partition());
    sent = [];
    answer = (p, _) async => ok(
          pack(
            students: [
              {'id': 's1'},
              {'id': 's2'},
            ],
          ),
          p,
        );
  });

  test('a full pull applies rows and then advances the checkpoint', () async {
    expect(
      await client().pullOnce(partition(), ['students']),
      PullOutcome.applied,
    );
    expect(sent.single.containsKey('cursor'), isFalse);
    expect(sent.single['school_id'], 'school-1');
    expect(w.checkpoints[partition().key]!.cursor, 'c2.sig');
    expect(w.rows[partition().key]!['students']!.keys, ['s1', 's2']);
  });

  test('the next pull sends the durable cursor and applies tombstones',
      () async {
    await client().pullOnce(partition(), ['students']);
    answer = (p, _) async => ok(
          pack(
            students: [
              {'id': 's2'},
            ],
            gone: [
              's1',
            ],
            cursor: 'c3.sig',
          ),
          p,
        );
    expect(
      await client().pullOnce(partition(), ['students']),
      PullOutcome.applied,
    );
    expect(sent.last['cursor'], 'c2.sig');
    expect(w.rows[partition().key]!['students']!.keys, ['s2']);
    expect(w.checkpoints[partition().key]!.cursor, 'c3.sig');
  });

  test('a duplicate page replays idempotently', () async {
    await client().pullOnce(partition(), ['students']);
    await client().pullOnce(partition(), ['students']);
    expect(w.rows[partition().key]!['students']!.length, 2);
  });

  test('a partial answer never advances the checkpoint', () async {
    answer = (p, _) async => ok(pack(partial: true), p);
    expect(
      await client().pullOnce(partition(), ['students']),
      PullOutcome.incomplete,
    );
    expect(w.checkpoints, isEmpty);
  });

  test('an over-bound page is refused without advancing', () async {
    answer = (p, _) async => ok(
          pack(
            students: [
              for (var i = 0; i < 1001; i++) {'id': 's$i'},
            ],
          ),
          p,
        );
    expect(
      await client().pullOnce(partition(), ['students']),
      PullOutcome.incomplete,
    );
    expect(w.checkpoints, isEmpty);
    expect(w.rows, isEmpty);
  });

  test('a table without a row bound or a supporting sink is never requested',
      () async {
    expect(
      await client().pullOnce(partition(), ['staff']),
      PullOutcome.refused,
    );
    expect(sent, isEmpty);
  });

  test('a disabled profile sends nothing', () async {
    expect(
      await client(enabled: false).pullOnce(partition(), ['students']),
      PullOutcome.disabled,
    );
    expect(sent, isEmpty);
  });

  test('a tenant switch keeps rows and tombstones in their own partition',
      () async {
    await client().pullOnce(partition(), ['students']);
    final other = partition(tenant: 'tenant-2');
    fence.activate(other);
    answer = (p, _) async => ok(pack(gone: ['s1'], cursor: 'x.sig'), p);
    await client().pullOnce(other, ['students']);
    expect(w.rows[partition().key]!['students']!.keys, contains('s1'));
    expect(sent.last.containsKey('cursor'), isFalse);
  });

  test('a revocation observed on pull locks and does not advance', () async {
    answer =
        (p, _) async => throw refusal(p, 403, 'SYNC.PRELOAD.SCOPE_REVOKED');
    expect(
      await client().pullOnce(partition(), ['students']),
      PullOutcome.locked,
    );
    expect(w.checkpoints, isEmpty);
  });
}
