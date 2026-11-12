// test/features/messaging/data/message_replay_test.dart
//
// The messageReplayProvider re-issues a queued offline send by reading the
// self-describing op.data and calling MessagesRepository.sendMessage with the
// SAME clientMessageId (backend-deduped → idempotent on retry).

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/features/messaging/data/message_replay.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

import '../../../helpers/fake_secure_storage.dart';

class _IncidentApi extends ApiClient {
  _IncidentApi() : super(storage: FakeSecureStorage());

  final List<({String path, dynamic data})> posts = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

class _FakeRepo implements MessagesRepository {
  final List<Map<String, Object?>> sends = [];
  final List<List<String>> conversations = [];

  @override
  Future<String> createConversation({
    required List<String> participantIds,
    String type = 'direct',
    String? name,
  }) async {
    conversations.add(participantIds);
    return 'conversation-server';
  }

  @override
  Future<Message> sendMessage({
    required String conversationId,
    required String content,
    required String clientMessageId,
    String contentType = 'text',
    String? attachmentUrl,
    String? replyToId,
  }) async {
    sends.add({
      'conversationId': conversationId,
      'content': content,
      'clientMessageId': clientMessageId,
      'contentType': contentType,
      'attachmentUrl': attachmentUrl,
      'replyToId': replyToId,
    });
    return Message(
      id: 'server-1',
      conversationId: conversationId,
      sender: const MessageSender(id: 'me'),
      content: content,
      clientMessageId: clientMessageId,
      createdAt: DateTime(2026, 5, 4),
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnimplementedError('${invocation.memberName} not stubbed');
}

void main() {
  test('messageReplayProvider re-sends the queued op via the repository',
      () async {
    final repo = _FakeRepo();
    final container = ProviderContainer(
      overrides: [messagesRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(container.dispose);

    final replay = container.read(messageReplayProvider);
    await replay(
      SyncOperation(
        id: 'message_c1',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'c1',
        tenantId: '',
        userId: 'user-1',
        data: const {
          'conversationId': 'conv-1',
          'content': 'queued offline',
          'clientMessageId': 'c1',
          'contentType': 'text',
          'attachmentUrl': 'https://cdn/a.png',
          'replyToId': 'parent-1',
        },
      ),
    );

    expect(repo.sends, hasLength(1));
    final s = repo.sends.single;
    expect(s['conversationId'], 'conv-1');
    expect(s['content'], 'queued offline');
    expect(s['clientMessageId'], 'c1'); // idempotency key preserved
    expect(s['contentType'], 'text');
    expect(s['attachmentUrl'], 'https://cdn/a.png');
    expect(s['replyToId'], 'parent-1');
  });

  test('defaults contentType to text and passes null optionals when absent',
      () async {
    final repo = _FakeRepo();
    final container = ProviderContainer(
      overrides: [messagesRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(container.dispose);

    final replay = container.read(messageReplayProvider);
    await replay(
      SyncOperation(
        id: 'message_c2',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'c2',
        tenantId: '',
        data: const {
          'conversationId': 'conv-2',
          'content': 'plain',
          'clientMessageId': 'c2',
        },
      ),
    );

    final s = repo.sends.single;
    expect(s['contentType'], 'text');
    expect(s['attachmentUrl'], isNull);
    expect(s['replyToId'], isNull);
  });

  test('replays an offline direct-conversation create via the real endpoint',
      () async {
    final repo = _FakeRepo();
    final container = ProviderContainer(
      overrides: [messagesRepositoryProvider.overrideWithValue(repo)],
    );
    addTearDown(container.dispose);

    await container.read(messageReplayProvider)(
      SyncOperation(
        id: 'conversation-local-1',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'direct:recipient-1',
        tenantId: 'tenant-1',
        userId: 'user-1',
        data: const {
          'offlineAction': 'createConversation',
          'participantIds': ['recipient-1'],
          'type': 'direct',
        },
      ),
    );

    expect(repo.conversations, [
      ['recipient-1'],
    ]);
    expect(repo.sends, isEmpty);
  });

  test('foreground replay posts a queued incident without channel metadata',
      () async {
    final repo = _FakeRepo();
    final api = _IncidentApi();
    final container = ProviderContainer(
      overrides: [
        messagesRepositoryProvider.overrideWithValue(repo),
        apiClientProvider.overrideWithValue(api),
      ],
    );
    addTearDown(container.dispose);

    await container.read(messageReplayProvider)(
      SyncOperation(
        id: 'incident-local-1',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'security_incident:incident-1',
        tenantId: 'tenant-1',
        userId: 'guard-1',
        data: const {
          offlineActionKey: createSecurityIncidentOfflineAction,
          'id': '018f7777-7777-4777-8777-777777777777',
          'incident_type': 'Theft',
          'severity': 'high',
          'title': 'Stolen bike',
          'description': 'Bike missing',
          'location': 'Parking Lot',
          'occurred_at': '2026-08-10T09:15:00.000Z',
        },
      ),
    );

    expect(api.posts, hasLength(1));
    expect(api.posts.single.path, '/security-ops/incidents');
    final data = api.posts.single.data as Map<String, dynamic>;
    expect(data['id'], '018f7777-7777-4777-8777-777777777777');
    expect(data['occurred_at'], '2026-08-10T09:15:00.000Z');
    expect(data.containsKey(offlineActionKey), isFalse);
    expect(repo.sends, isEmpty);
    expect(repo.conversations, isEmpty);
  });
}
