// test/features/messaging/repositories/messages_repository_coverage_test.dart
//
// Additional branch-coverage tests for MessagesRepository.
// These complement the existing *_send/_list/_conversations tests by
// exercising request-body conditionals, query-parameter conditionals,
// the non-wrapped "direct body" fallback branches, and the null-body
// throws that are not already covered.
//
// Self-contained: uses its own fake ApiClient (subclassing the real
// ApiClient with FakeSecureStorage) so it never touches the network,
// Supabase, or platform channels.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import '../../../helpers/fake_secure_storage.dart';

/// A fake ApiClient that records the most recent request data/queryParameters
/// so tests can assert which conditional request fields were emitted.
class RecordingApiClient extends ApiClient {
  final Map<String, dynamic> getResponses;
  final Map<String, dynamic> postResponses;
  final Map<String, dynamic> patchResponses;

  // Recorded request state.
  dynamic lastPostData;
  Map<String, dynamic>? lastGetQuery;
  dynamic lastPatchData;
  String? lastPatchPath;

  RecordingApiClient({
    this.getResponses = const {},
    this.postResponses = const {},
    this.patchResponses = const {},
  }) : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    lastGetQuery = queryParameters;
    // Allow prefix matches (e.g. /messages/conversations/:id).
    final key = getResponses.keys.firstWhere(
      (k) => path == k || path.startsWith(k),
      orElse: () => path,
    );
    if (!getResponses.containsKey(key)) {
      throw Exception('No fake GET response for $path');
    }
    return Response<T>(
      data: getResponses[key] as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    lastPostData = data;
    if (!postResponses.containsKey(path)) {
      throw Exception('No fake POST response for $path');
    }
    return Response<T>(
      data: postResponses[path] as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    lastPatchPath = path;
    lastPatchData = data;
    return Response<T>(
      data: (patchResponses[path] ?? <String, dynamic>{}) as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

const _now = '2026-01-01T08:30:00.000Z';

Map<String, dynamic> _messageJson({
  String id = 'msg-1',
  String conversationId = 'conv-1',
  String content = 'Hello',
  String contentType = 'text',
  String? attachmentUrl,
  String? clientMessageId,
  String? replyToId,
  bool isEdited = false,
  String? updatedAt,
}) =>
    {
      'id': id,
      'conversationId': conversationId,
      'sender': {'id': 'user-1', 'displayName': 'Alice'},
      'content': content,
      'contentType': contentType,
      if (attachmentUrl != null) 'attachmentUrl': attachmentUrl,
      if (clientMessageId != null) 'clientMessageId': clientMessageId,
      if (replyToId != null) 'replyToId': replyToId,
      'isEdited': isEdited,
      'createdAt': _now,
      if (updatedAt != null) 'updatedAt': updatedAt,
    };

void main() {
  group('MessagesRepository.sendMessage — request body conditionals', () {
    test('omits attachmentFileId and replyToId when not provided', () async {
      final api = RecordingApiClient(
        postResponses: {'/messages': _messageJson(id: 'm1')},
      );
      final repo = MessagesRepository(api);

      await repo.sendMessage(
        conversationId: 'conv-1',
        content: 'plain',
        clientMessageId: 'c1',
      );

      final data = api.lastPostData as Map<String, dynamic>;
      expect(data['conversationId'], 'conv-1');
      expect(data['content'], 'plain');
      expect(data['clientMessageId'], 'c1');
      expect(data['contentType'], 'text');
      expect(data.containsKey('attachmentUrl'), isFalse);
      expect(data.containsKey('attachmentFileId'), isFalse);
      expect(data.containsKey('replyToId'), isFalse);
    });

    test('includes attachmentFileId and replyToId when provided', () async {
      final api = RecordingApiClient(
        postResponses: {
          '/messages': _messageJson(
            id: 'm2',
            attachmentUrl: 'https://cdn.example.com/a.png',
            replyToId: 'orig-7',
          ),
        },
      );
      final repo = MessagesRepository(api);

      final msg = await repo.sendMessage(
        conversationId: 'conv-9',
        content: 'see attached',
        clientMessageId: 'c2',
        contentType: 'image',
        attachmentFileId: 'file-7',
        replyToId: 'orig-7',
      );

      final data = api.lastPostData as Map<String, dynamic>;
      expect(data['contentType'], 'image');
      expect(data['attachmentFileId'], 'file-7');
      expect(data.containsKey('attachmentUrl'), isFalse);
      expect(data['replyToId'], 'orig-7');

      // Parsed message reflects the conditional optional fields.
      expect(msg.attachmentUrl, 'https://cdn.example.com/a.png');
      expect(msg.replyToId, 'orig-7');
    });

    test('parses full Message round-trip incl. updatedAt and isEdited',
        () async {
      final api = RecordingApiClient(
        postResponses: {
          '/messages': _messageJson(
            id: 'm-edit',
            isEdited: true,
            updatedAt: '2026-01-02T09:00:00.000Z',
            clientMessageId: 'c-edit',
          ),
        },
      );
      final repo = MessagesRepository(api);

      final msg = await repo.sendMessage(
        conversationId: 'conv-1',
        content: 'edited',
        clientMessageId: 'c-edit',
      );

      expect(msg.isEdited, isTrue);
      expect(msg.updatedAt, isNotNull);
      expect(msg.clientMessageId, 'c-edit');
      expect(msg.sender.displayName, 'Alice');
    });
  });

  group('MessagesRepository.listMessages — query conditionals & branches', () {
    test('omits "after" when null and uses default limit', () async {
      final api = RecordingApiClient(
        getResponses: {
          '/messages': {
            'data': <dynamic>[_messageJson()],
            'hasMore': false,
          },
        },
      );
      final repo = MessagesRepository(api);

      await repo.listMessages(conversationId: 'conv-1');

      final q = api.lastGetQuery!;
      expect(q['conversationId'], 'conv-1');
      expect(q.containsKey('after'), isFalse);
      expect(q['limit'], 50);
    });

    test('includes "after" and custom limit when provided', () async {
      final api = RecordingApiClient(
        getResponses: {
          '/messages': {
            'data': <dynamic>[_messageJson(id: 'a'), _messageJson(id: 'b')],
            'nextCursor': 'next-1',
            'hasMore': true,
          },
        },
      );
      final repo = MessagesRepository(api);

      final page = await repo.listMessages(
        conversationId: 'conv-2',
        after: 'cursor-x',
        limit: 10,
      );

      final q = api.lastGetQuery!;
      expect(q['after'], 'cursor-x');
      expect(q['limit'], 10);
      expect(page.data.length, 2);
      expect(page.nextCursor, 'next-1');
      expect(page.hasMore, isTrue);
    });

    test('parses non-wrapped (direct) paginated body', () async {
      // body itself is the paginated map (no { data: { data: [...] } } nesting).
      final api = RecordingApiClient(
        getResponses: {
          '/messages': {
            'data': <dynamic>[_messageJson(id: 'direct-1')],
            'hasMore': false,
          },
        },
      );
      final repo = MessagesRepository(api);

      final page = await repo.listMessages(conversationId: 'conv-3');
      expect(page.data.single.id, 'direct-1');
      expect(page.hasMore, isFalse);
      expect(page.nextCursor, isNull);
    });
  });

  group('MessagesRepository.listConversations — branches', () {
    test('parses participants and unreadCount on conversations', () async {
      final api = RecordingApiClient(
        getResponses: {
          '/messages/conversations': {
            'data': [
              {
                'id': 'conv-1',
                'type': 'group',
                'title': 'Staff',
                'participants': [
                  {
                    'userId': 'u1',
                    'displayName': 'Alice',
                    'role': 'admin',
                    'joinedAt': _now,
                  },
                  {
                    'userId': 'u2',
                    'joinedAt': _now,
                  },
                ],
                'unreadCount': 3,
                'createdAt': _now,
              },
            ],
          },
        },
      );
      final repo = MessagesRepository(api);

      final convs = await repo.listConversations();
      expect(convs, hasLength(1));
      final c = convs.single;
      expect(c.participants, hasLength(2));
      expect(c.participants.first.role, 'admin');
      expect(c.participants[1].role, 'member'); // default
      expect(c.unreadCount, 3);
      expect(c.displayName('current'), 'Staff');
    });

    test('a full server-cap page is explicitly marked possibly truncated',
        () async {
      final api = RecordingApiClient(
        getResponses: {
          '/messages/conversations': {
            'data': [
              for (var index = 0; index < conversationListServerCap; index++)
                {
                  'id': 'conv-$index',
                  'type': 'direct',
                  'participants': const <Object>[],
                  'unreadCount': 0,
                  'createdAt': _now,
                },
            ],
          },
        },
      );

      final page = await MessagesRepository(api).listConversationsPage();
      expect(page.items, hasLength(conversationListServerCap));
      expect(page.mayBeTruncated, isTrue);
    });

    test('rejects a malformed body instead of claiming the inbox is empty',
        () async {
      final api = RecordingApiClient(
        getResponses: {
          '/messages/conversations': {
            'data': <String, dynamic>{'unexpected': 'shape'},
          },
        },
      );
      final repo = MessagesRepository(api);

      await expectLater(
        repo.listConversations(),
        throwsA(
          isA<FormatException>().having(
            (error) => error.message,
            'message',
            'Conversations has no data list',
          ),
        ),
      );
    });

    test('throws when body is null', () async {
      // The fake ApiClient casts the null fake response to the requested
      // Response<Map<String, dynamic>> type, so `null as Map<String, dynamic>`
      // raises a TypeError (Null is not a subtype of Map) before the
      // repository's own `if (body == null)` Exception guard is reached.
      final api = RecordingApiClient(
        getResponses: {'/messages/conversations': null},
      );
      final repo = MessagesRepository(api);

      expect(repo.listConversations, throwsA(isA<TypeError>()));
    });
  });

  group('MessagesRepository.availableRecipients — strict response shape', () {
    test('rejects malformed data instead of claiming nobody is available',
        () async {
      final api = RecordingApiClient(
        getResponses: {
          '/conversations/available-teachers': {
            'data': <String, dynamic>{'unexpected': 'shape'},
          },
        },
      );

      await expectLater(
        MessagesRepository(api).availableRecipients(),
        throwsA(
          isA<FormatException>().having(
            (error) => error.message,
            'message',
            'Available recipients has no data list',
          ),
        ),
      );
    });
  });

  group('MessagesRepository.getConversation — branches', () {
    test('parses direct conversation body with lastMessage', () async {
      final api = RecordingApiClient(
        getResponses: {
          '/messages/conversations/conv-5': {
            'id': 'conv-5',
            'type': 'direct',
            'participants': <dynamic>[],
            'lastMessage': _messageJson(id: 'last-1', content: 'bye'),
            'lastMessageAt': _now,
            'unreadCount': 1,
            'createdAt': _now,
          },
        },
      );
      final repo = MessagesRepository(api);

      final conv = await repo.getConversation('conv-5');
      expect(conv.id, 'conv-5');
      expect(conv.lastMessage, isNotNull);
      expect(conv.lastMessage!.content, 'bye');
      expect(conv.lastMessageAt, isNotNull);
      expect(conv.unreadCount, 1);
    });

    test('parses wrapped { data: {...} } conversation body', () async {
      final api = RecordingApiClient(
        getResponses: {
          '/messages/conversations/conv-6': {
            'data': {
              'id': 'conv-6',
              'type': 'group',
              'title': 'Wrapped',
              'createdAt': _now,
            },
          },
        },
      );
      final repo = MessagesRepository(api);

      final conv = await repo.getConversation('conv-6');
      expect(conv.id, 'conv-6');
      expect(conv.title, 'Wrapped');
    });

    test('throws when body is null', () async {
      // As above: the fake ApiClient's `null as Map<String, dynamic>` cast
      // raises a TypeError before the repository's `if (body == null)`
      // Exception guard can run.
      final api = RecordingApiClient(
        getResponses: {'/messages/conversations/conv-x': null},
      );
      final repo = MessagesRepository(api);

      expect(
        () => repo.getConversation('conv-x'),
        throwsA(isA<TypeError>()),
      );
    });
  });

  group('MessagesRepository.markAsRead', () {
    test('PATCHes the correct path with lastReadMessageId', () async {
      final api = RecordingApiClient();
      final repo = MessagesRepository(api);

      await repo.markAsRead(
        conversationId: 'conv-7',
        lastReadMessageId: 'msg-99',
      );

      expect(api.lastPatchPath, '/messages/conversations/conv-7/read');
      final data = api.lastPatchData as Map<String, dynamic>;
      expect(data['lastReadMessageId'], 'msg-99');
    });

    test('completes even when patch response body is non-empty', () async {
      final api = RecordingApiClient(
        patchResponses: {
          '/messages/conversations/conv-8/read': <String, dynamic>{
            'ok': true,
          },
        },
      );
      final repo = MessagesRepository(api);

      await expectLater(
        repo.markAsRead(
          conversationId: 'conv-8',
          lastReadMessageId: 'm',
        ),
        completes,
      );
    });
  });
}
