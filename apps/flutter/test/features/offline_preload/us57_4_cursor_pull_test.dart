// US-57.4: pull bounded cursor pages and checkpoint only after commit.
// Replay another school's cursor across a retention gap and kill the app
// mid-tombstone page: the cursor is denied, a bounded full resync is demanded,
// the old checkpoint survives and the restart replays safely.
// Written, not run (owner order 2026-11-10).
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/pull/pull_fakes.dart';

Map<String, dynamic> pack(List<String> ids, List<String> gone, String cursor) =>
    {
      'success': true,
      'data': {
        'data': {
          'students': [
            for (final id in ids) {'id': id},
          ],
        },
        'deletes': {'students': gone},
        'cursor': cursor,
      },
    };

void main() {
  test('independent test: denial, full resync, crash, safe replay', () async {
    final w = FakeWorld();
    final fence = PartitionFence();
    final schoolA = partition(school: 'school-a');
    final schoolB = partition(school: 'school-b');
    final sent = <Map<String, dynamic>>[];
    late Future<Response<dynamic>> Function(Map<String, dynamic>) answer;

    OfflinePullClient client(FakeSink sink) => OfflinePullClient(
          post: (path, {data}) {
            final body = Map<String, dynamic>.of(data as Map<String, dynamic>);
            sent.add(body);
            return answer(body);
          },
          fence: fence,
          checkpoints: FakeCheckpoints(w),
          descriptors: FakeDescriptors(w),
          transactions: w,
          sink: sink,
          profileEnabled: true,
        );

    Future<void> activate(PullPartition next) => switchActivePartition(
          fence: fence,
          next: next,
          checkpoints: FakeCheckpoints(w),
          descriptors: FakeDescriptors(w),
          sink: FakeSink(w),
          transactions: w,
        );

    // School A bootstraps.
    await activate(schoolA);
    answer = (_) async => ok(pack(['a1', 'a2'], [], 'curA.sig'), '/p');
    expect(
      await client(FakeSink(w)).pullOnce(schoolA, ['students']),
      PullOutcome.applied,
    );

    // Switch to school B: A is fenced; B starts with no cursor (A's cursor is
    // never sent for B), and the server denies a replayed foreign cursor.
    await activate(schoolB);
    answer = (body) async => body.containsKey('cursor')
        ? throw refusal('/p', 403, 'SYNC.CURSOR.PARTITION', {'resync': 'FULL'})
        : ok(pack(['b1', 'b2', 'b3'], [], 'curB1.sig'), '/p');
    expect(
      await client(FakeSink(w)).pullOnce(schoolB, ['students']),
      PullOutcome.applied,
    );
    expect(sent.last.containsKey('cursor'), isFalse);
    expect(sent.last['school_id'], 'school-b');
    expect(w.rows[schoolA.key]!['students']!.keys, ['a1', 'a2']);
    expect(
      await client(FakeSink(w)).pullOnce(schoolA, ['students']),
      PullOutcome.fenced,
    );

    // Retention gap on B demands a bounded full resync.
    answer = (_) async => throw refusal(
          '/p',
          409,
          'SYNC.CURSOR.RESYNC_REQUIRED',
          {'resync': 'FULL'},
        );
    expect(
      await client(FakeSink(w)).pullOnce(schoolB, ['students']),
      PullOutcome.fullResyncRequired,
    );
    answer = (_) async => ok(pack(['b1', 'b2', 'b3'], [], 'curB2.sig'), '/p');
    expect(
      await client(FakeSink(w)).pullOnce(schoolB, ['students']),
      PullOutcome.applied,
    );
    expect(sent.last.containsKey('cursor'), isFalse);

    // Kill mid-tombstone page: the old checkpoint survives.
    answer = (_) async => ok(pack([], ['b1', 'b2', 'b3'], 'curB3.sig'), '/p');
    await expectLater(
      client(FakeSink(w, crashAfter: 1)).pullOnce(schoolB, ['students']),
      throwsA(isA<StateError>()),
    );
    expect(w.checkpoints[schoolB.key]!.cursor, 'curB2.sig');
    expect(w.rows[schoolB.key]!['students']!.length, 3);

    // Restart replays safely.
    expect(
      await client(FakeSink(w)).pullOnce(schoolB, ['students']),
      PullOutcome.applied,
    );
    expect(sent.last['cursor'], 'curB2.sig');
    expect(w.rows[schoolB.key]!['students'], isEmpty);
    expect(w.checkpoints[schoolB.key]!.cursor, 'curB3.sig');
  });
}
