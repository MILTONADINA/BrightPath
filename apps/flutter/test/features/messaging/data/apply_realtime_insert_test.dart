import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/data/message_mappers.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

// R46: an offline-queued own message was never reconciled after the sync-drain
// replay committed it — the optimistic `pending_<cid>` bubble stayed 'pending'
// on-screen because _handleRealtimeInsert early-returned for own messages.
// applyRealtimeInsert now reconciles the pending bubble with the committed row.

Map<String, dynamic> record({
  required String id,
  required String senderId,
  String? clientMessageId,
  String content = 'hi',
}) =>
    {
      'id': id,
      'conversation_id': 'c1',
      'sender_id': senderId,
      'content': content,
      'message_type': 'text',
      'client_message_id': clientMessageId,
      'created_at': '2026-07-19T00:00:00.000Z',
    };

Message pending(String cid) => Message(
      id: 'pending_$cid',
      conversationId: 'c1',
      sender: const MessageSender(id: 'me'),
      content: 'hi',
      contentType: 'text',
      clientMessageId: cid,
      createdAt: DateTime.utc(2026, 7, 19),
    );

void main() {
  group('applyRealtimeInsert', () {
    test('reconciles the own pending bubble with the committed server row', () {
      final before = [pending('cid-1')];
      final next = applyRealtimeInsert(
        before,
        record(id: 'server-1', senderId: 'me', clientMessageId: 'cid-1'),
        'me',
      );
      expect(next, isNotNull);
      expect(next!.length, 1);
      // The pending bubble is replaced by the real row (no longer 'pending_').
      expect(next.first.id, 'server-1');
      expect(next.first.clientMessageId, 'cid-1');
    });

    test('own message with no matching pending bubble is a no-op (no dup)', () {
      final next = applyRealtimeInsert(
        [pending('cid-1')],
        record(id: 'server-2', senderId: 'me', clientMessageId: 'other'),
        'me',
      );
      expect(next, isNull);
    });

    test("appends another user's message, deduped by id", () {
      final next = applyRealtimeInsert(
        const [],
        record(id: 'server-3', senderId: 'them'),
        'me',
      );
      expect(next, isNotNull);
      expect(next!.single.id, 'server-3');

      final again = applyRealtimeInsert(
        next,
        record(id: 'server-3', senderId: 'them'),
        'me',
      );
      expect(again, isNull); // already present → no change
    });
  });
}
