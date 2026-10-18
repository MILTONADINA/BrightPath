part of 'conversation_messages_controller.dart';

extension ConversationMessagesRead on ConversationMessagesController {
  Future<void> markAsRead() async {
    if (_state.messages.isEmpty) return;
    final lastMessage = _state.messages.last;
    if (lastMessage.id.startsWith('pending_')) return;
    try {
      await _repo.markAsRead(
        conversationId: conversationId,
        lastReadMessageId: lastMessage.id,
      );
    } catch (_) {
      // Read receipts do not block the message view; the next hint/refetch
      // reconciles authoritative receipt state.
    }
  }
}
