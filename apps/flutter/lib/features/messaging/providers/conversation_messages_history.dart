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
    try {
      // Realtime and send confirmations are additive facts, not snapshots.
      // They must not claim the full-history scope and supersede an in-flight
      // initial/backfill load that still owns authoritative reconciliation.
      await _historyWrite?.call(messages);
    } catch (error) {
      // A cache-disk failure must not hide a committed message.
      debugPrint('[Messages] Could not persist conversation history: $error');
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
