part of 'sync_queue_isolate_lock.dart';

Future<bool> _localAcquisitionWithin(
  Future<void> acquisition,
  Duration timeout,
) {
  final result = Completer<bool>();
  // Only the deadline belongs to the real clock. The local grant stays in the
  // caller's zone so a widget test can flush its plain Completer as a microtask.
  final timeoutTimer = Zone.root.createTimer(timeout, () {
    if (!result.isCompleted) result.complete(false);
  });
  acquisition.then<void>(
    (_) {
      if (!result.isCompleted) result.complete(true);
    },
    onError: (Object error, StackTrace stackTrace) {
      if (!result.isCompleted) result.completeError(error, stackTrace);
    },
  );
  return result.future.whenComplete(timeoutTimer.cancel);
}

Future<bool> _remoteGrantWithin(
  StreamIterator<dynamic> iterator,
  Duration timeout,
) =>
    // Remote coordination must not inherit a widget test's paused FakeAsync
    // zone; production background engines also outlive individual callbacks.
    Zone.root.run(() async {
      final responses = () async {
        if (!await iterator.moveNext() || iterator.current != 'ack') {
          return false;
        }
        return await iterator.moveNext() && iterator.current == 'grant';
      }();
      return responses.timeout(timeout, onTimeout: () => false);
    });

class _SyncQueueCoordinator {
  final RawReceivePort _port;
  final Queue<_SyncQueueWaiter> _waiting = Queue<_SyncQueueWaiter>();
  Capability? _owner;
  Timer? _leaseTimer;
  bool _retiring = false;
  Completer<void>? _retirement;

  _SyncQueueCoordinator(this._port);

  SendPort get port => _port.sendPort;

  int get waitingCount => _waiting.length;

  Future<void> acquire(Capability token) {
    final granted = Completer<void>();
    if (_retiring) return granted.future;
    _enqueue(_SyncQueueWaiter(token, granted.complete));
    _grantNext();
    return granted.future;
  }

  void release(Capability token) {
    if (token == _owner) _releaseOwner();
  }

  void cancel(Capability token) => _cancel(token);

  void handle(dynamic message) {
    if (message is! List || message.length < 2) return;
    final command = message[0];
    final token = message[1];
    if (command is! String || token is! Capability) return;

    if (command == 'acquire' && message.length == 3 && message[2] is SendPort) {
      final reply = message[2] as SendPort;
      if (_retiring) {
        reply.send('ack');
        return;
      }
      _enqueue(_SyncQueueWaiter(token, () => reply.send('grant')));
      reply.send('ack');
      _grantNext();
    } else if (command == 'release') {
      release(token);
    } else if (command == 'cancel') {
      cancel(token);
    }
  }

  void _enqueue(_SyncQueueWaiter waiter) {
    _waiting.add(waiter);
    _updateKeepAlive();
  }

  void _cancel(Capability token) {
    _waiting.removeWhere((request) => request.token == token);
    if (token == _owner) {
      _releaseOwner();
    } else {
      _updateKeepAlive();
      _finishRetirementIfIdle();
    }
  }

  void _grantNext() {
    if (_owner != null || _waiting.isEmpty) return;
    final request = _waiting.removeFirst();
    _owner = request.token;
    // A killed isolate cannot send release. Expiring its short queue RMW lease
    // prevents a dead coordinator owner from freezing all future offline work.
    _leaseTimer = Zone.root.createTimer(
      SyncQueueIsolateLock._leaseTimeout,
      () => _expireOwner(request.token),
    );
    request.grant();
  }

  void _expireOwner(Capability token) {
    if (_owner == token) _releaseOwner();
  }

  void _releaseOwner() {
    _leaseTimer?.cancel();
    _leaseTimer = null;
    _owner = null;
    _grantNext();
    _updateKeepAlive();
    _finishRetirementIfIdle();
  }

  void _updateKeepAlive() {
    // Idle coordinators must not pin WorkManager/test isolates. While leased or
    // queued, keep the actor alive so another isolate cannot bypass this lock.
    _port.keepIsolateAlive = _owner != null || _waiting.isNotEmpty;
  }

  void dispose() {
    _leaseTimer?.cancel();
    _leaseTimer = null;
    _owner = null;
    _waiting.clear();
    _port.keepIsolateAlive = false;
    _port.close();
  }
}

class _SyncQueueWaiter {
  final Capability token;
  final void Function() grant;

  const _SyncQueueWaiter(this.token, this.grant);
}

extension SyncQueueIsolateLockTesting on SyncQueueIsolateLock {
  @visibleForTesting
  int get queuedWaiterCountForTesting {
    final registered = IsolateNameServer.lookupPortByName(_lockName);
    return registered == null
        ? 0
        : SyncQueueIsolateLock._ownedCoordinators[registered]?.waitingCount ??
            0;
  }

  @visibleForTesting
  void disposeOwnedCoordinatorForTesting() {
    if (_lockName == SyncQueueIsolateLock._defaultLockName) {
      throw StateError(
        'The production sync-queue coordinator cannot be torn down.',
      );
    }
    final registered = IsolateNameServer.lookupPortByName(_lockName);
    if (registered == null) return;
    final coordinator =
        SyncQueueIsolateLock._ownedCoordinators.remove(registered);
    if (coordinator == null) return;
    coordinator.dispose();
    IsolateNameServer.removePortNameMapping(_lockName);
  }
}
