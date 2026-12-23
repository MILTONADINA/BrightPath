import 'dart:async';
import 'dart:io';

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:dio/dio.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/core/offline/pull/drift_pull_stores.dart';
import 'package:brightpath/core/offline/pull/offline_profile_gate.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_page.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_sync.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/pull/projection_support.dart';
import '../core/offline/pull/pull_fakes.dart';
import '../features/timetable/current_view_fakes.dart';

const _partition = PullPartition(
  principalId: 'teacher',
  tenantId: 'tenant',
  schoolId: 'school',
  datasetId: 'students',
  schemaVersion: 1,
  profile: 'teacher',
);

Map<String, dynamic> _student(String id, {String name = 'A'}) =>
    {'id': id, 'first_name': name, 'updated_at': '2026-01-01T00:00:00Z'};

Map<String, dynamic> _students(
  List<String> ids,
  String cursor, {
  List<String> gone = const [],
}) =>
    pack(
      rows: {
        'students': [for (final id in ids) _student(id)],
      },
      gone: {'students': gone},
      cursor: cursor,
    );

/// Starts a pull and returns once its request is out, holding the answer.
Future<
    ({
      Future<PullOutcome> outcome,
      void Function(Map<String, dynamic> body) answer,
    })> _heldPull(ProjectionHarness h) async {
  final asked = Completer<void>();
  final reply = Completer<Response<dynamic>>();
  h.answer = (path) {
    asked.complete();
    return reply.future;
  };
  final outcome = h.pull();
  await asked.future;
  return (
    outcome: outcome,
    answer: (Map<String, dynamic> body) =>
        reply.complete(ok(body, '/sync/offline-pack')),
  );
}

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  test(
    'BP-OFFLINE-FOREGROUND-RECOVERY-001 FR-015 NOT_PROVEN (requires physical low-end device process kill with battery or data saver)',
    () {
      expect(kNativeOfflineProfileEnabled, isFalse);
      const gate = IntentReleaseGate.disabled();
      expect(gate.anyAdmitted, isFalse);
      for (final operation in IntentOperationId.values) {
        expect(gate.admits(operation), isFalse);
      }
    },
  );

  // FR-016 and FR-017, the device half: the production client, Drift stores and
  // Drift sink over real SQLite under a test approval, with only the server
  // answer faked. That the server binds, denies and demands the resync is
  // proven in backend/src/sync (the FR-016 and FR-017 titles there).
  test(
    'BP-OFFLINE-PULL-001 FR-016: a pull page is bounded, authorized and '
    'ordered, its cursor stays with its principal, tenant, school, dataset and '
    'schema, the checkpoint advances only after local commit, and tombstone, '
    'duplicate, crash, refused cursor, retention gap, tenant switch and '
    'revocation never advance past unapplied data or cross partitions',
    () async {
      final h = ProjectionHarness(database: db);
      Future<void> expectAt(String? cursor, Set<String> ids) async {
        expect(await h.cursor(), cursor);
        expect(
          (await h.stored()).keys.toSet(),
          {for (final id in ids) 'students/$id'},
        );
      }

      h.serve(_students(['a', 'b'], 'c1.sig'));
      expect(await h.pull(), PullOutcome.applied);
      await expectAt('c1.sig', {'a', 'b'});

      // A partition differing in any one bound part starts with no cursor.
      final neighbours = [
        partition(principal: 'user-b'),
        partition(tenant: 'tenant-2'),
        partition(school: 'school-2'),
        partition(dataset: 'another_dataset'),
        const PullPartition(
          principalId: 'user-a',
          tenantId: 'tenant-1',
          schoolId: 'school-1',
          datasetId: 'staff_offline_preload',
          schemaVersion: 2,
          profile: 'teacher',
        ),
      ];
      for (final neighbour in neighbours) {
        h.fence.activate(neighbour);
        h.serve(_students(['a'], 'n.sig'));
        expect(await h.pull(at: neighbour), PullOutcome.applied);
        expect(h.sent.last.containsKey('cursor'), isFalse);
      }
      h.fence.activate(partition());

      // Tombstone: this partition's row only.
      h.serve(_students(['c'], 'c2.sig', gone: ['a']));
      expect(await h.pull(), PullOutcome.applied);
      expect(h.sent.last['cursor'], 'c1.sig');
      await expectAt('c2.sig', {'b', 'c'});
      for (final neighbour in neighbours) {
        expect((await h.stored(neighbour)).keys, ['students/a']);
      }

      // Duplicate.
      expect(await h.pull(), PullOutcome.applied);
      await expectAt('c2.sig', {'b', 'c'});

      // Bounded: a page over its bound applies nothing.
      h.serve(
        _students(
          ['over'],
          'big.sig',
          gone: [for (var i = 0; i <= pullTombstoneBound; i++) 'g$i'],
        ),
      );
      expect(await h.pull(), PullOutcome.incomplete);
      await expectAt('c2.sig', {'b', 'c'});

      // Crash: a statement fails after the new row was written.
      await h.failOn('DELETE', 'pulled_rows', "OLD.row_id = 'b'");
      h.serve(_students(['d'], 'c3.sig', gone: ['b']));
      await expectLater(h.pull(), throwsA(anything));
      await expectAt('c2.sig', {'b', 'c'});
      await db.customStatement('DROP TRIGGER simulated_failure');

      // Order: an answer overtaken by a newer pull is dropped.
      final older = await _heldPull(h);
      h.serve(_students(['e'], 'c4.sig'));
      expect(await h.pull(), PullOutcome.applied);
      older.answer(_students(['late'], 'c3.sig'));
      expect(await older.outcome, PullOutcome.incomplete);
      await expectAt('c4.sig', {'b', 'c', 'e'});

      // Retention gap seen while another answer travels: the resync survives.
      final stale = await _heldPull(h);
      h.answer = (p) async => throw refusal(
            p,
            409,
            'SYNC.CURSOR.RESYNC_REQUIRED',
            {'resync': 'FULL'},
          );
      expect(await h.pull(), PullOutcome.fullResyncRequired);
      stale.answer(_students(['late'], 'c5.sig'));
      expect(await stale.outcome, PullOutcome.incomplete);
      await expectAt(null, {});
      expect((await h.checkpoints.read(partition()))!.resyncRequired, isTrue);

      // A refused (tampered) cursor: purge, then bootstrap without it.
      await h.checkpoints.advance(partition(), 'tampered.sig');
      expect(await h.pull(), PullOutcome.fullResyncRequired);
      expect(h.sent.last['cursor'], 'tampered.sig');
      h.serve(_students(['f'], 'c6.sig'));
      expect(await h.pull(), PullOutcome.applied);
      expect(h.sent.last.containsKey('cursor'), isFalse);
      await expectAt('c6.sig', {'f'});

      // Tenant switch mid-pull, through the real switch: the first tenant's
      // copy goes and the late answer writes nothing on either side.
      Future<void> switchTo(PullPartition next) => switchActivePartition(
            fence: h.fence,
            next: next,
            checkpoints: h.checkpoints,
            descriptors: h.descriptors,
            sink: h.sink,
            transactions: h.transactions,
          );
      final elsewhere = partition(tenant: 'tenant-2');
      final switched = await _heldPull(h);
      await switchTo(elsewhere);
      switched.answer(_students(['x'], 'c7.sig'));
      expect(await switched.outcome, PullOutcome.fenced);
      await expectAt(null, {});
      expect((await h.stored(elsewhere)).keys, ['students/a']);
      await switchTo(partition());
      h.serve(_students(['f'], 'c6.sig'));
      expect(await h.pull(), PullOutcome.applied);

      // Revocation, as the server states it while another answer travels.
      await h.descriptors.write(
        partition(),
        DatasetDescriptor.tryParse(
          descriptorJson(observedAt: DateTime.utc(2026)),
        )!,
        null,
      );
      final revoked = await _heldPull(h);
      h.answer = (p) async => throw refusal(p, 403, 'SYNC.LEASE.REVOKED');
      expect(await h.pull(), PullOutcome.locked);
      revoked.answer(_students(['y'], 'c8.sig'));
      expect(await revoked.outcome, PullOutcome.locked);
      await expectAt('c6.sig', {'f'});
      expect(await h.lockReason(), 'SYNC.LEASE.REVOKED');
      final requests = h.sent.length;
      h.serve(_students(['z'], 'c9.sig'));
      expect(await h.pull(), PullOutcome.locked);
      expect(h.sent.length, requests);
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-017: a crash halfway through a tombstone page keeps '
    'the old durable cursor, equal timestamps lose no change and grant no '
    'unasked tombstone, a refusal for another school or a retention gap means '
    'a bounded full resync, and a principal or school switch mid-pull fences '
    'the old partition',
    () async {
      final dir = await Directory.systemTemp.createTemp('bp_fr017');
      addTearDown(() => dir.delete(recursive: true));
      final file = File('${dir.path}/rows.sqlite');
      final before = ProjectionHarness(
        database: AppDatabase(NativeDatabase(file)),
      )..serve(
          pack(
            rows: {
              'students': [_student('a'), _student('b')],
              'classes': [
                {'id': 'k', 'name': 'One'},
              ],
            },
            cursor: 'c1.sig',
          ),
        );
      expect(await before.pull(), PullOutcome.applied);
      final kept = await before.stored();
      final page = pack(
        rows: {
          'students': [_student('b', name: 'Changed'), _student('c')],
        },
        gone: {
          'students': ['a'],
          'classes': ['k'],
        },
        cursor: 'c2.sig',
      );
      // The students tombstone has run when the classes one fails.
      await before.failOn('DELETE', 'pulled_rows', "OLD.row_id = 'k'");
      before.serve(page);
      await expectLater(before.pull(), throwsA(anything));
      await before.db.close();

      final h = ProjectionHarness(database: AppDatabase(NativeDatabase(file)))
        ..serve(page);
      addTearDown(h.db.close);
      expect(await h.stored(), kept);
      expect(await h.cursor(), 'c1.sig');
      await h.db.customStatement('DROP TRIGGER simulated_failure');

      // The replay loses nothing, though every row shares one timestamp.
      expect(await h.pull(), PullOutcome.applied);
      final rows = await h.stored();
      expect(rows.keys.toSet(), {'students/b', 'students/c'});
      expect(rows['students/b'], contains('Changed'));

      // A tombstone for a table that was not asked for is not obeyed.
      h.serve(
        pack(
          gone: {
            'students': ['b'],
          },
          cursor: 'c3.sig',
        ),
      );
      expect(
        await h.pull(tables: ['classes']),
        PullOutcome.incomplete,
      );
      expect((await h.stored()).keys.toSet(), {'students/b', 'students/c'});
      expect(await h.cursor(), 'c2.sig');

      // Another school: its pull never offers this school's cursor, and the
      // server's denial purges that partition only.
      final other = partition(school: 'school-2');
      h.fence.activate(other);
      h.serve(_students(['z'], 'other.sig'));
      expect(await h.pull(at: other), PullOutcome.applied);
      expect(h.sent.last.containsKey('cursor'), isFalse);
      h.answer = (p) async => throw refusal(
            p,
            403,
            'SYNC.CURSOR.PARTITION',
            {'resync': 'FULL'},
          );
      expect(await h.pull(at: other), PullOutcome.fullResyncRequired);
      expect(await h.stored(other), isEmpty);
      expect((await h.stored()).keys.toSet(), {'students/b', 'students/c'});
      h.fence.activate(partition());

      // Retention gap: purge, then a bootstrap, so a row deleted inside the
      // gap cannot survive it.
      h.answer = (p) async => throw refusal(
            p,
            409,
            'SYNC.CURSOR.RESYNC_REQUIRED',
            {'resync': 'FULL'},
          );
      expect(await h.pull(), PullOutcome.fullResyncRequired);
      expect(await h.stored(), isEmpty);
      h.serve(_students(['c'], 'c4.sig'));
      expect(await h.pull(), PullOutcome.applied);
      expect(h.sent.last.containsKey('cursor'), isFalse);
      expect((await h.stored()).keys, ['students/c']);

      for (final next in [partition(principal: 'user-b'), other]) {
        final held = await _heldPull(h);
        h.fence.activate(next);
        held.answer(_students(['late'], 'c5.sig', gone: ['c']));
        expect(await held.outcome, PullOutcome.fenced);
        expect((await h.stored()).keys, ['students/c']);
        expect(await h.cursor(), 'c4.sig');
        expect(await h.stored(next), isEmpty);
        h.fence.activate(partition());
      }
    },
  );

  test(
      'BP-OFFLINE-PULL-001 FR-018: timetable observation survives offline reads; revocation and expiry purge (the rendered display is pumped in feature57_fr018_pumped_display_test.dart)',
      () async {
    final now = DateTime.now().toUtc();
    const scope = 'teacher:school:teacher';
    Future<TimetableFeed> sync(CurrentViewApi api, DateTime instant) =>
        syncCurrentTimetable(
          api: api,
          dao: db.timetableDao,
          tenantId: 'tenant',
          feedScope: scope,
          scope: 'mine',
          now: instant,
          isCurrent: () => true,
        );
    Future<TimetableFeed> cached() =>
        readCachedTimetable(db.timetableDao, 'tenant', feedScope: scope);

    await sync(
      CurrentViewApi([
        currentViewBody(
          observedAt: now.toIso8601String(),
          custodyMinutes: 60,
        ),
      ]),
      now,
    );
    final copy = await cached();
    expect(copy.rows, hasLength(1));
    expect(copy.observedAt, now);
    expect(copy.custodyBoundary, const Duration(minutes: 60));
    final offline = await sync(CurrentViewApi([currentViewOffline()]), now);
    expect(offline.isFromCache, isTrue);
    expect(offline.observedAt, now);
    expect(offline.status, isNot(TimetableFeedStatus.locked));
    final locked = await sync(
      CurrentViewApi([
        currentViewError(403, 'TIMETABLE.CAPABILITY_DENIED'),
      ]),
      now,
    );
    expect(locked.status, TimetableFeedStatus.locked);
    expect(locked.mayShowSchedule, isFalse);
    expect((await cached()).rows, isEmpty);

    await sync(
      CurrentViewApi([
        currentViewBody(
          observedAt: now.toIso8601String(),
          custodyMinutes: 60,
        ),
      ]),
      now,
    );
    final expired = await sync(
      CurrentViewApi([currentViewOffline()]),
      now.add(const Duration(hours: 2)),
    );
    expect(expired.status, TimetableFeedStatus.expired);
    expect(expired.mayShowSchedule, isFalse);
    expect((await cached()).rows, isEmpty);
  });

  test(
    'BP-OFFLINE-PULL-001 FR-019 NOT_PROVEN (physical device-loss RPO is unmeasured and server cursor denial is backend authority)',
    () async {
      expect(IntentOperationId.fromWireId('POST /sync/grades'), isNull);
      expect(IntentOperationId.fromWireId('arbitrary_table.upsert'), isNull);
      const foreign = PullPartition(
        principalId: 'teacher',
        tenantId: 'foreign',
        schoolId: 'school',
        datasetId: 'students',
        schemaVersion: 1,
        profile: 'teacher',
      );
      final checkpoints = DriftPullCheckpointStore(db);
      await checkpoints.advance(_partition, 'private.cursor');
      expect(await checkpoints.read(foreign), isNull);
      expect(foreign.key, isNot(_partition.key));
    },
  );

  test(
    'BP-OFFLINE-CONFLICT-001 FR-020 NOT_PROVEN (retired generic conflict strategies remain in native legacy queue)',
    () {
      final operation = SyncOperation(
        id: 'authored',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade',
        data: {'score': 71},
        tenantId: 'tenant',
      );
      expect(operation.conflictStrategy, ConflictStrategy.manual);
      expect(
        ConflictStrategy.values,
        containsAll([
          ConflictStrategy.lastWriteWins,
          ConflictStrategy.serverWins,
          ConflictStrategy.clientWins,
        ]),
      );
      expect(operation.data, {'score': 71});
    },
  );
}
