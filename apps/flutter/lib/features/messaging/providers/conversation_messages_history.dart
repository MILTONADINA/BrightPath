part of 'conversation_messages_controller.dart';

extension ConversationMessagesHistory on ConversationMessagesController {
  Future<CacheApplyOutcome?> _applyHistoryBestEffort({
    required Iterable<Message> messages,
    required bool responseIsPartialOrCapped,
    required CacheLoadToken loadToken,
    required MessageHistoryMetadata metadata,
  }) async {
    try {
      final outcome = await applyAuthoritativeSnapshot<Message>(
        requestSucceeded: true,
        responseIsPartialOrCapped: responseIsPartialOrCapped,
        serverRows: messages,
        keyOf: (message) => message.id,
        coveredRange: entireCacheScope,
        loadToken: loadToken,
        readCached: () async =>
            (await _readHistoryBestEffort())?.messages ?? const [],
        upsertRows: (rows) => _storeHistoryRows(
          rows,
          replace: false,
          metadata: metadata,
        ),
        replaceRows: (rows) => _storeHistoryRows(
          rows,
          replace: true,
          metadata: metadata,
        ),
      );
      if (outcome == CacheApplyOutcome.upserted ||
          outcome == CacheApplyOutcome.reconciled) {
        _historyMetadata = metadata;
      }
      return outcome;
    } catch (error) {
      // A cache-disk failure must not hide a successful server response.
      debugPrint('[Messages] Could not apply conversation history: $error');
      return null;
    }
  }

  Future<void> _persistHistoryBestEffort(Iterable<Message> messages) async {
    try {
      await applyAdditiveCacheRows<Message>(
        durableScope: 'messages:$currentUserId:$conversationId',
        rows: messages,
        keyOf: (message) => message.id,
        upsertRows: (rows) => _storeHistoryRows(rows, replace: false),
      );
    } catch (error) {
      // A cache-disk failure must not hide a committed message.
      debugPrint('[Messages] Could not persist conversation history: $error');
    }
  }

  Future<void> _storeHistoryRows(
    Iterable<Message> messages, {
    required bool replace,
    MessageHistoryMetadata? metadata,
  }) async {
    final store = _historyStore;
    if (store != null) {
      await store(messages, replace: replace, metadata: metadata);
    } else if (replace && _historyReplace != null) {
      await _historyReplace!(messages);
    } else {
      await _historyWrite?.call(messages);
    }
  }

  Future<void> _persistHistoryMetadataBestEffort(
    MessageHistoryMetadata metadata,
  ) async {
    try {
      await _historyStore?.call(
        const <Message>[],
        replace: false,
        metadata: metadata,
      );
      _historyMetadata = metadata;
    } catch (error) {
      debugPrint('[Messages] Could not persist history metadata: $error');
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
