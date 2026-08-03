part of 'sync_queue_isolate_lock.dart';

Future<void> _retireOwnedCoordinator(String lockName) async {
  final registered = IsolateNameServer.lookupPortByName(lockName);
  if (registered == null) return;
  final coordinator = SyncQueueIsolateLock._ownedCoordinators[registered];
  if (coordinator == null) return;

  await coordinator.retire();
  if (IsolateNameServer.lookupPortByName(lockName) == registered) {
    IsolateNameServer.removePortNameMapping(lockName);
  }
  SyncQueueIsolateLock._ownedCoordinators.remove(registered);
  coordinator.dispose();
}

extension _SyncQueueCoordinatorRetirement on _SyncQueueCoordinator {
  Future<void> retire() {
    _retiring = true;
    final completion = _retirement ??= Completer<void>();
    _finishRetirementIfIdle();
    return completion.future;
  }

  void _finishRetirementIfIdle() {
    final completion = _retirement;
    if (_retiring &&
        _owner == null &&
        _waiting.isEmpty &&
        completion != null &&
        !completion.isCompleted) {
      completion.complete();
    }
  }
}

extension SyncQueueIsolateLockRetirementTesting on SyncQueueIsolateLock {
  @visibleForTesting
  Future<void> retireOwnedCoordinatorForTesting() {
    if (_lockName == SyncQueueIsolateLock._defaultLockName) {
      throw StateError(
        'Use the engine-shutdown API for the production coordinator.',
      );
    }
    return _retireOwnedCoordinator(_lockName);
  }
}
