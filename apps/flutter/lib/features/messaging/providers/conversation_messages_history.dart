part of 'conversation_messages_controller.dart';

extension ConversationMessagesHistory on ConversationMessagesController {
  Future<void> _applyHistoryBestEffort({
    required Iterable<Message> messages,
    required bool responseIsPartialOrCapped,
    required CacheLoadToken loadToken,
  }) async {
    try {
      await applyAuthoritativeSnapshot<Message>(
        requestSucceeded: true,
        responseIsPartialOrCapped: responseIsPartialOrCapped,
        serverRows: messages,
        keyOf: (message) => message.id,
        coveredRange: entireCacheScope,
        loadToken: loadToken,
        readCached: () async =>
            (await _readHistoryBestEffort())?.messages ?? const [],
        upsertRows: (rows) async => _historyWrite?.call(rows),
        replaceRows: (rows) async {
          final replace = _historyReplace;
          if (replace != null) {
            await replace(rows);
          } else {
            await _historyWrite?.call(rows);
          }
        },
      );
    } catch (error) {
      // A cache-disk failure must not hide a successful server response.
      debugPrint('[Messages] Could not apply conversation history: $error');
    }
  }

  Future<void> _persistHistoryBestEffort(Iterable<Message> messages) async {
    final token = _beginHistoryLoad();
    try {
      await _applyHistoryBestEffort(
        messages: messages,
        responseIsPartialOrCapped: true,
        loadToken: token,
      );
    } finally {
      _finishHistoryLoad(token);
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
