// [BP-OFFLINE-CONFLICT-001] FR-020: the server takes no change to a mark on a
// submitted, completed or approved register from a sync push; that needs the
// correction step. Keep mine on such a mark fails closed: the row stays in
// review with the reason in plain words, nothing is sent and nothing retries.

import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_conflict_ops.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:flutter_test/flutter_test.dart';

import 'conflict_resolution_fake_server.dart';
import 'sync_service_test_helpers.dart'
    show kTestEnabledLegacyReplays, makeQueue;

const _wording = 'This register has already been submitted, so changing a '
    'mark needs the correction step, which you do online. Your change is kept '
    'on this device and was not saved to the school.';

SyncOperation _register(Map<String, dynamic> data) => SyncOperation(
      id: 'op-1',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'register-1',
      data: data,
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );

Future<void> _drain(FakeSyncServer server, SyncQueueManager queue) =>
    SyncService(
      enabledLegacyOperations: kTestEnabledLegacyReplays,
      api: server,
      queue: queue,
    ).processQueue(force: true);

Future<bool> _keepMine(SyncQueueManager queue) => queue.requeueConflictById(
      'op-1',
      userId: 'teacher-1',
      tenantId: 'tenant-1',
    );

void _expectHeldForCorrection(SyncQueueManager queue) {
  final row = queue.all.single;
  expect(row.status, SyncStatus.conflicted);
  expect(row.lastError, _wording);
  expect(row.data['entries'], [
    {'student_id': 'student-1', 'status': 'absent'},
  ]);
}

void main() {
  for (final register in ['submitted', 'completed', 'approved']) {
    test('a changed mark on a $register register stays in review, unsent',
        () async {
      final server = FakeSyncServer();
      final t1 = server.write(
        'register-1',
        registerFields('register-1', 'present', register: register),
      );
      final queue = await makeQueue([
        _register(registerFields('register-1', 'absent')),
      ]);
      await _drain(server, queue);
      _expectHeldForCorrection(queue);

      expect(await _keepMine(queue), isFalse);
      await _drain(server, queue);
      await _drain(server, queue);

      expect(server.sent, isEmpty);
      expect(server.effects, 0);
      expect(server.rows['register-1']!.updatedAt, t1);
      _expectHeldForCorrection(queue);
    });
  }

  test('an approved register takes no entries, not even a new pupil', () async {
    final server = FakeSyncServer()
      ..write(
        'register-1',
        registerFields('register-1', 'present', register: 'approved'),
      );
    final queue = await makeQueue([
      _register(registerFields('register-1', 'present', added: 'absent')),
    ]);
    await _drain(server, queue);

    expect(await _keepMine(queue), isFalse);
    await _drain(server, queue);

    expect(server.sent, isEmpty);
    expect(queue.all.single.status, SyncStatus.conflicted);
    expect(queue.all.single.lastError, _wording);
  });

  test('a row that carries no status of its own is still held', () async {
    final server = FakeSyncServer()
      ..write('register-1', registerFields('register-1', 'present'));
    final queue = await makeQueue([
      _register(registerFields('register-1', 'absent')..remove('status')),
    ]);

    await _drain(server, queue);

    expect(await _keepMine(queue), isFalse);
    _expectHeldForCorrection(queue);
  });

  test('a register the server refused on send says why and is not re-sent',
      () async {
    final server = FakeSyncServer();
    final t1 =
        server.write('register-1', registerFields('register-1', 'present'));
    final queue = await makeQueue([
      _register({
        ...registerFields('register-1', 'absent'),
        '_base_updated_at': t1,
      }),
    ]);

    await _drain(server, queue);
    expect(await _keepMine(queue), isFalse);
    await _drain(server, queue);

    expect(server.sent, hasLength(1));
    expect(server.effects, 0);
    _expectHeldForCorrection(queue);
  });

  test('a register submitted after the choice goes back to review with why',
      () async {
    final server = FakeSyncServer()
      ..write(
        'register-1',
        registerFields('register-1', 'present', register: 'draft'),
      );
    final queue = await makeQueue([
      _register(registerFields('register-1', 'absent')),
    ]);
    await _drain(server, queue);
    expect(await _keepMine(queue), isTrue);
    server.write('register-1', registerFields('register-1', 'present'));

    await _drain(server, queue);

    expect(server.sent, isEmpty);
    _expectHeldForCorrection(queue);
  });
}
