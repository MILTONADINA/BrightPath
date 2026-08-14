part of 'conversation_messages_controller.dart';

const _messageBackfillRequestLimit = 4;

extension ConversationMessagesBackfill on ConversationMessagesController {
  Future<void> _backfillLatest() async {
    if (_disposed || _state.isLoading || _isBackfilling) return;
    _isBackfilling = true;
    final token = _beginHistoryLoad();
    final budget = CacheRequestBudget(_messageBackfillRequestLimit);
    final backfilled = <Message>[];
    final knownIds = Set<String>.of(_contiguousHistoryIds);
    final seenCursors = <String>{};
    var pendingNewest = List<String>.of(
      _historyMetadata.pendingNewestIds,
    );
    String? after = _historyMetadata.backfillCursor;
    try {
      while (budget.claim()) {
        final result = await _repo.listMessages(
          conversationId: conversationId,
          after: after,
          limit: 50,
        );
        backfilled.addAll(result.data);
        if (pendingNewest.isEmpty) {
          pendingNewest = newestContiguousMessageIds(result.data);
        }
        final reachedOverlap = firstContiguousOverlap<Message>(
              page: result.data,
              knownKeys: knownIds,
              keyOf: (message) => message.id,
            ) !=
            null;
        final cursor = result.nextCursor;
        final validCursor = cursor != null && cursor.isNotEmpty;
        final repeatedCursor = validCursor && !seenCursors.add(cursor);
        final reachedTerminal =
            !result.hasMore || result.data.isEmpty || !validCursor;
        final segmentComplete = reachedOverlap || reachedTerminal;
        final nextMetadata = segmentComplete
            ? _historyMetadata.withContiguous(pendingNewest)
            : repeatedCursor
                ? _historyMetadata.clearContinuation()
                : _historyMetadata.withContinuation(
                    cursor: cursor,
                    pendingNewestIds: pendingNewest,
                  );
        final outcome = await _applyHistoryBestEffort(
          messages: result.data,
          responseIsPartialOrCapped: true,
          loadToken: token,
          metadata: nextMetadata,
        );
        if (outcome == CacheApplyOutcome.noChange) {
          await _persistHistoryMetadataBestEffort(nextMetadata);
        }
        if (_disposed || !token.isCurrent) return;
        if (segmentComplete) {
          _contiguousHistoryIds
            ..clear()
            ..addAll(nextMetadata.contiguousIds);
        }
        if (segmentComplete || repeatedCursor) break;
        after = cursor;
      }
      _applyBackfill(backfilled);
    } catch (error) {
      if (!_disposed && backfilled.isNotEmpty) _applyBackfill(backfilled);
      debugPrint('[Messages] Reconnect backfill failed: $error');
    } finally {
      _finishHistoryLoad(token);
      _isBackfilling = false;
    }
  }

  void _applyBackfill(Iterable<Message> backfilled) {
    final messages = mergeConversationMessages(
      backfilled.toList().reversed,
      _state.messages,
    )..sort((a, b) {
        final byTime = a.createdAt.compareTo(b.createdAt);
        return byTime != 0 ? byTime : a.id.compareTo(b.id);
      });
    _updateState(_state.copyWith(messages: messages));
  }
}
