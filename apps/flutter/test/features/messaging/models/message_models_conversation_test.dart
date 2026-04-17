import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

Map<String, dynamic> _baseConvJson() => {
      'id': 'conv-1',
      'type': 'direct',
      'createdAt': '2024-01-10T09:00:00.000Z',
      'participants': [
        {'userId': 'user-A', 'displayName': 'Alice', 'joinedAt': '2024-01-10T09:00:00.000Z'},
        {'userId': 'user-B', 'displayName': 'Bob', 'joinedAt': '2024-01-10T09:00:00.000Z'},
      ],
    };

void main() {
  group('Conversation', () {
    test('fromJson parses id and type', () {
      final conv = Conversation.fromJson(_baseConvJson());
      expect(conv.id, 'conv-1');
      expect(conv.type, 'direct');
    });

    test('fromJson defaults unreadCount to 0', () {
      final conv = Conversation.fromJson(_baseConvJson());
      expect(conv.unreadCount, 0);
    });

    test('fromJson parses participants', () {
      final conv = Conversation.fromJson(_baseConvJson());
      expect(conv.participants.length, 2);
      expect(conv.participants[0].userId, 'user-A');
    });

    test('fromJson sets title and lastMessage null when absent', () {
      final conv = Conversation.fromJson(_baseConvJson());
      expect(conv.title, isNull);
      expect(conv.lastMessage, isNull);
    });

    test('fromJson parses optional unreadCount', () {
      final json = _baseConvJson()..['unreadCount'] = 5;
      final conv = Conversation.fromJson(json);
      expect(conv.unreadCount, 5);
    });

    test('fromJson parses nested lastMessage', () {
      final json = _baseConvJson()
        ..['lastMessage'] = {
          'id': 'msg-last',
          'conversationId': 'conv-1',
          'sender': {'id': 'user-A'},
          'content': 'Last message',
          'createdAt': '2024-01-10T10:00:00.000Z',
        };
      final conv = Conversation.fromJson(json);
      expect(conv.lastMessage, isNotNull);
      expect(conv.lastMessage!.id, 'msg-last');
    });

    test('displayName returns title for group conversations', () {
      final json = _baseConvJson()
        ..['type'] = 'group'
        ..['title'] = 'Grade 5A Parents';
      final conv = Conversation.fromJson(json);
      expect(conv.displayName('user-A'), 'Grade 5A Parents');
    });

    test('displayName returns other participant name for direct chat', () {
      final conv = Conversation.fromJson(_baseConvJson());
      expect(conv.displayName('user-A'), 'Bob');
    });

    test('displayName returns Conversation fallback when no title or participants', () {
      final json = {
        'id': 'conv-empty',
        'type': 'direct',
        'createdAt': '2024-01-01T00:00:00.000Z',
        'participants': <dynamic>[],
      };
      final conv = Conversation.fromJson(json);
      expect(conv.displayName('user-X'), 'Conversation');
    });
  });
}
