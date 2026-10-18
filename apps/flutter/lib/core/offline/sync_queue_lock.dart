import 'dart:io';

import 'package:drift/drift.dart';
import 'package:path/path.dart' as path;
import '../database/app_database.dart';
import 'sync_queue_isolate_lock.dart';

/// Serializes whole-blob sync-queue storage access across Flutter isolates.
///
/// Secure storage exposes no compare-and-swap primitive. The foreground engine
/// and WorkManager engine otherwise can both read the same queue snapshot and
/// overwrite one another's claim/enqueue result. This OS file lock covers the
/// complete durable read-modify-write. [SyncQueueIsolateLock] closes the POSIX
/// same-process-isolate hole before this class takes the cross-process lock.
class SyncQueueLock {
  final String lockPath;
  final AppDatabase? _database;
  final SyncQueueIsolateLock _isolateLock;

  SyncQueueLock({
    String? lockPath,
    AppDatabase? database,
    SyncQueueIsolateLock? isolateLock,
  })  : lockPath = lockPath ??
            path.join(Directory.systemTemp.path, 'brightpath_sync_queue.lock'),
        _database = database,
        _isolateLock = isolateLock ?? SyncQueueIsolateLock();

  Future<T> synchronized<T>(Future<T> Function() action) async {
    final database = _database;
    if (database != null) {
      return database.transaction(() async {
        await database.into(database.syncQueueMutexes).insert(
              SyncQueueMutexesCompanion.insert(id: 'secure-storage'),
              mode: InsertMode.insertOrIgnore,
            );
        await database.customUpdate(
          'UPDATE sync_queue_mutexes '
          'SET generation = generation + 1 WHERE id = ?',
          variables: [const Variable<String>('secure-storage')],
          updates: {database.syncQueueMutexes},
        );
        return action();
      });
    }

    final isolateLease = await _isolateLock.acquire();
    RandomAccessFile? handle;
    var locked = false;
    try {
      final file = File(lockPath);
      await file.parent.create(recursive: true);
      handle = await file.open(mode: FileMode.append);
      await handle.lock(FileLock.blockingExclusive);
      locked = true;
      return await action();
    } finally {
      try {
        if (handle != null) {
          try {
            if (locked) await handle.unlock();
          } finally {
            await handle.close();
          }
        }
      } finally {
        isolateLease.release();
      }
    }
  }
}
