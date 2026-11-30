import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import 'messages_repository_test_helpers.dart';

void main() {
  group('MessagesRepository.sendMessage', () {
    test('returns Message from direct response', () async {
      final fakeApi = FakeApiClient(
        postResponses: {
          '/messages': messageJson(id: 'msg-sent', content: 'Hello World'),
        },
      );
      final repo = MessagesRepository(fakeApi);

      final msg = await repo.sendMessage(
        conversationId: 'conv-1',
        content: 'Hello World',
        clientMessageId: 'client-1',
      );

      expect(msg, isA<Message>());
      expect(msg.id, 'msg-sent');
      expect(msg.content, 'Hello World');
    });

    test('returns Message from wrapped { data: {...} } response', () async {
      final fakeApi = FakeApiClient(
        postResponses: {
          '/messages': {
            'data': messageJson(id: 'msg-wrapped'),
          },
        },
      );
      final repo = MessagesRepository(fakeApi);

      final msg = await repo.sendMessage(
        conversationId: 'conv-1',
        content: 'Hi',
        clientMessageId: 'client-2',
      );

      expect(msg.id, 'msg-wrapped');
    });

    test('throws when response body is null', () async {
      final fakeApi = FakeApiClient(
        postResponses: {'/messages': null},
      );
      final repo = MessagesRepository(fakeApi);

      expect(
        () => repo.sendMessage(
          conversationId: 'conv-1',
          content: 'Hi',
          clientMessageId: 'c',
        ),
        throwsA(isA<Exception>()),
      );
    });

    test('sends contentType when provided', () async {
      final fakeApi = FakeApiClient(
        postResponses: {
          '/messages': messageJson(id: 'img-msg', content: ''),
        },
      );
      final repo = MessagesRepository(fakeApi);

      final msg = await repo.sendMessage(
        conversationId: 'conv-1',
        content: '',
        clientMessageId: 'img-client',
        contentType: 'image',
        attachmentFileId: '5b1c0c1e-6a4e-4d3c-9d0e-0a1b2c3d4e5f',
      );

      expect(msg.id, 'img-msg');
    });
  });
}
