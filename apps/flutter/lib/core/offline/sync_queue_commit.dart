part of 'sync_queue.dart';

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
