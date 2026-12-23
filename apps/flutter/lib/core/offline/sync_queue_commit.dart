part of 'sync_queue.dart';

/// What happens to a record as the queue accepts it, and after a failed send.
extension SyncQueueCreation on SyncQueueManager {
  /// Binds a new record to its school (feature 27 FR-005), or throws
  /// [SyncSchoolUnconfirmed]; then records the session generation it was
  /// captured under (ADR-012 F7). Every enqueue path goes through this. A
  /// generation that cannot be read stays empty, which the drain treats as
  /// unprovable (fail closed).
  Future<SyncOperation> boundAtCreation(SyncOperation operation) async {
    // Before any await: the school is the one signed in when this was called.
    final bound = stampOperationSchool(operation);
    if (bound.captureGeneration.isNotEmpty) return bound;
    final generation = await _currentGeneration();
    if (generation == null || generation.isEmpty) return bound;
    return bound.copyWith(captureGeneration: generation);
  }

  /// A send that failed leaves the record here. Writing the queue re-reads it,
  /// so one this release will not replay reads as held at once, not as waiting.
  Future<void> settleCustody() => _mutate<void>((_) {});
}

/// Publishes a written queue to memory only after the lock has returned: a
/// commit that throws rolls storage back, so memory must not have moved. A
/// write that returns late never replaces a newer one.
class _PublishOrder {
  int _writes = 0;
  int _published = 0;

  Future<T> commit<T>(
    SyncQueueLock lock,
    Future<(List<SyncOperation>, T)> Function() action,
    void Function(List<SyncOperation> list) publish,
  ) async {
    var order = 0;
    final (list, value) = await lock.synchronized(() async {
      final outcome = await action();
      order = ++_writes;
      return outcome;
    });
    if (order > _published) {
      _published = order;
      publish(list);
    }
    return value;
  }
}
