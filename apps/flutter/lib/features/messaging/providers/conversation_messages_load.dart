part of 'conversation_messages_controller.dart';

extension ConversationMessagesLoad on ConversationMessagesController {
  Future<void> loadInitialPage() async {
    try {
      final result = await _repo.listMessages(
        conversationId: conversationId,
        limit: 50,
      );
      if (result.hasMore) {
        // This is only the newest window, not an authoritative whole-thread
        // snapshot. Keep older cached pages for offline scrolling.
        await _persistHistoryBestEffort(result.data);
      } else {
        // The server returned the complete conversation scope (including the
        // empty case), so rows absent from it are authoritative deletions.
        await _replaceHistoryBestEffort(result.data);
      }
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
    final backfilled = <Message>[];
    try {
      final anchorId = _oldestCommittedMessageId();
      final seenCursors = <String>{};
      String? after;
      while (true) {
        final result = await _repo.listMessages(
          conversationId: conversationId,
          after: after,
          limit: 50,
        );
        backfilled.addAll(result.data);
        await _persistHistoryBestEffort(result.data);
        if (_disposed) return;

        final reachedAnchor = anchorId != null &&
            result.data.any((message) => message.id == anchorId);
        final cursor = result.nextCursor;
        if (reachedAnchor ||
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
    } catch (error) {
      if (!_disposed && backfilled.isNotEmpty) _applyBackfill(backfilled);
      debugPrint('[Messages] Reconnect backfill failed: $error');
    } finally {
      _isBackfilling = false;
    }
  }

  String? _oldestCommittedMessageId() {
    Message? oldest;
    for (final message in _state.messages) {
      if (message.id.startsWith('pending_')) continue;
      if (oldest == null ||
          message.createdAt.isBefore(oldest.createdAt) ||
          (message.createdAt == oldest.createdAt &&
              message.id.compareTo(oldest.id) < 0)) {
        oldest = message;
      }
    }
    return oldest?.id;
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
