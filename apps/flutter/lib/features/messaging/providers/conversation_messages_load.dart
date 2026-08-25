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
      final metadata = _historyMetadata.withContiguous(
        newestContiguousMessageIds(_fullRefreshRows),
      );
      await _applyHistoryBestEffort(
        messages: _fullRefreshRows,
        responseIsPartialOrCapped: result.hasMore,
        loadToken: token,
        metadata: metadata,
      );
      await _committedAcknowledge?.call(result.data);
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
        _restoreHistoryEvidence(cached!);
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

  void _restoreHistoryEvidence(CachedConversationHistory cachedHistory) {
    _historyMetadata = cachedHistory.metadata;
    if (cachedHistory.metadata.contiguousIds.isNotEmpty) {
      _contiguousHistoryIds.addAll(cachedHistory.metadata.contiguousIds);
      return;
    }
    final cached = cachedHistory.messages;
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
      final metadata = _historyMetadata.withContiguous(
        newestContiguousMessageIds(_fullRefreshRows),
      );
      final token = _initialLoadToken;
      final canReconcile = token?.isCurrent == true;
      final writeToken = canReconcile ? token! : _beginHistoryLoad();
      if (canReconcile) {
        await _applyHistoryBestEffort(
          messages: _fullRefreshRows,
          responseIsPartialOrCapped: result.hasMore,
          loadToken: writeToken,
          metadata: metadata,
        );
      } else {
        await _applyHistoryBestEffort(
          messages: result.data,
          responseIsPartialOrCapped: true,
          loadToken: writeToken,
          metadata: metadata,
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
}
