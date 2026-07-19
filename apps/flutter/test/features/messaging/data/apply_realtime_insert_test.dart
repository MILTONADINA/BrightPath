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

    // LOCKING (B): an own realtime INSERT with NO local pending bubble
    // (sent from another device, or drained from the offline queue after the
    // controller was recreated) must be APPENDED — not silently dropped — and
    // deduped by server id so a re-delivery does not double-insert.
    test('own message with no local pending bubble is appended once', () {
      final before = [pending('cid-1')];
      final next = applyRealtimeInsert(
        before,
        record(id: 'server-2', senderId: 'me', clientMessageId: 'other'),
        'me',
      );
      expect(next, isNotNull);
      expect(next!.length, 2);
      expect(next.last.id, 'server-2');

      // Re-delivery of the same committed row → deduped by id, no double-insert.
      final again = applyRealtimeInsert(
        next,
        record(id: 'server-2', senderId: 'me', clientMessageId: 'other'),
        'me',
      );
      expect(again, isNull);
    });

    // An online send already reconciled the pending bubble into the committed
    // row via the HTTP response; the trailing realtime INSERT for that same row
    // must dedup on server id (no pending bubble left) — no double bubble.
    test('own online-send realtime echo does not double-insert', () {
      final reconciled = [
        Message(
          id: 'server-9',
          conversationId: 'c1',
          sender: const MessageSender(id: 'me'),
          content: 'hi',
          contentType: 'text',
          clientMessageId: 'cid-9',
          createdAt: DateTime.utc(2026, 7, 19),
        ),
      ];
      final next = applyRealtimeInsert(
        reconciled,
        record(id: 'server-9', senderId: 'me', clientMessageId: 'cid-9'),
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
