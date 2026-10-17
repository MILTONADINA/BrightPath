part of 'conversation_messages_controller.dart';

const _messageBackfillRequestLimit = 4;

extension ConversationMessagesBackfill on ConversationMessagesController {
  Future<bool> _backfillLatest() async {
    if (_disposed) return true;
    if (_state.isLoading || _isBackfilling) return false;
    _isBackfilling = true;
    final token = _beginHistoryLoad();
    final budget = CacheRequestBudget(_messageBackfillRequestLimit);
    final backfilled = <Message>[];
    final savedContinuation = _historyMetadata.backfillCursor;
    final savedHeadAnchor = Set<String>.of(
      _historyMetadata.pendingNewestIds,
    );
    var isBridgingHead =
        savedContinuation != null && savedHeadAnchor.isNotEmpty;
    var knownIds = Set<String>.of(
      isBridgingHead ? savedHeadAnchor : _contiguousHistoryIds,
    );
    final seenCursors = <String>{};
    var pendingNewest = isBridgingHead
        ? <String>[]
        : List<String>.of(_historyMetadata.pendingNewestIds);
    // The API cursor names the last RETURNED row, so passing it as `after` is
    // EXCLUSIVE. A resumed historical cursor must therefore be passed through
    // unchanged; every reconnect first starts at null to cover the live head.
    String? after = isBridgingHead ? null : savedContinuation;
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
        final bridgedSavedHead = isBridgingHead && reachedOverlap;
        final allHistoryComplete = (!isBridgingHead && segmentComplete) ||
            (isBridgingHead && reachedTerminal);
        final nextMetadata = allHistoryComplete
            ? _historyMetadata.withContiguous(pendingNewest)
            : bridgedSavedHead
                ? _historyMetadata.withContinuation(
                    cursor: savedContinuation!,
                    pendingNewestIds: pendingNewest,
                  )
                : isBridgingHead
                    ? _historyMetadata
                    : repeatedCursor
                        ? _historyMetadata.clearContinuation()
                        : _historyMetadata.withContinuation(
                            cursor: cursor!,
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
        if (_disposed || !token.isCurrent) return true;
        if (allHistoryComplete) {
          _contiguousHistoryIds
            ..clear()
            ..addAll(nextMetadata.contiguousIds);
        }
        if (allHistoryComplete || repeatedCursor) break;
        if (bridgedSavedHead) {
          // The newly fetched head is now joined to the prior head anchor.
          // Resume the older gap independently without treating that anchor as
          // proof that the historical continuation is also complete.
          isBridgingHead = false;
          knownIds = Set<String>.of(_contiguousHistoryIds);
          seenCursors.clear();
          after = savedContinuation;
          continue;
        }
        after = cursor;
      }
      _applyBackfill(backfilled);
      return true;
    } catch (error) {
      if (!_disposed && backfilled.isNotEmpty) _applyBackfill(backfilled);
      debugPrint('[Messages] Reconnect backfill failed: $error');
      return false;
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
