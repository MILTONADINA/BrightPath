import 'sync_queue.dart';

/// Returns unresolved creates owned by the active user and tenant. Empty or
/// mismatched legacy identities are deliberately excluded on shared devices.
List<SyncOperation> ownedQueuedCreates(
  SyncQueueManager queue, {
  required String table,
  required String? tenantId,
  required String? userId,
}) {
  if (tenantId == null || userId == null) return const [];
  final operations = queue.all
      .where(
        (op) =>
            op.table == table &&
            op.type == SyncOperationType.create &&
            op.tenantId == tenantId &&
            op.userId == userId,
      )
      .toList();
  operations.sort((a, b) => b.timestamp.compareTo(a.timestamp));
  return operations;
}

List<T> mergeQueuedRecords<T>(
  List<T> serverRecords,
  List<T> queuedRecords,
  String Function(T record) idOf,
) {
  final queuedIds = queuedRecords.map(idOf).toSet();
  return [
    ...queuedRecords,
    ...serverRecords.where((record) => !queuedIds.contains(idOf(record))),
  ];
}
