part of 'conversation_messages_controller.dart';

extension ConversationMessagesSend on ConversationMessagesController {
  Future<void> sendMessage(
    String content, {
    String contentType = 'text',
    String? attachmentUrl,
    String? replyToId,
  }) async {
    final enqueue = _offlineEnqueue;
    final owner = enqueue == null
        ? null
        : (_offlineOwnerScope ??
            () => throw StateError('Offline message ownership is not wired'))();
    final clientMessageId =
        '${currentUserId}_${DateTime.now().millisecondsSinceEpoch}';
    final optimistic = buildOptimisticMessage(
      conversationId: conversationId,
      senderId: currentUserId,
      content: content,
      contentType: contentType,
      attachmentUrl: attachmentUrl,
      clientMessageId: clientMessageId,
      replyToId: replyToId,
    );
    _updateState(_state.copyWith(messages: [..._state.messages, optimistic]));

    try {
      final sent = await _repo.sendMessage(
        conversationId: conversationId,
        content: content,
        clientMessageId: clientMessageId,
        contentType: contentType,
        attachmentUrl: attachmentUrl,
        replyToId: replyToId,
      );
      _updateState(
        _state.copyWith(
          messages: _state.messages
              .map((m) => m.clientMessageId == clientMessageId ? sent : m)
              .toList(),
        ),
      );
    } catch (error) {
      if (enqueue != null && isOfflineSendError(error)) {
        try {
          await enqueue(
            owner: owner!,
            conversationId: conversationId,
            content: content,
            clientMessageId: clientMessageId,
            contentType: contentType,
            attachmentUrl: attachmentUrl,
            replyToId: replyToId,
          );
          return;
        } catch (_) {
          // The optimistic message is rolled back below if durability failed.
        }
      }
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
}
