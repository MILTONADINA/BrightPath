import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import 'messages_repository_test_helpers.dart';

void main() {
  group('MessagesRepository.listMessages', () {
    test('parses PaginatedMessages response', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/messages': {
            'data': [
              messageJson(id: 'msg-p1'),
              messageJson(id: 'msg-p2'),
            ],
            'nextCursor': 'cursor-abc',
            'hasMore': true,
          },
        },
      );
      final repo = MessagesRepository(fakeApi);

      final paginated =
          await repo.listMessages(conversationId: 'conv-1');

      expect(paginated, isA<PaginatedMessages>());
      expect(paginated.data.length, 2);
      expect(paginated.nextCursor, 'cursor-abc');
      expect(paginated.hasMore, isTrue);
    });

    test('hasMore is false when no more messages', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/messages': {
            'data': [messageJson()],
            'nextCursor': null,
            'hasMore': false,
          },
        },
      );
      final repo = MessagesRepository(fakeApi);

      final paginated = await repo.listMessages(conversationId: 'conv-1');
      expect(paginated.hasMore, isFalse);
      expect(paginated.nextCursor, isNull);
    });

    test('throws when response body is null', () async {
      final fakeApi = FakeApiClient(
        getResponses: {'/messages': null},
      );
      final repo = MessagesRepository(fakeApi);

      expect(
        () => repo.listMessages(conversationId: 'conv-1'),
        throwsA(isA<Exception>()),
      );
    });
  });
}
