// FR-017 (BP-OFFLINE-PULL-001): a crash halfway through a tombstone page keeps
// the old durable cursor; another school's cursor and a retention gap demand a
// bounded full resync; a principal/school switch mid-pull fences the old
// partition. Written, not run (owner order 2026-11-10).
import 'dart:async';

import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pull_fakes.dart';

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
  late FakeWorld w;
  late PartitionFence fence;
  late List<Map<String, dynamic>> sent;
  late Future<Response<dynamic>> Function(String) answer;

  OfflinePullClient client(FakeSink sink) => OfflinePullClient(
        post: (path, {data}) {
          sent.add(Map.of(data as Map<String, dynamic>));
          return answer(path);
        },
        fence: fence,
        checkpoints: FakeCheckpoints(w),
        descriptors: FakeDescriptors(w),
        transactions: w,
        sink: sink,
        profileEnabled: true,
      );

  setUp(() async {
    w = FakeWorld();
    fence = PartitionFence()..activate(partition());
    sent = [];
    answer = (p) async => ok(pack(['a', 'b', 'c'], [], 'c1.sig'), p);
    await client(FakeSink(w)).pullOnce(partition(), ['students']);
  });

  test('a crash halfway through a tombstone page keeps the old cursor',
      () async {
    // Equal-timestamp tombstone page: one upsert, two tombstones.
    answer = (p) async => ok(pack(['d'], ['a', 'b'], 'c2.sig'), p);
    await expectLater(
      client(FakeSink(w, crashAfter: 2)).pullOnce(partition(), ['students']),
      throwsA(isA<StateError>()),
    );
    expect(w.checkpoints[partition().key]!.cursor, 'c1.sig');
    expect(w.rows[partition().key]!['students']!.keys, ['a', 'b', 'c']);

    // Restart replays the same page safely from the old cursor.
    expect(
      await client(FakeSink(w)).pullOnce(partition(), ['students']),
      PullOutcome.applied,
    );
    expect(sent.last['cursor'], 'c1.sig');
    expect(w.rows[partition().key]!['students']!.keys, ['c', 'd']);
    expect(w.checkpoints[partition().key]!.cursor, 'c2.sig');
  });

  test('another school cursor denial demands a bounded full resync', () async {
    answer = (p) async =>
        throw refusal(p, 403, 'SYNC.CURSOR.PARTITION', {'resync': 'FULL'});
    expect(
      await client(FakeSink(w)).pullOnce(partition(), ['students']),
      PullOutcome.fullResyncRequired,
    );
    final cp = w.checkpoints[partition().key]!;
    expect(cp.cursor, isNull);
    expect(cp.resyncRequired, isTrue);

    answer = (p) async => ok(pack(['z'], [], 'fresh.sig'), p);
    expect(
      await client(FakeSink(w)).pullOnce(partition(), ['students']),
      PullOutcome.applied,
    );
    expect(sent.last.containsKey('cursor'), isFalse);
    // Bootstrap replaced the partition: nothing silently survives the gap.
    expect(w.rows[partition().key]!['students']!.keys, ['z']);
    expect(w.checkpoints[partition().key]!.resyncRequired, isFalse);
  });

  test('a retention gap demands a full resync, never a silent skip', () async {
    answer = (p) async => throw refusal(
          p,
          409,
          'SYNC.CURSOR.RESYNC_REQUIRED',
          {'resync': 'FULL'},
        );
    expect(
      await client(FakeSink(w)).pullOnce(partition(), ['students']),
      PullOutcome.fullResyncRequired,
    );
    expect(w.checkpoints[partition().key]!.cursor, isNull);
  });

  test('a school switch mid-pull fences the old partition', () async {
    final gate = Completer<Response<dynamic>>();
    answer = (p) => gate.future;
    final pending = client(FakeSink(w)).pullOnce(partition(), ['students']);
    fence.activate(partition(school: 'school-2'));
    gate.complete(ok(pack(['x'], ['a'], 'c9.sig'), '/sync/offline-pack'));
    expect(await pending, PullOutcome.fenced);
    expect(w.checkpoints[partition().key]!.cursor, 'c1.sig');
    expect(w.rows[partition().key]!['students']!.keys, ['a', 'b', 'c']);
  });

  test('a fenced partition cannot start a pull', () async {
    fence.activate(partition(principal: 'user-b'));
    expect(
      await client(FakeSink(w)).pullOnce(partition(), ['students']),
      PullOutcome.fenced,
    );
  });
}
