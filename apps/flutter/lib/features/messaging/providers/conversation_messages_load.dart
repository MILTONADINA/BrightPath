part of 'conversation_messages_controller.dart';

extension ConversationMessagesLoad on ConversationMessagesController {
  Future<void> loadInitialPage() async {
    try {
      final result = await _repo.listMessages(
        conversationId: conversationId,
        limit: 50,
      );
      await _persistHistoryBestEffort(result.data);
      if (_disposed) return;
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
    } catch (error) {
      final cached =
          isOfflineDioError(error) ? await _readHistoryBestEffort() : null;
      if (_disposed) return;
      final messages = cached?.isAvailable == true
          ? mergeConversationMessages(cached!.messages, _state.messages)
          : _state.messages;
      _updateState(
        _state.copyWith(
          messages: messages,
          isLoading: false,
          hasMore: cached?.isAvailable == true ? false : _state.hasMore,
          error: cached?.isAvailable == true && messages.isEmpty ? null : error,
        ),
      );
    }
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
      await _persistHistoryBestEffort(result.data);
      if (_disposed) return;
      _nextCursor = result.nextCursor;
      _updateState(
        _state.copyWith(
          messages: [...result.data.reversed, ..._state.messages],
          isLoadingMore: false,
          hasMore: result.hasMore,
        ),
      );
    } catch (_) {
      if (!_disposed) {
        _updateState(_state.copyWith(isLoadingMore: false));
      }
    }
  }

  Future<void> _backfillLatest() async {
    if (_disposed || _state.isLoading || _isBackfilling) return;
    _isBackfilling = true;
    try {
      final result = await _repo.listMessages(
        conversationId: conversationId,
        limit: 50,
      );
      await _persistHistoryBestEffort(result.data);
      if (_disposed) return;
      final messages = mergeConversationMessages(
        result.data.reversed,
        _state.messages,
      )..sort((a, b) {
          final byTime = a.createdAt.compareTo(b.createdAt);
          return byTime != 0 ? byTime : a.id.compareTo(b.id);
        });
      _updateState(_state.copyWith(messages: messages));
    } catch (error) {
      debugPrint('[Messages] Reconnect backfill failed: $error');
    } finally {
      _isBackfilling = false;
    }
  }
}
