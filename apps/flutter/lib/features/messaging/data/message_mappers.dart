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
      createdAt: DateTime.now(),
    );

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
      createdAt: r['created_at'] != null
          ? DateTime.parse(r['created_at'] as String)
          : DateTime.now(),
    );
