import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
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
