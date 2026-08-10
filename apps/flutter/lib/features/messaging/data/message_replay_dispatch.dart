import '../../../core/offline/sync_queue.dart';
import '../repositories/messages_repository.dart';

/// Typed actions sharing the existing `messages` replay channel. SyncService
/// already routes that channel to the real messaging API instead of the
/// backend's intentionally rejected generic `/sync/record/messages` endpoint.
const offlineActionKey = 'offlineAction';
const createConversationOfflineAction = 'createConversation';

/// Replays either a normal queued chat send or a queued direct-conversation
/// create. Direct creation is server-deduplicated by its participant set, so a
/// response lost after commit can safely replay without creating a duplicate.
Future<void> replayMessageChannelOperation(
  MessagesRepository repository,
  SyncOperation operation,
) async {
  final data = operation.data;
  if (data[offlineActionKey] == createConversationOfflineAction) {
    final rawParticipants = data['participantIds'];
    if (rawParticipants is! List) {
      throw const FormatException(
        'Queued conversation has no participants',
      );
    }
    final participantIds = rawParticipants.whereType<String>().toList();
    if (participantIds.length != rawParticipants.length ||
        participantIds.isEmpty) {
      throw const FormatException(
        'Queued conversation participants are invalid',
      );
    }
    await repository.createConversation(
      participantIds: participantIds,
      type: (data['type'] as String?) ?? 'direct',
      name: data['name'] as String?,
    );
    return;
  }

  await repository.sendMessage(
    conversationId: data['conversationId'] as String,
    content: data['content'] as String,
    clientMessageId: data['clientMessageId'] as String,
    contentType: (data['contentType'] as String?) ?? 'text',
    attachmentUrl: data['attachmentUrl'] as String?,
    replyToId: data['replyToId'] as String?,
  );
}
