import 'dart:async';
import 'dart:io';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/sync_queue_isolate_lock.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

QueryExecutor _openConnection(File file) => NativeDatabase.createInBackground(
      file,
      setup: (database) {
        database.execute('PRAGMA journal_mode = WAL');
        database.execute('PRAGMA busy_timeout = 3000');
      },
    );

class _ForbiddenIsolateLock extends SyncQueueIsolateLock {
  _ForbiddenIsolateLock()
      : super.forTesting(
          lockName: 'must-not-be-used',
          acquisitionAttemptTimeout: const Duration(milliseconds: 1),
          maxAcquireAttempts: 1,
        );

  @override
  Future<SyncQueueIsolateLease> acquire() {
    throw StateError(
      'production SQLite path consulted the isolate coordinator',
    );
  }
}

void main() {
  test(
      'SQLite serializes queue mutations across independent engine connections',
      () async {
    final directory = await Directory.systemTemp.createTemp('sync-queue-lock-');
    final file = File('${directory.path}/queue.sqlite');
    final foreground = AppDatabase(_openConnection(file));
    final worker = AppDatabase(_openConnection(file));
    addTearDown(() async {
      await foreground.close();
      await worker.close();
      await directory.delete(recursive: true);
    });

    final foregroundLock = SyncQueueLock(
      database: foreground,
      isolateLock: _ForbiddenIsolateLock(),
    );
    final workerLock = SyncQueueLock(
      database: worker,
      isolateLock: _ForbiddenIsolateLock(),
    );
    await foregroundLock.synchronized(() async {});

    final foregroundEntered = Completer<void>();
    final releaseForeground = Completer<void>();
    final workerEntered = Completer<void>();
    final order = <String>[];

    final foregroundRun = foregroundLock.synchronized(() async {
      order.add('foreground-start');
      foregroundEntered.complete();
      await releaseForeground.future;
      order.add('foreground-end');
    });
    await foregroundEntered.future;

    final workerRun = workerLock.synchronized(() async {
      order.add('worker-start');
      workerEntered.complete();
    });
    final enteredBeforeRelease = await Future.any<bool>([
      workerEntered.future.then((_) => true),
      Future<void>.delayed(const Duration(milliseconds: 100))
          .then((_) => false),
    ]);
    expect(enteredBeforeRelease, isFalse);

    releaseForeground.complete();
    await Future.wait([foregroundRun, workerRun]);
    expect(
      order,
      ['foreground-start', 'foreground-end', 'worker-start'],
    );
  });
}
