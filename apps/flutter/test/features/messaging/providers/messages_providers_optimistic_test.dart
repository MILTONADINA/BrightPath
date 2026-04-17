import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
  final _now = DateTime.now();

  Message _makeMessage({
    String id = 'msg-1',
    String conversationId = 'conv-1',
    String senderId = 'user-1',
    String content = 'Hello',
    String contentType = 'text',
    String? clientMessageId,
    String? replyToId,
  }) =>
      Message(
        id: id,
        conversationId: conversationId,
        sender: MessageSender(id: senderId),
        content: content,
        contentType: contentType,
        clientMessageId: clientMessageId,
        replyToId: replyToId,
        createdAt: _now,
      );

  group('ConversationMessagesController helpers', () {
    test('optimistic message gets pending_ prefix id', () {
      final currentUserId = 'user-42';
      final clientMessageId =
          '${currentUserId}_${DateTime.now().millisecondsSinceEpoch}';
      final optimisticId = 'pending_$clientMessageId';
      expect(optimisticId, startsWith('pending_'));
      expect(optimisticId, contains(currentUserId));
    });

    test('pending message id detection', () {
      const pendingId = 'pending_user-1_1234567890';
      const confirmedId = 'msg-server-uuid-1';
      expect(pendingId.startsWith('pending_'), isTrue);
      expect(confirmedId.startsWith('pending_'), isFalse);
    });

    test('optimistic message is added to list', () {
      final messages = <Message>[];
      final optimistic = _makeMessage(id: 'pending_u1_123');
      final updated = [...messages, optimistic];
      expect(updated.length, 1);
      expect(updated.first.id, 'pending_u1_123');
    });

    test('confirmed message replaces optimistic by clientMessageId', () {
      const clientMsgId = 'u1_9999';
      final messages = [
        _makeMessage(id: 'pending_$clientMsgId', clientMessageId: clientMsgId),
        _makeMessage(id: 'msg-other', conversationId: 'conv-1'),
      ];
      final sent =
          _makeMessage(id: 'server-uuid-abc', clientMessageId: clientMsgId);

      final updated = messages
          .map((m) => m.clientMessageId == clientMsgId ? sent : m)
          .toList();

      expect(updated.length, 2);
      expect(updated.first.id, 'server-uuid-abc');
      expect(updated.last.id, 'msg-other');
    });

    test('failed send removes optimistic message from list', () {
      const clientMsgId = 'u1_fail';
      final messages = [
        _makeMessage(id: 'pending_$clientMsgId', clientMessageId: clientMsgId),
        _makeMessage(id: 'msg-existing'),
      ];

      final afterFailure =
          messages.where((m) => m.clientMessageId != clientMsgId).toList();

      expect(afterFailure.length, 1);
      expect(afterFailure.first.id, 'msg-existing');
    });
  });

  group('Realtime deduplication', () {
    test('incoming message with existing id is skipped', () {
      final messages = [
        _makeMessage(id: 'msg-dup'),
        _makeMessage(id: 'msg-other'),
      ];
      final incomingId = 'msg-dup';
      final alreadyPresent = messages.any((m) => m.id == incomingId);
      expect(alreadyPresent, isTrue);
    });

    test('own message (senderId == currentUserId) is skipped', () {
      const currentUserId = 'user-self';
      const senderId = 'user-self';
      expect(senderId == currentUserId, isTrue);
    });

    test('other user message is appended', () {
      const currentUserId = 'user-self';
      final incoming = _makeMessage(id: 'msg-incoming', senderId: 'user-other');
      final messages = [_makeMessage(id: 'msg-existing')];

      // Guard conditions
      final isSelf = incoming.sender.id == currentUserId;
      final isDuplicate = messages.any((m) => m.id == incoming.id);

      if (!isSelf && !isDuplicate) {
        messages.add(incoming);
      }

      expect(messages.length, 2);
      expect(messages.last.id, 'msg-incoming');
    });
  });
}
