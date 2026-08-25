part of 'conversation_messages_controller.dart';

extension ConversationMessagesSend on ConversationMessagesController {
  Future<void> sendDurably(
    String content, {
    String contentType = 'text',
    String? attachmentUrl,
    String? replyToId,
  }) async {
    final normalizedContent = content.trim();
    final validationError = validateBoundedSyncText(
      normalizedContent,
      maxLength: messageContentMaxLength,
      requiredMessage: attachmentUrl == null ? 'Message is required' : null,
    );
    if (validationError != null) {
      throw ArgumentError(validationError, 'content');
    }
    final enqueue = _offlineEnqueue;
    final owner = enqueue == null
        ? null
        : (_offlineOwnerScope ??
            () => throw StateError('Offline message ownership is not wired'))();
    final clientMessageId = newMessageClientId();
    final optimistic = buildOptimisticMessage(
      conversationId: conversationId,
      senderId: currentUserId,
      content: normalizedContent,
      contentType: contentType,
      attachmentUrl: attachmentUrl,
      clientMessageId: clientMessageId,
      replyToId: replyToId,
    );
    if (enqueue != null) {
      // The outbox write is the commit point. A bubble is not rendered and the
      // network request is not started until the exact idempotent payload is
      // durable, so process death during POST cannot erase an apparent send.
      await enqueue(
        owner: owner!,
        conversationId: conversationId,
        content: normalizedContent,
        clientMessageId: clientMessageId,
        contentType: contentType,
        attachmentUrl: attachmentUrl,
        replyToId: replyToId,
      );
    }
    _updateState(_state.copyWith(messages: [..._state.messages, optimistic]));
    if (enqueue != null && _maySendNow?.call(clientMessageId) == false) {
      // An earlier durable send in this conversation owns the stream head. The
      // common drain will deliver both in monotonic enqueue order.
      return;
    }

    try {
      final sent = await _repo.sendMessage(
        conversationId: conversationId,
        content: normalizedContent,
        clientMessageId: clientMessageId,
        contentType: contentType,
        attachmentUrl: attachmentUrl,
        replyToId: replyToId,
      );
      await _persistHistoryBestEffort([sent]);
      await _acknowledgeBestEffort(clientMessageId);
      _updateState(
        _state.copyWith(
          messages: _state.messages
              .map((m) => m.clientMessageId == clientMessageId ? sent : m)
              .toList(),
        ),
      );
    } catch (error) {
      if (enqueue != null && isRetryableSendError(error)) {
        return;
      }
      await _acknowledgeBestEffort(clientMessageId);
      _updateState(
        _state.copyWith(
          messages: _state.messages
              .where((message) => message.clientMessageId != clientMessageId)
              .toList(),
        ),
      );
      rethrow;
    }
  }

  Future<void> _acknowledgeBestEffort(String clientMessageId) async {
    try {
      await _offlineAcknowledge?.call(clientMessageId);
    } catch (error) {
      // The POST is idempotent by clientMessageId. Retaining the outbox entry
      // after an acknowledgement-storage failure safely replays the same send.
      debugPrint('[Messages] Could not acknowledge outbox entry: $error');
    }
  }
}
