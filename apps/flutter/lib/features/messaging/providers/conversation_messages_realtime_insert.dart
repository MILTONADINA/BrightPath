part of 'conversation_messages_controller.dart';

extension ConversationMessagesRealtimeInsert on ConversationMessagesController {
  void _handleRealtimeInsert(Map<String, dynamic> newRecord) {
    if (realtimeMessageNeedsCanonicalHydration(newRecord)) {
      // Preserve an optimistic attachment until the guarded endpoint hydrates a
      // fresh signed URL and the complete recipient-specific representation.
      unawaited(_backfillLatest());
      return;
    }
    final next = applyRealtimeInsert(_state.messages, newRecord, currentUserId);
    if (next == null) return;
    _updateState(_state.copyWith(messages: next));
    final id = newRecord['id'];
    final committed = next.where((message) => message.id == id).toList();
    if (committed.isNotEmpty) unawaited(_persistHistoryBestEffort(committed));
  }
}
