import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_read_model_handoff.dart';
import '../models/message_models.dart';

Future<void> acknowledgeMessageHandoffs(
  SyncQueueManager queue,
  Iterable<Message> rows,
) {
  final clientIds =
      rows.map((row) => row.clientMessageId).whereType<String>().toSet();
  return acknowledgeCommittedWhere(
    queue,
    (operation) =>
        operation.table == 'messages' &&
        operation.data['clientMessageId'] is String &&
        clientIds.contains(operation.data['clientMessageId']),
  );
}
