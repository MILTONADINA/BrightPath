part of 'conversation_messages_controller.dart';

extension ConversationMessagesLoad on ConversationMessagesController {
  Future<void> loadInitialPage() async {
    final token = _beginHistoryLoad();
    _initialLoadToken = token;
    _fullRefreshRows.clear();
    try {
      final result = await _repo.listMessages(
        conversationId: conversationId,
        limit: 50,
      );
      _fullRefreshRows.addAll(result.data);
      await _applyHistoryBestEffort(
        messages: _fullRefreshRows,
        responseIsPartialOrCapped: result.hasMore,
        loadToken: token,
      );
      if (_disposed) return;
      _contiguousHistoryIds.addAll(result.data.map((message) => message.id));
      _nextCursor = result.nextCursor;
      _updateState(
        _state.copyWith(
          messages: mergeConversationMessages(
            result.data.reversed,
            _state.messages,
          ),
          isLoading: false,
          hasMore: result.hasMore,
        ),
      );
      if (!result.hasMore) {
        _finishHistoryLoad(token);
        _initialLoadToken = null;
      }
    } catch (error) {
      final cached =
          isOfflineDioError(error) ? await _readHistoryBestEffort() : null;
      if (_disposed) return;
      final messages = cached?.isAvailable == true
          ? mergeConversationMessages(cached!.messages, _state.messages)
          : _state.messages;
      if (cached?.isAvailable == true) {
        _restoreConservativeHistoryAnchor(cached!.messages);
      }
      _updateState(
        _state.copyWith(
          messages: messages,
          isLoading: false,
          hasMore: cached?.isAvailable == true ? false : _state.hasMore,
          error: cached?.isAvailable == true && messages.isEmpty ? null : error,
        ),
      );
      _finishHistoryLoad(token);
      if (identical(_initialLoadToken, token)) _initialLoadToken = null;
    }
  }

  void _restoreConservativeHistoryAnchor(Iterable<Message> cached) {
    Message? oldest;
    for (final message in cached) {
      if (message.id.startsWith('pending_')) continue;
      if (oldest == null ||
          message.createdAt.isBefore(oldest.createdAt) ||
          (message.createdAt == oldest.createdAt &&
              message.id.compareTo(oldest.id) < 0)) {
        oldest = message;
      }
    }
    if (oldest != null) _contiguousHistoryIds.add(oldest.id);
  }

  Future<void> loadMorePage() async {
    if (_state.isLoadingMore || !_state.hasMore || _nextCursor == null) return;
    _updateState(_state.copyWith(isLoadingMore: true));
    try {
      final result = await _repo.listMessages(
        conversationId: conversationId,
        after: _nextCursor,
        limit: 50,
      );
      _fullRefreshRows.addAll(result.data);
      final token = _initialLoadToken;
      final canReconcile = token?.isCurrent == true;
      final writeToken = canReconcile ? token! : _beginHistoryLoad();
      if (canReconcile) {
        await _applyHistoryBestEffort(
          messages: _fullRefreshRows,
          responseIsPartialOrCapped: result.hasMore,
          loadToken: writeToken,
        );
      } else {
        await _applyHistoryBestEffort(
          messages: result.data,
          responseIsPartialOrCapped: true,
          loadToken: writeToken,
        );
        _finishHistoryLoad(writeToken);
      }
      if (_disposed) return;
      _contiguousHistoryIds.addAll(result.data.map((message) => message.id));
      _nextCursor = result.nextCursor;
      _updateState(
        _state.copyWith(
          messages: [...result.data.reversed, ..._state.messages],
          isLoadingMore: false,
          hasMore: result.hasMore,
        ),
      );
      if (!result.hasMore) {
        if (token != null) _finishHistoryLoad(token);
        _initialLoadToken = null;
      }
    } catch (_) {
      if (!_disposed) {
        _updateState(_state.copyWith(isLoadingMore: false));
      }
    }
  }

  Future<void> _backfillLatest() async {
    if (_disposed || _state.isLoading || _isBackfilling) return;
    _isBackfilling = true;
    final token = _beginHistoryLoad();
    final backfilled = <Message>[];
    try {
      final knownIds = Set<String>.of(_contiguousHistoryIds);
      final seenCursors = <String>{};
      String? after;
      while (true) {
        final result = await _repo.listMessages(
          conversationId: conversationId,
          after: after,
          limit: 50,
        );
        backfilled.addAll(result.data);
        await _applyHistoryBestEffort(
          messages: result.data,
          responseIsPartialOrCapped: true,
          loadToken: token,
        );
        if (_disposed) return;

        final reachedOverlap = firstContiguousOverlap<Message>(
              page: result.data,
              knownKeys: knownIds,
              keyOf: (message) => message.id,
            ) !=
            null;
        final cursor = result.nextCursor;
        if (reachedOverlap ||
            !result.hasMore ||
            result.data.isEmpty ||
            cursor == null ||
            cursor.isEmpty ||
            !seenCursors.add(cursor)) {
          break;
        }
        after = cursor;
      }
      _applyBackfill(backfilled);
      _contiguousHistoryIds.addAll(
        backfilled
            .where((message) => !message.id.startsWith('pending_'))
            .map((message) => message.id),
      );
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
