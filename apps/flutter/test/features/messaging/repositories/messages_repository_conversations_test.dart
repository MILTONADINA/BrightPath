import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import 'messages_repository_test_helpers.dart';

void main() {
  group('MessagesRepository.listConversations', () {
    test('parses direct list response', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/messages/conversations': {
            'data': [
              conversationJson(id: 'conv-1', title: 'Staff Room'),
              conversationJson(id: 'conv-2', title: 'Parents Group'),
            ],
          },
        },
      );
      final repo = MessagesRepository(fakeApi);

      final convs = await repo.listConversations();
      expect(convs.length, 2);
      expect(convs[0].id, 'conv-1');
      expect(convs[1].id, 'conv-2');
    });

    test('returns empty list when data is empty', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/messages/conversations': {'data': <dynamic>[]},
        },
      );
      final repo = MessagesRepository(fakeApi);

      final convs = await repo.listConversations();
      expect(convs, isEmpty);
    });

    test('returns Conversation objects with correct fields', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/messages/conversations': {
            'data': [
              conversationJson(id: 'c-99', type: 'group', title: 'Grade 5A'),
            ],
          },
        },
      );
      final repo = MessagesRepository(fakeApi);

      final convs = await repo.listConversations();
      final conv = convs.first;
      expect(conv, isA<Conversation>());
      expect(conv.id, 'c-99');
      expect(conv.type, 'group');
      expect(conv.title, 'Grade 5A');
    });

    test('throws when response body is null', () async {
      final fakeApi = FakeApiClient(
        getResponses: {'/messages/conversations': null},
      );
      final repo = MessagesRepository(fakeApi);

      expect(repo.listConversations, throwsA(isA<Exception>()));
    });
  });

  group('MessagesRepository.getConversation', () {
    test('parses single conversation from direct response', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/messages/conversations/conv-42':
              conversationJson(id: 'conv-42', title: 'Math Team'),
        },
      );
      final repo = MessagesRepository(fakeApi);

      final conv = await repo.getConversation('conv-42');
      expect(conv.id, 'conv-42');
      expect(conv.title, 'Math Team');
    });

    test('parses from wrapped { data: {...} } response', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/messages/conversations/conv-wrap': {
            'data': conversationJson(id: 'conv-wrap', title: 'Wrapped'),
          },
        },
      );
      final repo = MessagesRepository(fakeApi);

      final conv = await repo.getConversation('conv-wrap');
      expect(conv.id, 'conv-wrap');
      expect(conv.title, 'Wrapped');
    });
  });

  group('MessagesRepository.markAsRead', () {
    test('completes without error', () async {
      final fakeApi = FakeApiClient(
        patchResponses: {
          '/messages/conversations/conv-1/read': <String, dynamic>{},
        },
      );
      final repo = MessagesRepository(fakeApi);

      await expectLater(
        repo.markAsRead(
          conversationId: 'conv-1',
          lastReadMessageId: 'msg-last',
        ),
        completes,
      );
    });
  });
}
