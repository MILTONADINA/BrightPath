import 'dart:async';
import 'dart:collection';
import 'dart:isolate';
import 'dart:ui' show IsolateNameServer;

import 'package:flutter/foundation.dart' show visibleForTesting;

part 'sync_queue_isolate_coordinator.dart';
part 'sync_queue_isolate_retirement.dart';

/// A process-wide mutex shared by Flutter isolates through a named SendPort.
///
/// POSIX advisory file locks are process-scoped, so two isolates in the same
/// Android/macOS process can both obtain an "exclusive" file lock. This actor
/// serializes those isolates before [SyncQueueLock] takes the OS lock that
/// covers separate processes.
class SyncQueueIsolateLock {
  static const _defaultLockName = 'brightpath.sync-queue.mutex.v1';
  static const _defaultAttemptTimeout = Duration(seconds: 3);
  static const _defaultMaxAcquireAttempts = 3;
  static const _leaseTimeout = Duration(minutes: 5);
  static final Map<SendPort, _SyncQueueCoordinator> _ownedCoordinators = {};

  final String _lockName;
  final Duration _attemptTimeout;
  final int _maxAcquireAttempts;

  SyncQueueIsolateLock()
      : _lockName = _defaultLockName,
        _attemptTimeout = _defaultAttemptTimeout,
        _maxAcquireAttempts = _defaultMaxAcquireAttempts;

  @visibleForTesting
  SyncQueueIsolateLock.forTesting({
    required String lockName,
    required Duration acquisitionAttemptTimeout,
    required int maxAcquireAttempts,
  })  : assert(lockName.isNotEmpty),
        assert(acquisitionAttemptTimeout > Duration.zero),
        assert(maxAcquireAttempts > 0),
        _lockName = lockName,
        _attemptTimeout = acquisitionAttemptTimeout,
        _maxAcquireAttempts = maxAcquireAttempts;

  /// WorkManager destroys its Flutter engine as soon as the task Future
  /// returns. Retire only a coordinator owned by that engine before returning.
  static Future<void> retireOwnedCoordinatorForEngineShutdown() =>
      _retireOwnedCoordinator(_defaultLockName);

  Future<SyncQueueIsolateLease> acquire() async {
    for (var attempt = 1; attempt <= _maxAcquireAttempts; attempt++) {
      final coordinator = _coordinatorPort();
      if (coordinator == null) continue;

      final token = Capability();
      final localCoordinator = _ownedCoordinators[coordinator];
      if (localCoordinator != null) {
        if (await _tryAcquireLocal(localCoordinator, token)) {
          return SyncQueueIsolateLease._local(localCoordinator, token);
        }
        continue;
      }

      if (await _tryAcquireRemote(coordinator, token)) {
        return SyncQueueIsolateLease._remote(coordinator, token);
      }
      // Silence is not proof that an actor died. Removing its name here could
      // elect a second coordinator while the delayed first actor still owns
      // the lease, so bounded retries stay on the registered endpoint.
    }

    throw SyncQueueIsolateLockAcquisitionException(
      lockName: _lockName,
      attemptsMade: _maxAcquireAttempts,
    );
  }

  Future<bool> _tryAcquireLocal(
    _SyncQueueCoordinator coordinator,
    Capability token,
  ) async {
    var granted = false;
    try {
      granted = await _localAcquisitionWithin(
        coordinator.acquire(token),
        _attemptTimeout,
      );
      return granted;
    } finally {
      if (!granted) coordinator.cancel(token);
    }
  }

  Future<bool> _tryAcquireRemote(
    SendPort coordinator,
    Capability token,
  ) async {
    final replies = ReceivePort();
    final iterator = StreamIterator<dynamic>(replies);
    var granted = false;
    try {
      coordinator.send(<Object>['acquire', token, replies.sendPort]);
      granted = await _remoteGrantWithin(iterator, _attemptTimeout);
      return granted;
    } finally {
      if (!granted) coordinator.send(<Object>['cancel', token]);
      await iterator.cancel();
    }
  }

  SendPort? _coordinatorPort() {
    final existing = IsolateNameServer.lookupPortByName(_lockName);
    if (existing != null) return existing;

    final candidate = RawReceivePort(
      null,
      'brightpath.sync-queue.mutex',
    );
    final coordinator = _SyncQueueCoordinator(candidate);
    candidate
      ..handler = coordinator.handle
      ..keepIsolateAlive = false;
    if (IsolateNameServer.registerPortWithName(
      candidate.sendPort,
      _lockName,
    )) {
      _ownedCoordinators[candidate.sendPort] = coordinator;
      return candidate.sendPort;
    }
    candidate.close();
    return IsolateNameServer.lookupPortByName(_lockName);
  }
}

class SyncQueueIsolateLease {
  final SendPort _coordinator;
  final _SyncQueueCoordinator? _localCoordinator;
  final Capability _token;
  bool _released = false;

  SyncQueueIsolateLease._local(
    _SyncQueueCoordinator coordinator,
    this._token,
  )   : _coordinator = coordinator.port,
        _localCoordinator = coordinator;

  SyncQueueIsolateLease._remote(this._coordinator, this._token)
      : _localCoordinator = null;

  void release() {
    if (_released) return;
    _released = true;
    final localCoordinator = _localCoordinator;
    if (localCoordinator != null) {
      localCoordinator.release(_token);
    } else {
      _coordinator.send(<Object>['release', _token]);
    }
  }
}

class SyncQueueIsolateLockAcquisitionException implements Exception {
  final String lockName;
  final int attemptsMade;

  const SyncQueueIsolateLockAcquisitionException({
    required this.lockName,
    required this.attemptsMade,
  });

  @override
  String toString() =>
      'SyncQueueIsolateLockAcquisitionException: could not acquire lock '
      '"$lockName" after $attemptsMade attempts.';
}
