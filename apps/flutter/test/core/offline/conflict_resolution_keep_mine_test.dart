// [BP-OFFLINE-CONFLICT-001] FR-020, FR-021: a conflict is held for review
// until a person records "keep mine" for that row against one server version.
// The server rules the replay is judged by are in
// conflict_resolution_fake_server.dart.

import 'package:brightpath/core/offline/conflict_resolution_keep_mine.dart'
    show keepMineRefusal, serverVersionUnknownMessage;
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/sync_conflicts/screens/local_conflicts_screen.dart'
    show serverConflictIdOf;
import 'package:flutter_test/flutter_test.dart';

import 'conflict_resolution_fake_server.dart';
import 'sync_service_test_helpers.dart'
    show kTestEnabledLegacyReplays, makeQueue;

const _me = 'teacher-1';
const _tenant = 'tenant-1';

SyncOperation _op(
  String table,
  Map<String, dynamic> data, {
  String id = 'op-1',
  SyncOperationType type = SyncOperationType.create,
  SyncStatus status = SyncStatus.pending,
}) =>
    SyncOperation(
      id: id,
      type: type,
      table: table,
      entityId: data['id'] as String,
      data: data,
      tenantId: _tenant,
      userId: _me,
      status: status,
    );

SyncService _service(FakeSyncServer server, SyncQueueManager queue) =>
    SyncService(
      enabledLegacyOperations: kTestEnabledLegacyReplays,
      api: server,
      queue: queue,
    );

Future<bool> _keepMine(SyncQueueManager queue, {String id = 'op-1'}) =>
    queue.requeueConflictById(id, userId: _me, tenantId: _tenant);

/// A teacher's grade edit built on version T0 meets another device's T1.
Future<({FakeSyncServer server, SyncQueueManager queue, String t0, String t1})>
    _conflictedGrade() async {
  final server = FakeSyncServer();
  final t0 = server.write('grade-1', gradeFields('grade-1', 40));
  final t1 = server.write('grade-1', gradeFields('grade-1', 55));
  final queue = await makeQueue([
    _op('grades', {...gradeFields('grade-1', 71), '_base_updated_at': t0}),
  ]);
  await _service(server, queue).processQueue();
  return (server: server, queue: queue, t0: t0, t1: t1);
}

void main() {
  group('AC2: nothing is overwritten without a recorded choice', () {
    test('a new record is held for review and is not re-sent by itself',
        () async {
      final run = await _conflictedGrade();

      expect(run.queue.all.single.status, SyncStatus.conflicted);
      expect(run.server.effects, 0);
      await _service(run.server, run.queue).processQueue(force: true);
      expect(run.server.sent, hasLength(1));
      final fresh = _op('grades', gradeFields('grade-2', 1));
      expect(fresh.toJson()['conflictStrategy'], 'held');
    });

    test(
        'a row with no known server version stays in review: keep mine sends '
        'nothing', () async {
      final server = FakeSyncServer()
        ..write('grade-1', gradeFields('grade-1', 55));
      final queue = await makeQueue([
        _op(
          'grades',
          gradeFields('grade-1', 71),
          status: SyncStatus.conflicted,
        ),
      ]);

      expect(await _keepMine(queue), isFalse);
      await _service(server, queue).processQueue(force: true);

      expect(server.sent, isEmpty);
      expect(queue.all.single.status, SyncStatus.conflicted);
      expect(queue.all.single.data, gradeFields('grade-1', 71));
      expect(keepMineRefusal(queue.all.single), serverVersionUnknownMessage);
    });

    test('a refusal that names no version leaves no stale version behind',
        () async {
      final server = FakeSyncServer()..refuseWithoutVersion = true;
      final t0 = server.write('grade-1', gradeFields('grade-1', 40));
      server.write('grade-1', gradeFields('grade-1', 55));
      final queue = await makeQueue([
        _op('grades', {...gradeFields('grade-1', 71), '_base_updated_at': t0}),
      ]);
      await _service(server, queue).processQueue();

      expect(await _keepMine(queue), isFalse);
      await _service(server, queue).processQueue(force: true);

      expect(server.sent, hasLength(1));
      expect(server.effects, 0);
      expect(queue.all.single.status, SyncStatus.conflicted);
      expect(storedConflict(queue.all.single.toJson()), isEmpty);
    });

    for (final type in [SyncOperationType.update, SyncOperationType.delete]) {
      test(
          'a ${type.name} with no base and no known server version stays in '
          'review', () async {
        final queue = await makeQueue([
          _op(
            'grades',
            gradeFields('grade-1', 71),
            type: type,
            status: SyncStatus.conflicted,
          ),
        ]);

        expect(await _keepMine(queue), isFalse);
        expect(queue.all.single.status, SyncStatus.conflicted);
      });
    }
  });

  group('AC3: keep mine is a recorded choice against one server version', () {
    test('the version the server refused with is kept beside the row',
        () async {
      final run = await _conflictedGrade();

      final server =
          storedConflict(run.queue.all.single.toJson())['server'] as Map;
      expect(server['updated_at'], run.t1);
      expect((server['record'] as Map)['marks_obtained'], 55);
      expect(run.queue.all.single.data['marks_obtained'], 71);
    });

    test('records who, when and against which version, then applies once',
        () async {
      final run = await _conflictedGrade();
      final before = DateTime.now().millisecondsSinceEpoch;

      expect(await _keepMine(run.queue), isTrue);

      final state = storedConflict(run.queue.all.single.toJson());
      final choice = state['resolution'] as Map;
      expect(choice['resolved_by'], _me);
      expect(
        choice['resolved_at'] as int,
        inInclusiveRange(before, DateTime.now().millisecondsSinceEpoch),
      );
      expect(choice['server_version'], run.t1);
      expect((choice['authored'] as Map)['_base_updated_at'], run.t0);
      expect((state['server'] as Map)['updated_at'], run.t1);

      await _service(run.server, run.queue).processQueue(force: true);

      expect(run.server.sent.last['_base_updated_at'], run.t1);
      expect(run.server.sent.last['_client_intent'], 'overwrite');
      expect(run.server.sent.last['marks_obtained'], 71);
      expect(run.server.effects, 1);
      expect(run.queue.all, isEmpty);
    });

    test('a server version that moved after the choice returns it to review',
        () async {
      final run = await _conflictedGrade();
      await _keepMine(run.queue);
      final t2 = run.server.write('grade-1', gradeFields('grade-1', 90));

      await _service(run.server, run.queue).processQueue(force: true);

      expect(run.server.effects, 0);
      expect(run.server.rows['grade-1']!.fields['marks_obtained'], 90);
      final row = run.queue.all.single;
      expect(row.status, SyncStatus.conflicted);
      expect((storedConflict(row.toJson())['server'] as Map)['updated_at'], t2);

      // A second choice names the new version and keeps the first authored one.
      expect(await _keepMine(run.queue), isTrue);
      final choice =
          storedConflict(run.queue.all.single.toJson())['resolution'] as Map;
      expect(choice['server_version'], t2);
      expect((choice['authored'] as Map)['_base_updated_at'], run.t0);
      await _service(run.server, run.queue).processQueue(force: true);
      expect(run.server.effects, 1);
      expect(run.queue.all, isEmpty);
    });

    test('the kept row keeps its school, capture generation and order',
        () async {
      final queue = await makeQueue([
        _op(
          'grades',
          gradeFields('grade-1', 71),
          status: SyncStatus.conflicted,
        ).copyWith(organizationId: 'school-1', captureGeneration: 'gen-1'),
      ]);
      final sequence = queue.all.single.enqueueSequence;
      await queue.markConflicted(
        'op-1',
        'changed on the server',
        server: const ServerVersion(updatedAt: '2026-07-31T08:00:00.000Z'),
      );

      expect(await _keepMine(queue), isTrue);

      final kept = queue.pending.single;
      expect(kept.organizationId, 'school-1');
      expect(kept.captureGeneration, 'gen-1');
      expect(kept.enqueueSequence, sequence);
    });

    test('a requeue that names no person records no choice', () async {
      final run = await _conflictedGrade();

      expect(await run.queue.requeueConflicted(), 0);

      final row = run.queue.all.single;
      expect(row.status, SyncStatus.conflicted);
      expect(storedConflict(row.toJson())['resolution'], isNull);
      expect(row.data['_base_updated_at'], run.t0);
    });

    test(
        "the server's conflict id and version are recorded on the row, and the "
        'id is never sent back', () async {
      final server = FakeSyncServer()..conflictId = 'conflict-7';
      final t0 = server.write('grade-1', gradeFields('grade-1', 40));
      final t1 = server.write('grade-1', gradeFields('grade-1', 55));
      final queue = await makeQueue([
        _op('grades', {...gradeFields('grade-1', 71), '_base_updated_at': t0}),
      ]);
      await _service(server, queue).processQueue();

      final held = queue.all.single;
      // The review screen reads exactly this.
      expect(serverConflictIdOf(held), 'conflict-7');
      final version = storedConflict(held.toJson())['server'] as Map;
      expect(version['updated_at'], t1);
      expect((version['record'] as Map)['marks_obtained'], 55);

      expect(await _keepMine(queue), isTrue);
      final choice =
          storedConflict(queue.all.single.toJson())['resolution'] as Map;
      expect((choice['authored'] as Map)['_conflict_id'], 'conflict-7');
      server.conflictId = null;
      await _service(server, queue).processQueue(force: true);

      expect(server.sent.last.containsKey('_conflict_id'), isFalse);
      expect(server.effects, 1);
      expect(queue.all, isEmpty);
    });

    test('a conflict id without a server version still stays in review',
        () async {
      final server = FakeSyncServer()
        ..conflictId = 'conflict-8'
        ..refuseWithoutVersion = true;
      server.write('grade-1', gradeFields('grade-1', 55));
      final queue = await makeQueue([
        _op('grades', gradeFields('grade-1', 71)),
      ]);
      await _service(server, queue).processQueue();

      expect(serverConflictIdOf(queue.all.single), 'conflict-8');
      expect(await _keepMine(queue), isFalse);
      expect(queue.all.single.status, SyncStatus.conflicted);
    });

    test('another person cannot record the choice', () async {
      final run = await _conflictedGrade();
      final stored = run.queue.all.single.toJson()['conflictStrategy'];

      expect(
        await run.queue.requeueConflictById(
          'op-1',
          userId: 'teacher-2',
          tenantId: _tenant,
        ),
        isFalse,
      );
      expect(run.queue.all.single.toJson()['conflictStrategy'], stored);
      expect(run.queue.all.single.status, SyncStatus.conflicted);
    });

    test('security round: the refused version is captured and applied once',
        () async {
      final server = FakeSyncServer();
      final visit = {'id': 'visit-1', 'student_id': 's-1', 'complaint': 'a'};
      final t0 = server.write('visit-1', visit);
      final t1 = server.write('visit-1', {...visit, 'complaint': 'b'});
      final queue = await makeQueue([
        _op('security_rounds', {
          ...visit,
          'complaint': 'mine',
          '_base_updated_at': t0,
        }),
      ]);
      await _service(server, queue).processQueue();

      expect(await _keepMine(queue), isTrue);
      await _service(server, queue).processQueue(force: true);

      expect(server.sent.last['_base_updated_at'], t1);
      expect(server.sent.last.containsKey('_client_intent'), isFalse);
      expect(server.effects, 1);
      expect(server.rows['visit-1']!.fields['complaint'], 'mine');
      // A round create is held until the read model shows it, never resent.
      expect(queue.all.single.status, SyncStatus.committed);
    });

    test('attendance keep mine on a draft register applies, with no loop',
        () async {
      final server = FakeSyncServer();
      final t1 = server.write(
        'register-1',
        registerFields('register-1', 'present', register: 'draft'),
      );
      final queue = await makeQueue([
        _op('attendance_records', registerFields('register-1', 'absent')),
      ]);
      await _service(server, queue).processQueue();
      expect(queue.all.single.status, SyncStatus.conflicted);
      expect(server.sent, isEmpty);
      final held = storedConflict(queue.all.single.toJson())['server'] as Map;
      expect(held['updated_at'], t1);
      expect((held['record'] as Map)['entries'], [
        {'student_id': 'student-1', 'status': 'present'},
      ]);

      expect(await _keepMine(queue), isTrue);
      await _service(server, queue).processQueue(force: true);

      expect(server.sent.single['_base_updated_at'], t1);
      expect(server.effects, 1);
      expect(queue.all, isEmpty);
    });

    test('attendance keep mine that only adds a pupil applies', () async {
      final server = FakeSyncServer();
      final t1 =
          server.write('register-1', registerFields('register-1', 'present'));
      final queue = await makeQueue([
        _op(
          'attendance_records',
          registerFields('register-1', 'present', added: 'absent'),
        ),
      ]);
      await _service(server, queue).processQueue();

      expect(await _keepMine(queue), isTrue);
      await _service(server, queue).processQueue(force: true);

      expect(server.sent.single['_base_updated_at'], t1);
      expect(server.effects, 1);
      expect(queue.all, isEmpty);
    });

    // A changed mark on a register that has left draft is covered by
    // conflict_resolution_register_test.dart.
    test('attendance: a register that moved after the choice is not sent',
        () async {
      final server = FakeSyncServer()
        ..write(
          'register-1',
          registerFields('register-1', 'present', register: 'draft'),
        );
      final queue = await makeQueue([
        _op('attendance_records', registerFields('register-1', 'absent')),
      ]);
      await _service(server, queue).processQueue();
      await _keepMine(queue);
      final t2 =
          server.write('register-1', registerFields('register-1', 'late'));

      await _service(server, queue).processQueue(force: true);

      expect(server.sent, isEmpty);
      expect(queue.all.single.status, SyncStatus.conflicted);
      final held = storedConflict(queue.all.single.toJson())['server'] as Map;
      expect(held['updated_at'], t2);
    });
  });

  group('AC5: a resolved row has one effect', () {
    test('a second keep mine and two drains at once apply it once', () async {
      final run = await _conflictedGrade();

      expect(await _keepMine(run.queue), isTrue);
      expect(await _keepMine(run.queue), isFalse);
      await Future.wait([
        _service(run.server, run.queue).processQueue(force: true),
        _service(run.server, run.queue).processQueue(force: true),
      ]);

      expect(run.server.effects, 1);
      expect(run.server.sent, hasLength(2));
      expect(run.queue.all, isEmpty);
    });

    test('grade replayed after a lost answer does not write twice', () async {
      final run = await _conflictedGrade();
      await _keepMine(run.queue);
      run.server.loseNextResponse = true;

      await _service(run.server, run.queue).processQueue(force: true);
      await _service(run.server, run.queue).processQueue(force: true);

      expect(run.server.effects, 1);
      expect(run.queue.all.single.status, SyncStatus.conflicted);
    });

    test('attendance replayed after a lost answer is recognised, not resent',
        () async {
      final server = FakeSyncServer()
        ..write(
          'register-1',
          registerFields('register-1', 'present', register: 'draft'),
        );
      final queue = await makeQueue([
        _op('attendance_records', registerFields('register-1', 'absent')),
      ]);
      await _service(server, queue).processQueue();
      await _keepMine(queue);
      server.loseNextResponse = true;

      await _service(server, queue).processQueue(force: true);
      await _service(server, queue).processQueue(force: true);

      expect(server.sent, hasLength(1));
      expect(server.effects, 1);
      expect(queue.all, isEmpty);
    });
  });
}
