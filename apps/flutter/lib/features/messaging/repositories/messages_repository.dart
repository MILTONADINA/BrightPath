import '../../../core/api/api_client.dart';
import '../../../core/api/strict_data_list.dart';
import '../models/message_models.dart';
import 'capped_list_result.dart';

export 'capped_list_result.dart'
    show
        CappedListResult,
        conversationListServerCap,
        availableRecipientsServerCap;

/// Repository for messaging API calls through the NestJS backend.
/// All business data flows through the backend — never directly to Supabase.
class MessagesRepository {
  final ApiClient _apiClient;

  MessagesRepository(this._apiClient);

  /// Send a message to a conversation.
  /// Idempotent by clientMessageId. An attachment is the id of an already
  /// confirmed file (Feature 15 lifecycle); a URL is never sent (FR-025).
  Future<Message> sendMessage({
    required String conversationId,
    required String content,
    required String clientMessageId,
    String contentType = 'text',
    String? attachmentFileId,
    String? replyToId,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/messages',
      data: {
        'conversationId': conversationId,
        'content': content,
        'clientMessageId': clientMessageId,
        'contentType': contentType,
        if (attachmentFileId != null) 'attachmentFileId': attachmentFileId,
        if (replyToId != null) 'replyToId': replyToId,
      },
    );

    final body = response.data;
    if (body == null) throw Exception('Empty response from send message');

    // Handle wrapped response format { data: ... }
    final messageData = body['data'] is Map<String, dynamic>
        ? body['data'] as Map<String, dynamic>
        : body;
    return Message.fromJson(messageData);
  }

  /// List messages for a conversation with cursor-based pagination.
  ///
  /// `nextCursor` identifies the last row returned by the API. Passing that
  /// opaque value back as [after] excludes the boundary row from the next page.
  Future<PaginatedMessages> listMessages({
    required String conversationId,
    String? after,
    int limit = 50,
  }) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/messages',
      queryParameters: {
        'conversationId': conversationId,
        if (after != null) 'after': after,
        'limit': limit,
      },
    );

    final body = response.data;
    if (body == null) throw Exception('Empty response from list messages');

    final messagesData = body['data'] is Map<String, dynamic>
        ? body['data'] as Map<String, dynamic>
        : body;
    return PaginatedMessages.fromJson(messagesData);
  }

  /// List the user's conversations, stating whether the server's cap may have
  /// truncated the answer.
  ///
  /// The endpoint takes no page/limit/cursor and publishes no `meta`, so a
  /// full-cap response is the only truncation signal that exists. Reading it as
  /// the complete set hid conversations 101+ by `last_message_at` from any
  /// admin or year-head busy enough to have them — with no indicator, so the
  /// messages in them were simply never answered.
  Future<CappedListResult<Conversation>> listConversationsPage() async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/messages/conversations',
    );

    final body = response.data;
    if (body == null) throw Exception('Empty response from list conversations');

    // A 200 whose shape is not the documented envelope is contract drift or an
    // error body through a proxy — never evidence of an empty inbox.
    final rows = parseStrictDataList(body, responseName: 'Conversations');
    return CappedListResult.againstCap(
      rows.map(Conversation.fromJson).toList(),
      conversationListServerCap,
    );
  }

  /// List the user's conversations.
  ///
  /// Callers that render the list are expected to move to
  /// [listConversationsPage] so they can show the truncation this drops.
  Future<List<Conversation>> listConversations() async =>
      (await listConversationsPage()).items;

  /// Create a new direct or group conversation.
  ///
  /// Backend: POST /conversations (ConversationsCrudController) with
  /// CreateConversationDto { type, name?, participant_ids }. The creator is
  /// added as a participant automatically. Returns the new conversation id.
  Future<String> createConversation({
    required List<String> participantIds,
    String type = 'direct',
    String? name,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/conversations',
      data: {
        'type': type,
        if (name != null && name.isNotEmpty) 'name': name,
        'participant_ids': participantIds,
      },
    );

    final body = response.data;
    if (body == null) {
      throw Exception('Empty response from create conversation');
    }

    // Handle wrapped response { data: { id, ... } } or a bare object.
    final created = body['data'] is Map<String, dynamic>
        ? body['data'] as Map<String, dynamic>
        : body;
    final id = created['id'];
    if (id is! String || id.isEmpty) {
      throw Exception('Create conversation returned no id');
    }
    return id;
  }

  /// Teachers the caller may start a conversation with (tenant-scoped), with
  /// the same explicit truncation as [listConversationsPage].
  /// Backend: GET /conversations/available-teachers.
  Future<CappedListResult<MessageRecipient>> availableRecipientsPage() async {
    final response = await _apiClient.get<dynamic>(
      '/conversations/available-teachers',
    );
    // An unrecognised 200 body used to render as "there is nobody you may
    // message", which a parent reads as a fact about the school.
    final rows = parseStrictDataList(
      response.data,
      responseName: 'Available recipients',
    );
    return CappedListResult.againstCap(
      rows.map(MessageRecipient.fromJson).toList(),
      availableRecipientsServerCap,
    );
  }

  /// Teachers the caller may start a conversation with (tenant-scoped).
  Future<List<MessageRecipient>> availableRecipients() async =>
      (await availableRecipientsPage()).items;

  /// Get conversation details.
  Future<Conversation> getConversation(String conversationId) async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/messages/conversations/$conversationId',
    );

    final body = response.data;
    if (body == null) throw Exception('Empty response from get conversation');

    final convData = body['data'] is Map<String, dynamic>
        ? body['data'] as Map<String, dynamic>
        : body;
    return Conversation.fromJson(convData);
  }

  /// Mark messages as read up to a specific message.
  Future<void> markAsRead({
    required String conversationId,
    required String lastReadMessageId,
  }) async {
    await _apiClient.patch<Map<String, dynamic>>(
      '/messages/conversations/$conversationId/read',
      data: {'lastReadMessageId': lastReadMessageId},
    );
  }
}
