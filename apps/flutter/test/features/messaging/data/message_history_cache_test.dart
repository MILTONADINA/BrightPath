import 'package:brightpath/core/database/app_database.dart' show AppDatabase;
import 'package:brightpath/features/messaging/data/message_history_cache.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

Message _message(String id, String conversationId) => Message(
      id: id,
      conversationId: conversationId,
      sender: const MessageSender(id: 'sender-1'),
      content: 'cached message',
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
}
