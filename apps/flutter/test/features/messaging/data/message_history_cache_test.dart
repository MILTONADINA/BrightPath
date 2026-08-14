import 'package:brightpath/core/database/app_database.dart' show AppDatabase;
import 'package:brightpath/features/messaging/data/message_history_cache.dart';
import 'package:brightpath/features/messaging/data/message_history_metadata.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

Message _message(
  String id,
  String conversationId, {
  String content = 'cached message',
}) =>
    Message(
      id: id,
      conversationId: conversationId,
      sender: const MessageSender(id: 'sender-1'),
      content: content,
      createdAt: DateTime.utc(2026, 8, 10),
    );

void main() {
  late AppDatabase db;
  late MessageHistoryCache cache;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    cache = MessageHistoryCache(db.messagesDao);
  });
  tearDown(() => db.close());

  test('history is fenced by tenant, user, and conversation', () async {
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [_message('message-1', 'conversation-a')],
    );
    final owner = await cache.read(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
    );
    expect(owner.messages, isNotEmpty);
    expect(owner.messages.single.id, 'message-1');

    for (final scope in [
      ('tenant-a', 'user-b', 'conversation-a'),
      ('tenant-a', 'user-a', 'conversation-b'),
      ('tenant-b', 'user-a', 'conversation-a'),
    ]) {
      final foreign = await cache.read(
        tenantId: scope.$1,
        userId: scope.$2,
        conversationId: scope.$3,
      );
      expect(foreign.messages, isEmpty);
      expect(foreign.isAvailable, isFalse);
    }
  });

  test('an authoritative empty conversation has a durable marker', () async {
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'empty-conversation',
      messages: const [],
    );

    final empty = await cache.read(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'empty-conversation',
    );
    expect(empty.messages, isEmpty);
    expect(empty.cachedAt, isNotNull);
    expect(empty.isAvailable, isTrue);
  });

  test('[R101-6 regression] replacement prunes messages absent from refresh',
      () async {
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [
        _message('deleted-message', 'conversation-a', content: 'must vanish'),
        _message('retained-message', 'conversation-a', content: 'old payload'),
      ],
    );
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [
        _message(
          'retained-message',
          'conversation-a',
          content: 'authoritative update',
        ),
        _message('new-message', 'conversation-a', content: 'new row'),
      ],
      replace: true,
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
    );
    expect(refreshed.messages, hasLength(2));
    expect(refreshed.messages.map((message) => message.id).toSet(), {
      'retained-message',
      'new-message',
    });
    expect(
      refreshed.messages
          .singleWhere((message) => message.id == 'retained-message')
          .content,
      'authoritative update',
    );
    expect(
      refreshed.messages.any((message) => message.id == 'deleted-message'),
      isFalse,
    );
  });

  test('[R101-6 regression] authoritative empty replacement clears messages',
      () async {
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [_message('deleted-message', 'conversation-a')],
    );
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: const [],
      replace: true,
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
    );
    expect(refreshed.messages, isEmpty);
    expect(refreshed.messages.length, 0);
    expect(refreshed.isAvailable, isTrue);
  });

  test('[R101-6 preservation] offline read serves tagged appended history',
      () async {
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [
        _message('offline-a', 'conversation-a', content: 'cached alpha'),
      ],
    );
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [
        _message('offline-b', 'conversation-a', content: 'cached beta'),
      ],
    );

    final offline = await cache.read(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
    );
    expect(offline.messages, hasLength(2));
    expect(offline.messages.map((message) => message.id), [
      'offline-a',
      'offline-b',
    ]);
    expect(offline.messages.map((message) => message.content), [
      'cached alpha',
      'cached beta',
    ]);
  });

  test('[R101-7] contiguous segment and continuation metadata round-trip',
      () async {
    const metadata = MessageHistoryMetadata(
      contiguousIds: ['newest-2', 'newest-1'],
      backfillCursor: 'cursor-after-200',
      pendingNewestIds: ['downloaded-newest-2', 'downloaded-newest-1'],
    );
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [
        _message('newest-1', 'conversation-a', content: 'tagged one'),
        _message('newest-2', 'conversation-a', content: 'tagged two'),
      ],
      metadata: metadata,
    );
    await cache.store(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
      messages: [
        _message(
          'realtime-after-marker',
          'conversation-a',
          content: 'additive payload',
        ),
      ],
    );

    final restored = await cache.read(
      tenantId: 'tenant-a',
      userId: 'user-a',
      conversationId: 'conversation-a',
    );

    expect(restored.messages, hasLength(3));
    expect(restored.messages.map((message) => message.id).toSet(), {
      'newest-1',
      'newest-2',
      'realtime-after-marker',
    });
    expect(
      restored.messages
          .singleWhere((message) => message.id == 'realtime-after-marker')
          .content,
      'additive payload',
    );
    expect(restored.metadata.contiguousIds, ['newest-2', 'newest-1']);
    expect(restored.metadata.backfillCursor, 'cursor-after-200');
    expect(restored.metadata.pendingNewestIds, [
      'downloaded-newest-2',
      'downloaded-newest-1',
    ]);
  });
}
