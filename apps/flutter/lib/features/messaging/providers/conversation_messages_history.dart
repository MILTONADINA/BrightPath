part of 'conversation_messages_controller.dart';

extension ConversationMessagesHistory on ConversationMessagesController {
  Future<void> _persistHistoryBestEffort(Iterable<Message> messages) async {
    try {
      await _historyWrite?.call(messages);
    } catch (error) {
      // A cache-disk failure must not hide a successful server response.
      debugPrint('[Messages] Could not persist conversation history: $error');
    }
  }

  Future<void> _replaceHistoryBestEffort(Iterable<Message> messages) async {
    try {
      final replace = _historyReplace;
      if (replace != null) {
        await replace(messages);
      } else {
        await _historyWrite?.call(messages);
      }
    } catch (error) {
      debugPrint('[Messages] Could not replace conversation history: $error');
    }
  }

  Future<CachedConversationHistory?> _readHistoryBestEffort() async {
    try {
      return await _historyRead?.call();
    } catch (error) {
      debugPrint('[Messages] Could not read conversation history: $error');
      return null;
    }
  }
}
