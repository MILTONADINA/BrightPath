import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

void main() {
  // ---------------------------------------------------------------------------
  // MessageSender
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Message
  // ---------------------------------------------------------------------------
  group('Message', () {
    Map<String, dynamic> _baseMessageJson() => {
          'id': 'msg-1',
          'conversationId': 'conv-1',
          'sender': {'id': 'user-1', 'displayName': 'Alice'},
          'content': 'Hello world',
          'contentType': 'text',
          'isEdited': false,
          'createdAt': '2024-03-15T10:00:00.000Z',
        };

    test('fromJson parses all required fields', () {
      final msg = Message.fromJson(_baseMessageJson());
      expect(msg.id, 'msg-1');
      expect(msg.conversationId, 'conv-1');
      expect(msg.content, 'Hello world');
      expect(msg.contentType, 'text');
      expect(msg.isEdited, isFalse);
    });

    test('fromJson parses nested sender', () {
      final msg = Message.fromJson(_baseMessageJson());
      expect(msg.sender.id, 'user-1');
      expect(msg.sender.displayName, 'Alice');
    });

    test('fromJson parses createdAt as DateTime', () {
      final msg = Message.fromJson(_baseMessageJson());
      expect(msg.createdAt, isA<DateTime>());
      expect(msg.createdAt.year, 2024);
      expect(msg.createdAt.month, 3);
      expect(msg.createdAt.day, 15);
    });

    test('fromJson sets optional fields when absent', () {
      final msg = Message.fromJson(_baseMessageJson());
      expect(msg.attachmentUrl, isNull);
      expect(msg.clientMessageId, isNull);
      expect(msg.replyToId, isNull);
      expect(msg.updatedAt, isNull);
    });

    test('fromJson parses optional attachmentUrl', () {
      final json = _baseMessageJson()
        ..['attachmentUrl'] = 'https://cdn.example.com/img.png';
      final msg = Message.fromJson(json);
      expect(msg.attachmentUrl, 'https://cdn.example.com/img.png');
    });

    test('fromJson parses optional replyToId', () {
      final json = _baseMessageJson()..['replyToId'] = 'msg-0';
      final msg = Message.fromJson(json);
      expect(msg.replyToId, 'msg-0');
    });

    test('fromJson parses updatedAt when present', () {
      final json = _baseMessageJson()
        ..['updatedAt'] = '2024-03-15T11:00:00.000Z';
      final msg = Message.fromJson(json);
      expect(msg.updatedAt, isNotNull);
      expect(msg.updatedAt!.hour, 11);
    });

    test('fromJson defaults contentType to text', () {
      final json = _baseMessageJson()..remove('contentType');
      final msg = Message.fromJson(json);
      expect(msg.contentType, 'text');
    });

    test('fromJson defaults isEdited to false', () {
      final json = _baseMessageJson()..remove('isEdited');
      final msg = Message.fromJson(json);
      expect(msg.isEdited, isFalse);
    });

    test('toJson round-trips core fields', () {
      final msg = Message.fromJson(_baseMessageJson());
      final json = msg.toJson();
      expect(json['id'], 'msg-1');
      expect(json['conversationId'], 'conv-1');
      expect(json['content'], 'Hello world');
      expect(json['contentType'], 'text');
      expect(json['isEdited'], isFalse);
    });

    test('toJson includes sender as map', () {
      final msg = Message.fromJson(_baseMessageJson());
      final json = msg.toJson();
      final sender = json['sender'] as Map<String, dynamic>;
      expect(sender['id'], 'user-1');
      expect(sender['displayName'], 'Alice');
    });

    test('toJson serialises createdAt as ISO8601', () {
      final msg = Message.fromJson(_baseMessageJson());
      final json = msg.toJson();
      expect(json['createdAt'], isA<String>());
      expect(json['createdAt'] as String, contains('2024'));
    });
  });

  // ---------------------------------------------------------------------------
  // ConversationParticipant
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Conversation
  // ---------------------------------------------------------------------------
  group('Conversation', () {
    Map<String, dynamic> _baseConvJson() => {
          'id': 'conv-1',
          'type': 'direct',
          'createdAt': '2024-01-10T09:00:00.000Z',
          'participants': [
            {'userId': 'user-A', 'displayName': 'Alice', 'joinedAt': '2024-01-10T09:00:00.000Z'},
            {'userId': 'user-B', 'displayName': 'Bob', 'joinedAt': '2024-01-10T09:00:00.000Z'},
          ],
        };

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

  // ---------------------------------------------------------------------------
  // PaginatedMessages
  // ---------------------------------------------------------------------------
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
