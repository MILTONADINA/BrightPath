import '../../../core/offline/legacy_attachment_url_intent.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_replay_actions.dart';
import '../repositories/messages_repository.dart';

typedef SecurityIncidentReplay = Future<void> Function(
  Map<String, dynamic> body,
);
typedef TransportCaptureReplay = Future<void> Function(
  Map<String, dynamic> queued,
);

/// Typed actions sharing the existing `messages` replay channel. SyncService
/// already routes that channel to the real messaging API instead of the
/// backend's intentionally rejected generic `/sync/record/messages` endpoint.
/// Replays a chat send, conversation create, or security incident through its
/// canonical endpoint. Each create carries a server-deduplicated identity.
Future<void> replayMessageChannelOperation(
  MessagesRepository repository,
  SyncOperation operation, {
  SecurityIncidentReplay? createIncident,
  TransportCaptureReplay? transportCapture,
}) async {
  final data = operation.data;
  if (transportOfflineActions.contains(data[offlineActionKey])) {
    if (transportCapture == null) {
      throw StateError('Transport capture replay is not configured');
    }
    // The queued map keeps its action so the API routes it by allowlist.
    await transportCapture(Map<String, dynamic>.from(data));
    return;
  }
  if (data[offlineActionKey] == createSecurityIncidentOfflineAction) {
    if (createIncident == null) {
      throw StateError('Security incident replay is not configured');
    }
    final payload = Map<String, dynamic>.from(data)..remove(offlineActionKey);
    await createIncident(payload);
    return;
  }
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

  // Feature 09 FR-025: a legacy intent holding a URL is never replayed.
  if (data.containsKey('attachmentUrl')) {
    throw const LegacyAttachmentUrlIntent();
  }
  await repository.sendMessage(
    conversationId: data['conversationId'] as String,
    content: data['content'] as String,
    clientMessageId: data['clientMessageId'] as String,
    contentType: (data['contentType'] as String?) ?? 'text',
    attachmentFileId: data['attachmentFileId'] as String?,
    replyToId: data['replyToId'] as String?,
  );
}
