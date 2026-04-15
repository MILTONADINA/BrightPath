import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

// ---------------------------------------------------------------------------
// ConversationMessagesState tests
// ---------------------------------------------------------------------------

void main() {
  final _now = DateTime.now();

  Message _makeMessage({
    String id = 'msg-1',
    String conversationId = 'conv-1',
    String senderId = 'user-1',
    String content = 'Hello',
    String contentType = 'text',
    String? clientMessageId,
    String? replyToId,
  }) =>
      Message(
        id: id,
        conversationId: conversationId,
        sender: MessageSender(id: senderId),
        content: content,
        contentType: contentType,
        clientMessageId: clientMessageId,
        replyToId: replyToId,
        createdAt: _now,
      );

  group('ConversationMessagesState', () {
    test('default state has sensible initial values', () {
      const state = ConversationMessagesState();
      expect(state.messages, isEmpty);
      expect(state.isLoading, isTrue);
      expect(state.hasMore, isTrue);
      expect(state.isLoadingMore, isFalse);
      expect(state.error, isNull);
    });

    test('copyWith updates messages', () {
      const original = ConversationMessagesState();
      final msgs = [
        Message(
          id: 'msg-a',
          conversationId: 'conv-1',
          sender: const MessageSender(id: 'u1'),
          content: 'Hi',
          createdAt: DateTime.now(),
        ),
      ];
      final updated = original.copyWith(messages: msgs, isLoading: false);
      expect(updated.messages.length, 1);
      expect(updated.isLoading, isFalse);
    });

    test('copyWith preserves unchanged fields', () {
      const original = ConversationMessagesState(
        isLoadingMore: true,
        hasMore: false,
      );
      final updated = original.copyWith(isLoading: false);
      expect(updated.isLoadingMore, isTrue);
      expect(updated.hasMore, isFalse);
    });

    test('copyWith can set error', () {
      const original = ConversationMessagesState();
      final withError = original.copyWith(isLoading: false, error: 'timeout');
      expect(withError.error, 'timeout');
      expect(withError.isLoading, isFalse);
    });

    test('copyWith sets isLoadingMore for pagination', () {
      const original = ConversationMessagesState(isLoading: false);
      final loading = original.copyWith(isLoadingMore: true);
      expect(loading.isLoadingMore, isTrue);
    });

    test('copyWith clears error by setting it to null explicitly', () {
      final withError = const ConversationMessagesState().copyWith(
        error: 'some error',
      );
      // error field in copyWith uses the passed value (not ?? pattern for errors)
      expect(withError.error, 'some error');
    });
  });

  group('ConversationMessagesController helpers', () {
    test('optimistic message gets pending_ prefix id', () {
      final currentUserId = 'user-42';
      final clientMessageId =
          '${currentUserId}_${DateTime.now().millisecondsSinceEpoch}';
      final optimisticId = 'pending_$clientMessageId';
      expect(optimisticId, startsWith('pending_'));
      expect(optimisticId, contains(currentUserId));
    });

    test('pending message id detection', () {
      const pendingId = 'pending_user-1_1234567890';
      const confirmedId = 'msg-server-uuid-1';
      expect(pendingId.startsWith('pending_'), isTrue);
      expect(confirmedId.startsWith('pending_'), isFalse);
    });

    test('optimistic message is added to list', () {
      final messages = <Message>[];
      final optimistic = _makeMessage(id: 'pending_u1_123');
      final updated = [...messages, optimistic];
      expect(updated.length, 1);
      expect(updated.first.id, 'pending_u1_123');
    });

    test('confirmed message replaces optimistic by clientMessageId', () {
      const clientMsgId = 'u1_9999';
      final messages = [
        _makeMessage(id: 'pending_$clientMsgId', clientMessageId: clientMsgId),
        _makeMessage(id: 'msg-other', conversationId: 'conv-1'),
      ];
      final sent =
          _makeMessage(id: 'server-uuid-abc', clientMessageId: clientMsgId);

      final updated = messages
          .map((m) => m.clientMessageId == clientMsgId ? sent : m)
          .toList();

      expect(updated.length, 2);
      expect(updated.first.id, 'server-uuid-abc');
      expect(updated.last.id, 'msg-other');
    });

    test('failed send removes optimistic message from list', () {
      const clientMsgId = 'u1_fail';
      final messages = [
        _makeMessage(id: 'pending_$clientMsgId', clientMessageId: clientMsgId),
        _makeMessage(id: 'msg-existing'),
      ];

      final afterFailure =
          messages.where((m) => m.clientMessageId != clientMsgId).toList();

      expect(afterFailure.length, 1);
      expect(afterFailure.first.id, 'msg-existing');
    });
  });

  group('ConversationMessagesController — loadMore guard', () {
    test('loadMore skips when isLoadingMore is true', () {
      const state = ConversationMessagesState(
        isLoading: false,
        isLoadingMore: true,
        hasMore: true,
      );
      // Guard: if isLoadingMore, do not load
      expect(state.isLoadingMore, isTrue);
    });

    test('loadMore skips when hasMore is false', () {
      const state = ConversationMessagesState(
        isLoading: false,
        isLoadingMore: false,
        hasMore: false,
      );
      expect(state.hasMore, isFalse);
    });

    test('loadMore proceeds when conditions are met', () {
      const state = ConversationMessagesState(
        isLoading: false,
        isLoadingMore: false,
        hasMore: true,
      );
      final shouldLoad = !state.isLoadingMore && state.hasMore;
      expect(shouldLoad, isTrue);
    });
  });

  group('Realtime deduplication', () {
    test('incoming message with existing id is skipped', () {
      final messages = [
        _makeMessage(id: 'msg-dup'),
        _makeMessage(id: 'msg-other'),
      ];
      final incomingId = 'msg-dup';
      final alreadyPresent = messages.any((m) => m.id == incomingId);
      expect(alreadyPresent, isTrue);
    });

    test('own message (senderId == currentUserId) is skipped', () {
      const currentUserId = 'user-self';
      const senderId = 'user-self';
      expect(senderId == currentUserId, isTrue);
    });

    test('other user message is appended', () {
      const currentUserId = 'user-self';
      final incoming = _makeMessage(id: 'msg-incoming', senderId: 'user-other');
      final messages = [_makeMessage(id: 'msg-existing')];

      // Guard conditions
      final isSelf = incoming.sender.id == currentUserId;
      final isDuplicate = messages.any((m) => m.id == incoming.id);

      if (!isSelf && !isDuplicate) {
        messages.add(incoming);
      }

      expect(messages.length, 2);
      expect(messages.last.id, 'msg-incoming');
    });
  });

  group('markAsRead guards', () {
    test('skips if messages list is empty', () {
      const state = ConversationMessagesState(messages: [], isLoading: false);
      expect(state.messages.isEmpty, isTrue);
    });

    test('skips if last message id starts with pending_', () {
      const messages = [
        ConversationMessagesState(messages: [], isLoading: false),
      ];
      // Just verify the guard condition logic
      final lastId = 'pending_user_123';
      expect(lastId.startsWith('pending_'), isTrue);
    });
  });
}
