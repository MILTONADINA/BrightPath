// Data models for the real-time messaging feature.
// Maps to backend DTOs from messages module (Batch 10.3).

class Message {
  final String id;
  final String conversationId;
  final MessageSender sender;
  final String content;
  final String contentType;
  final String? attachmentUrl;
  final String? clientMessageId;
  final String? replyToId;
  final bool isEdited;
  final DateTime createdAt;
  final DateTime? updatedAt;

  const Message({
    required this.id,
    required this.conversationId,
    required this.sender,
    required this.content,
    this.contentType = 'text',
    this.attachmentUrl,
    this.clientMessageId,
    this.replyToId,
    this.isEdited = false,
    required this.createdAt,
    this.updatedAt,
  });

  factory Message.fromJson(Map<String, dynamic> json) {
    return Message(
      id: json['id'] as String,
      conversationId: json['conversationId'] as String,
      sender: MessageSender.fromJson(json['sender'] as Map<String, dynamic>),
      content: json['content'] as String,
      contentType: json['contentType'] as String? ?? 'text',
      attachmentUrl: json['attachmentUrl'] as String?,
      clientMessageId: json['clientMessageId'] as String?,
      replyToId: json['replyToId'] as String?,
      isEdited: json['isEdited'] as bool? ?? false,
      createdAt: DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] != null
          ? DateTime.parse(json['updatedAt'] as String)
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'conversationId': conversationId,
        'sender': sender.toJson(),
        'content': content,
        'contentType': contentType,
        'attachmentUrl': attachmentUrl,
        'clientMessageId': clientMessageId,
        'replyToId': replyToId,
        'isEdited': isEdited,
        'createdAt': createdAt.toIso8601String(),
        'updatedAt': updatedAt?.toIso8601String(),
      };
}

class MessageSender {
  final String id;
  final String? displayName;

  const MessageSender({required this.id, this.displayName});

  factory MessageSender.fromJson(Map<String, dynamic> json) {
    return MessageSender(
      id: json['id'] as String,
      displayName: json['displayName'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'displayName': displayName,
      };
}

class Conversation {
  final String id;
  final String type;
  final String? title;
  final List<ConversationParticipant> participants;
  final Message? lastMessage;
  final DateTime? lastMessageAt;
  final int unreadCount;
  final DateTime createdAt;

  const Conversation({
    required this.id,
    this.type = 'direct',
    this.title,
    this.participants = const [],
    this.lastMessage,
    this.lastMessageAt,
    this.unreadCount = 0,
    required this.createdAt,
  });

  factory Conversation.fromJson(Map<String, dynamic> json) {
    return Conversation(
      id: json['id'] as String,
      type: json['type'] as String? ?? 'direct',
      title: json['title'] as String?,
      participants: (json['participants'] as List<dynamic>?)
              ?.map((p) =>
                  ConversationParticipant.fromJson(p as Map<String, dynamic>),)
              .toList() ??
          [],
      lastMessage: json['lastMessage'] != null
          ? Message.fromJson(json['lastMessage'] as Map<String, dynamic>)
          : null,
      lastMessageAt: json['lastMessageAt'] != null
          ? DateTime.parse(json['lastMessageAt'] as String)
          : null,
      unreadCount: json['unreadCount'] as int? ?? 0,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

  /// Display name for the conversation.
  /// For direct conversations, shows the other participant's name.
  /// For group conversations, shows the title.
  String displayName(String currentUserId) {
    if (title != null && title!.isNotEmpty) return title!;
    if (type == 'direct') {
      final other = participants.where((p) => p.userId != currentUserId);
      if (other.isNotEmpty) {
        return other.first.displayName ?? 'Unknown';
      }
    }
    return 'Conversation';
  }
}

class ConversationParticipant {
  final String userId;
  final String? displayName;
  final String role;
  final DateTime joinedAt;

  const ConversationParticipant({
    required this.userId,
    this.displayName,
    this.role = 'member',
    required this.joinedAt,
  });

  factory ConversationParticipant.fromJson(Map<String, dynamic> json) {
    return ConversationParticipant(
      userId: json['userId'] as String,
      displayName: json['displayName'] as String?,
      role: json['role'] as String? ?? 'member',
      joinedAt: DateTime.parse(json['joinedAt'] as String),
    );
  }
}

/// A person the current user can start a conversation with.
/// Maps the backend GET /conversations/available-teachers shape.
class MessageRecipient {
  final String id;
  final String firstName;
  final String lastName;
  final String email;

  const MessageRecipient({
    required this.id,
    this.firstName = '',
    this.lastName = '',
    this.email = '',
  });

  String get displayName {
    final name = '$firstName $lastName'.trim();
    return name.isNotEmpty ? name : (email.isNotEmpty ? email : 'Unknown');
  }

  factory MessageRecipient.fromJson(Map<String, dynamic> json) {
    return MessageRecipient(
      id: json['id'] as String,
      firstName: json['first_name'] as String? ?? '',
      lastName: json['last_name'] as String? ?? '',
      email: json['email'] as String? ?? '',
    );
  }
}

class PaginatedMessages {
  final List<Message> data;
  final String? nextCursor;
  final bool hasMore;

  const PaginatedMessages({
    required this.data,
    this.nextCursor,
    this.hasMore = false,
  });

  factory PaginatedMessages.fromJson(Map<String, dynamic> json) {
    return PaginatedMessages(
      data: (json['data'] as List<dynamic>)
          .map((m) => Message.fromJson(m as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
      hasMore: json['hasMore'] as bool? ?? false,
    );
  }
}
