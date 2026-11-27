// Sync-queue construction for tests that never touches the host-shared lock.
//
// The production default `SyncQueueLock()` takes an OS file lock on
// `$TMPDIR/brightpath_sync_queue.lock`, one file shared by every test process
// of every clone on the machine. Tests built on that default contend with one
// another across files and clones. These helpers keep the production default
// unchanged and give every test its own lock instead.
import 'dart:io';

import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;

SyncQueueLock? _currentTestLock;

/// The in-memory queue lock of the running test.
///
/// Every manager built during one test shares it, as every engine of one
/// device shares the one lock file, so queue mutations across those managers
/// stay serialized exactly as before. The next test starts with a fresh lock.
/// Outside a running test (no tear-down available) each call gets its own.
SyncQueueLock testSyncQueueLock() {
  final current = _currentTestLock;
  if (current != null) return current;
  final lock = InMemorySyncQueueLock();
  try {
    addTearDown(() => _currentTestLock = null);
  } on StateError {
    return lock;
  }
  return _currentTestLock = lock;
}

/// A real [SyncQueueLock] (isolate mutex plus OS file lock) on a lock file
/// unique to the running test, for tests whose subject is the file lock or
/// cross-engine queue sharing. Build it once per test and pass it to every
/// manager that models an engine of the same device.
SyncQueueLock isolatedFileSyncQueueLock() {
  final dir = Directory.systemTemp.createTempSync('bp-sync-queue-lock-');
  addTearDown(() async {
    if (dir.existsSync()) await dir.delete(recursive: true);
  });
  return SyncQueueLock(lockPath: '${dir.path}/brightpath_sync_queue.lock');
}

/// [SyncQueueManager] exactly as the production constructor builds it, except
/// that the lock defaults to [testSyncQueueLock] instead of the host-shared
/// lock file.
SyncQueueManager isolatedSyncQueue({
  FlutterSecureStorage? storage,
  SyncQueueStore? persistence,
  SyncQueueLock? lock,
  Future<String?> Function()? currentGeneration,
}) =>
    SyncQueueManager(
      storage: storage,
      persistence: persistence,
      lock: lock ?? testSyncQueueLock(),
      currentGeneration: currentGeneration,
    );
