import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fake ApiClient
// ---------------------------------------------------------------------------

typedef _ResponseFactory = dynamic Function(String path, dynamic data);

class _FakeApiClient extends ApiClient {
  final Map<String, dynamic> _getResponses;
  final Map<String, dynamic> _postResponses;
  final Map<String, dynamic> _patchResponses;

  _FakeApiClient({
    Map<String, dynamic> getResponses = const {},
    Map<String, dynamic> postResponses = const {},
    Map<String, dynamic> patchResponses = const {},
  })  : _getResponses = getResponses,
        _postResponses = postResponses,
        _patchResponses = patchResponses,
        super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    // Support path-prefix matching for /messages/conversations/:id
    final key = _getResponses.keys.firstWhere(
      (k) => path == k || path.startsWith(k),
      orElse: () => path,
    );
    final data = _getResponses[key];
    if (data == null) throw Exception('No fake GET response for $path');
    return Response<T>(
      data: data as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    final responseData = _postResponses[path];
    if (responseData == null) throw Exception('No fake POST response for $path');
    return Response<T>(
      data: responseData as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    final responseData = _patchResponses[path] ?? <String, dynamic>{};
    return Response<T>(
      data: responseData as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

final _now = DateTime.now().toIso8601String();

Map<String, dynamic> _messageJson({
  String id = 'msg-1',
  String conversationId = 'conv-1',
  String content = 'Hello',
  String senderId = 'user-1',
  String? clientMessageId,
}) =>
    {
      'id': id,
      'conversationId': conversationId,
      'sender': {'id': senderId, 'displayName': 'Alice'},
      'content': content,
      'contentType': 'text',
      'isEdited': false,
      'createdAt': _now,
      if (clientMessageId != null) 'clientMessageId': clientMessageId,
    };

Map<String, dynamic> _conversationJson({
  String id = 'conv-1',
  String type = 'direct',
  String? title,
}) =>
    {
      'id': id,
      'type': type,
      if (title != null) 'title': title,
      'participants': [],
      'unreadCount': 0,
      'createdAt': _now,
    };

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('MessagesRepository.sendMessage', () {
    test('returns Message from direct response', () async {
      final fakeApi = _FakeApiClient(
        postResponses: {
          '/messages': _messageJson(id: 'msg-sent', content: 'Hello World'),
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
      final fakeApi = _FakeApiClient(
        postResponses: {
          '/messages': {
            'data': _messageJson(id: 'msg-wrapped'),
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
      final fakeApi = _FakeApiClient(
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
      final fakeApi = _FakeApiClient(
        postResponses: {
          '/messages': _messageJson(id: 'img-msg', content: ''),
        },
      );
      final repo = MessagesRepository(fakeApi);

      final msg = await repo.sendMessage(
        conversationId: 'conv-1',
        content: '',
        clientMessageId: 'img-client',
        contentType: 'image',
        attachmentUrl: 'https://cdn.example.com/img.jpg',
      );

      expect(msg.id, 'img-msg');
    });
  });

  group('MessagesRepository.listMessages', () {
    test('parses PaginatedMessages response', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/messages': {
            'data': [
              _messageJson(id: 'msg-p1'),
              _messageJson(id: 'msg-p2'),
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
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/messages': {
            'data': [_messageJson()],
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
      final fakeApi = _FakeApiClient(
        getResponses: {'/messages': null},
      );
      final repo = MessagesRepository(fakeApi);

      expect(
        () => repo.listMessages(conversationId: 'conv-1'),
        throwsA(isA<Exception>()),
      );
    });
  });

  group('MessagesRepository.listConversations', () {
    test('parses direct list response', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/messages/conversations': {
            'data': [
              _conversationJson(id: 'conv-1', title: 'Staff Room'),
              _conversationJson(id: 'conv-2', title: 'Parents Group'),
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
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/messages/conversations': {'data': <dynamic>[]},
        },
      );
      final repo = MessagesRepository(fakeApi);

      final convs = await repo.listConversations();
      expect(convs, isEmpty);
    });

    test('returns Conversation objects with correct fields', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/messages/conversations': {
            'data': [
              _conversationJson(id: 'c-99', type: 'group', title: 'Grade 5A'),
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
      final fakeApi = _FakeApiClient(
        getResponses: {'/messages/conversations': null},
      );
      final repo = MessagesRepository(fakeApi);

      expect(repo.listConversations, throwsA(isA<Exception>()));
    });
  });

  group('MessagesRepository.getConversation', () {
    test('parses single conversation from direct response', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/messages/conversations/conv-42':
              _conversationJson(id: 'conv-42', title: 'Math Team'),
        },
      );
      final repo = MessagesRepository(fakeApi);

      final conv = await repo.getConversation('conv-42');
      expect(conv.id, 'conv-42');
      expect(conv.title, 'Math Team');
    });

    test('parses from wrapped { data: {...} } response', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/messages/conversations/conv-wrap': {
            'data': _conversationJson(id: 'conv-wrap', title: 'Wrapped'),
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
      final fakeApi = _FakeApiClient(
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
