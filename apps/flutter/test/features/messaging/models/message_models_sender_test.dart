import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
  group('MessageSender', () {
    test('fromJson parses id and displayName', () {
      final json = {'id': 'user-1', 'displayName': 'Alice Mwangi'};
      final sender = MessageSender.fromJson(json);
      expect(sender.id, 'user-1');
      expect(sender.displayName, 'Alice Mwangi');
    });

    test('fromJson sets displayName null when absent', () {
      final json = {'id': 'user-2'};
      final sender = MessageSender.fromJson(json);
      expect(sender.displayName, isNull);
    });

    test('toJson round-trips correctly', () {
      const sender = MessageSender(id: 'user-3', displayName: 'Bob Odhiambo');
      final json = sender.toJson();
      expect(json['id'], 'user-3');
      expect(json['displayName'], 'Bob Odhiambo');
    });

    test('toJson includes null displayName', () {
      const sender = MessageSender(id: 'user-4');
      final json = sender.toJson();
      expect(json.containsKey('displayName'), isTrue);
      expect(json['displayName'], isNull);
    });
  });

  group('ConversationParticipant', () {
    test('fromJson parses required and optional fields', () {
      final json = {
        'userId': 'user-5',
        'displayName': 'Carol Njeri',
        'role': 'admin',
        'joinedAt': '2024-01-01T00:00:00.000Z',
      };
      final p = ConversationParticipant.fromJson(json);
      expect(p.userId, 'user-5');
      expect(p.displayName, 'Carol Njeri');
      expect(p.role, 'admin');
    });

    test('fromJson defaults role to member', () {
      final json = {'userId': 'user-6', 'joinedAt': '2024-01-01T00:00:00.000Z'};
      final p = ConversationParticipant.fromJson(json);
      expect(p.role, 'member');
    });

    test('fromJson parses joinedAt as DateTime', () {
      final json = {
        'userId': 'user-7',
        'joinedAt': '2024-06-15T08:30:00.000Z',
      };
      final p = ConversationParticipant.fromJson(json);
      expect(p.joinedAt.year, 2024);
      expect(p.joinedAt.month, 6);
    });
  });

  group('PaginatedMessages', () {
    test('fromJson parses data list', () {
      final json = {
        'data': [
          {
            'id': 'msg-1',
            'conversationId': 'conv-1',
            'sender': {'id': 'u-1'},
            'content': 'Hello',
            'createdAt': '2024-01-01T00:00:00.000Z',
          }
        ],
        'hasMore': false,
      };
      final pm = PaginatedMessages.fromJson(json);
      expect(pm.data.length, 1);
      expect(pm.data[0].id, 'msg-1');
      expect(pm.hasMore, isFalse);
    });

    test('fromJson parses nextCursor', () {
      final json = {
        'data': <dynamic>[],
        'nextCursor': 'cursor-abc',
        'hasMore': true,
      };
      final pm = PaginatedMessages.fromJson(json);
      expect(pm.nextCursor, 'cursor-abc');
      expect(pm.hasMore, isTrue);
    });

    test('fromJson defaults nextCursor to null and hasMore to false', () {
      final json = {'data': <dynamic>[]};
      final pm = PaginatedMessages.fromJson(json);
      expect(pm.nextCursor, isNull);
      expect(pm.hasMore, isFalse);
    });
  });
}
