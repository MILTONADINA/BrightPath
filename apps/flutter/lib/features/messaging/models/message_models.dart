// Data models for the real-time messaging feature.
// Maps to backend DTOs from messages module (Batch 10.3).
//
// MessageRecipient and PaginatedMessages were extracted to
// message_extra_models.dart to honour the Flutter file-size limit; they are
// re-exported below so existing `import '.../message_models.dart'` sites keep
// resolving those types unchanged.
export 'message_extra_models.dart';

class Message {
  final String id;
  final String conversationId;
  final MessageSender sender;
  final String content;
  final String contentType;
  /// Display-only, issued by the server on a read. Never a send input: a send
  /// carries `attachmentFileId` of a confirmed file (feature 09 FR-025).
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

// MessageRecipient and PaginatedMessages live in message_extra_models.dart
// (extracted for the Flutter file-size limit) and are re-exported via the
// `export` directive at the top of this file.
