import 'dart:io';

import 'package:path/path.dart' as path;

import '../api/native_session_refresh.dart' show SessionRefreshUnavailable;
import 'native_session_isolate_mutex.dart';

/// ADR-012 4.4 (F3): one refresh at a time across isolates AND processes.
///
/// Order is fixed: first the process-wide isolate mutex (POSIX locks do not
/// serialize isolates of one process), THEN one exclusive OS file lock held
/// across read entry -> provider call -> compare-and-swap persist -> read back.
/// The OS drops the file lock if the process dies.
///
/// The lock file lives in the platform temp directory, which on Android and
/// iOS is the app's private cache directory and is shared by every engine of
/// the app (the precedent of core/offline/sync_queue_lock.dart; it needs no
/// plugin channel, so a background isolate can take it before anything else).
///
/// A lock that cannot be taken is an indeterminate refresh: it throws
/// [SessionRefreshUnavailable] (INV-SEC-025) and never makes a provider call.
class NativeSessionLock {
  NativeSessionLock({NativeSessionIsolateMutex? mutex, String? lockPath})
      : _mutex = mutex ?? NativeSessionIsolateMutex(),
        lockPath = lockPath ??
            path.join(
              Directory.systemTemp.path,
              'brightpath_native_session.lock',
            );

  final NativeSessionIsolateMutex _mutex;
  final String lockPath;

  Future<T> run<T>(
    Future<T> Function(NativeSessionLockHeld held) action,
  ) async {
    final NativeSessionLease lease;
    try {
      lease = await _mutex.acquire();
    } on NativeSessionMutexUnavailable {
      throw const SessionRefreshUnavailable();
    }
    final held = NativeSessionLockHeld._(lease);
    RandomAccessFile? handle;
    try {
      try {
        final file = File(lockPath);
        await file.parent.create(recursive: true);
        handle = await file.open(mode: FileMode.append);
        await handle.lock(FileLock.blockingExclusive);
      } on FileSystemException {
        throw const SessionRefreshUnavailable();
      }
      return await action(held);
    } finally {
      try {
        await handle?.unlock();
      } on FileSystemException {
        // Closing the handle below drops the lock as well.
      } finally {
        await handle?.close();
        lease.release(
          refreshToken: held._publishedRefresh,
          accessToken: held._publishedAccess,
        );
      }
    }
  }
}

/// What the lock holder sees: the previous holder's memory-only hand-off, and
/// a way to publish its own for the next holder.
class NativeSessionLockHeld {
  NativeSessionLockHeld._(this._lease);

  final NativeSessionLease _lease;
  String? _publishedRefresh;
  String? _publishedAccess;

  String? get handoffRefreshToken => _lease.handoffRefreshToken;
  String? get handoffAccessToken => _lease.handoffAccessToken;

  void publish(String refreshToken, String accessToken) {
    _publishedRefresh = refreshToken;
    _publishedAccess = accessToken;
  }
}
