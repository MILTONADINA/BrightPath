// MessageRecipient and PaginatedMessages, extracted verbatim from
// message_models.dart to honour the Flutter file-size limit. Re-exported from
// message_models.dart so existing import sites keep resolving these types.
import 'message_models.dart';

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

  Map<String, dynamic> toJson() => {
        'id': id,
        'first_name': firstName,
        'last_name': lastName,
        'email': email,
      };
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
