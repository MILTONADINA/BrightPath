import '../models/message_models.dart';

// ── Messages State ─────────────────────────────────────────────────────

class ConversationMessagesState {
  final List<Message> messages;
  final bool isLoading;
  final bool hasMore;
  final bool isLoadingMore;
  final Object? error;

  const ConversationMessagesState({
    this.messages = const [],
    this.isLoading = true,
    this.hasMore = true,
    this.isLoadingMore = false,
    this.error,
  });

  ConversationMessagesState copyWith({
    List<Message>? messages,
    bool? isLoading,
    bool? hasMore,
    bool? isLoadingMore,
    Object? error,
  }) =>
      ConversationMessagesState(
        messages: messages ?? this.messages,
        isLoading: isLoading ?? this.isLoading,
        hasMore: hasMore ?? this.hasMore,
        isLoadingMore: isLoadingMore ?? this.isLoadingMore,
        error: error,
      );
}
