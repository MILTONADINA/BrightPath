import '../../../core/api/api_client.dart';
import '../models/message_models.dart';

/// Repository for messaging API calls through the NestJS backend.
/// All business data flows through the backend — never directly to Supabase.
class MessagesRepository {
  final ApiClient _apiClient;

  MessagesRepository(this._apiClient);

  /// Send a message to a conversation.
  /// Idempotent by clientMessageId.
  Future<Message> sendMessage({
    required String conversationId,
    required String content,
    required String clientMessageId,
    String contentType = 'text',
    String? attachmentUrl,
    String? replyToId,
  }) async {
    final response = await _apiClient.post<Map<String, dynamic>>(
      '/messages',
      data: {
        'conversationId': conversationId,
        'content': content,
        'clientMessageId': clientMessageId,
        'contentType': contentType,
        if (attachmentUrl != null) 'attachmentUrl': attachmentUrl,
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

  /// List the user's conversations.
  Future<List<Conversation>> listConversations() async {
    final response = await _apiClient.get<Map<String, dynamic>>(
      '/messages/conversations',
    );

    final body = response.data;
    if (body == null) throw Exception('Empty response from list conversations');

    // Handle wrapped response { data: [...] } or direct array
    final List<dynamic> list;
    if (body['data'] is List) {
      list = body['data'] as List<dynamic>;
    } else if (body is List) {
      list = body as List<dynamic>;
    } else {
      list = [];
    }

    return list
        .map((c) => Conversation.fromJson(c as Map<String, dynamic>))
        .toList();
  }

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
    if (body == null)
      throw Exception('Empty response from create conversation');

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

  /// Teachers the caller may start a conversation with (tenant-scoped).
  /// Backend: GET /conversations/available-teachers.
  Future<List<MessageRecipient>> availableRecipients() async {
    final response = await _apiClient.get<dynamic>(
      '/conversations/available-teachers',
    );
    final body = response.data;
    final List<dynamic> list;
    if (body is List) {
      list = body;
    } else if (body is Map && body['data'] is List) {
      list = body['data'] as List<dynamic>;
    } else {
      list = const [];
    }
    return list
        .map((e) => MessageRecipient.fromJson(e as Map<String, dynamic>))
        .toList();
  }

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
