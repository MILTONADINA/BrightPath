// test/features/messaging/data/message_replay_test.dart
//
// The messageReplayProvider re-issues a queued offline send by reading the
// self-describing op.data and calling MessagesRepository.sendMessage with the
// SAME clientMessageId (backend-deduped → idempotent on retry).

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/messaging/data/message_replay.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/providers/messages_providers.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';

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
}
