import 'sync_queue.dart';

bool requiresReadModelHandoff(SyncOperation operation) =>
    operation.type == SyncOperationType.create &&
    const {'messages', 'clinic_visits', 'security_rounds'}
        .contains(operation.table);

/// Retire committed outbox rows only after the authoritative read model has
/// observed their stable identity. Until then they remain durable offline data.
Future<void> acknowledgeCommittedWhere(
  SyncQueueManager queue,
  bool Function(SyncOperation operation) observed,
) async {
  final ids = [
    for (final operation in queue.all)
      if (operation.status == SyncStatus.committed && observed(operation))
        operation.id,
  ];
  for (final id in ids) {
    await queue.markCompleted(id);
  }
}
