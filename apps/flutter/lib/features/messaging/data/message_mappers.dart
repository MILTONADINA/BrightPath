import '../models/message_models.dart';

/// Pure [Message] constructors used by [ConversationMessagesController].
/// Extracted here to keep that controller under its file-size budget.

/// The optimistic placeholder shown immediately while a send is in flight
/// (id `pending_<clientMessageId>`).
Message buildOptimisticMessage({
  required String conversationId,
  required String senderId,
  required String content,
  required String clientMessageId,
  String contentType = 'text',
  String? attachmentUrl,
  String? replyToId,
  DateTime? createdAt,
}) =>
    Message(
      id: 'pending_$clientMessageId',
      conversationId: conversationId,
      sender: MessageSender(id: senderId),
      content: content,
      contentType: contentType,
      attachmentUrl: attachmentUrl,
      clientMessageId: clientMessageId,
      replyToId: replyToId,
      createdAt: createdAt ?? DateTime.now(),
    );

/// Merge the server page with locally queued messages. A server row is
/// authoritative when it carries the same client-generated id, while local
/// rows not returned by the page remain visible. Both ids are deduplicated so
/// a replay/realtime race cannot render the same send twice.
List<Message> mergeConversationMessages(
  Iterable<Message> serverMessages,
  Iterable<Message> localMessages,
) {
  final merged = <Message>[];
  final ids = <String>{};
  final clientIds = <String>{};

  void add(Message message) {
    final clientId = message.clientMessageId;
    if (ids.contains(message.id) ||
        (clientId != null && clientIds.contains(clientId))) {
      return;
    }
    ids.add(message.id);
    if (clientId != null) clientIds.add(clientId);
    merged.add(message);
  }

  serverMessages.forEach(add);
  localMessages.forEach(add);
  return merged;
}

/// Compute the message list after a Supabase realtime INSERT, or null when
/// nothing changes. An OWN message reconciles the optimistic
/// `pending_<clientMessageId>` bubble with the committed server row — the
/// offline-drain replay commits the send out-of-band and never notifies the
/// controller, so without this the bubble stays 'pending' on-screen. A message
/// from someone else is appended (deduped by id).
List<Message>? applyRealtimeInsert(
  List<Message> messages,
  Map<String, dynamic> newRecord,
  String currentUserId,
) {
  final message = messageFromRealtimeRecord(newRecord);
  if ((newRecord['sender_id'] as String?) == currentUserId) {
    final cid = message.clientMessageId;
    final hasPending = cid != null &&
        messages.any(
          (m) => m.clientMessageId == cid && m.id.startsWith('pending_'),
        );
    if (hasPending) {
      return messages
          .map(
            (m) => (m.clientMessageId == cid && m.id.startsWith('pending_'))
                ? message
                : m,
          )
          .toList();
    }
    // No local pending bubble: an own-message sent from ANOTHER device, or
    // drained from the offline queue after this controller was recreated.
    // Fall through to the id-dedup + append path so it isn't silently dropped.
    // The normal online-send case is already reconciled via the HTTP response
    // (its server id is present), so the dedup below prevents a double-insert.
  }
  if (messages.any((m) => m.id == message.id)) return null;
  return [...messages, message];
}

/// Private BrightPath attachments are stored as durable fileId/path metadata.
/// Realtime cannot mint the guarded signed URL the HTTP mapper supplies, so the
/// controller must hydrate canonically instead of caching a blank replacement.
bool realtimeMessageNeedsCanonicalHydration(Map<String, dynamic> record) {
  final attachments = record['attachments'];
  if (attachments is! Map) return false;
  final hasPrivateIdentity = attachments['fileId'] is String ||
      attachments['file_id'] is String ||
      attachments['path'] is String;
  final hasRenderableUrl =
      attachments['url'] is String && (attachments['url'] as String).isNotEmpty;
  return hasPrivateIdentity && !hasRenderableUrl;
}

/// Build a [Message] from a Supabase realtime `conversation_messages` INSERT
/// payload (snake_case columns).
Message messageFromRealtimeRecord(Map<String, dynamic> r) => Message(
      id: r['id'] as String,
      conversationId: r['conversation_id'] as String,
      sender: MessageSender(id: r['sender_id'] as String? ?? ''),
      content: r['content'] as String? ?? '',
      contentType: r['message_type'] as String? ?? 'text',
      replyToId: r['reply_to_id'] as String?,
      isEdited: r['is_edited'] as bool? ?? false,
      // The attachment URL lives under the jsonb `attachments` column
      // (attachments.url) — the HTTP mapper exposes it as attachmentUrl. Without
      // reading it here, a live-pushed image/file message renders with no
      // attachment until a full HTTP refetch (and reconcile drops the sender's
      // own optimistic URL too).
      attachmentUrl: r['attachments'] is Map
          ? (r['attachments'] as Map)['url'] as String?
          : null,
      // Carry client_message_id so an own-message INSERT can reconcile the
      // optimistic pending bubble (offline-drain replay).
      clientMessageId: r['client_message_id'] as String?,
      createdAt: r['created_at'] != null
          ? DateTime.parse(r['created_at'] as String)
          : DateTime.now(),
    );
