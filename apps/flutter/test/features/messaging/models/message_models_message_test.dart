import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';

Map<String, dynamic> _baseMessageJson() => {
      'id': 'msg-1',
      'conversationId': 'conv-1',
      'sender': {'id': 'user-1', 'displayName': 'Alice'},
      'content': 'Hello world',
      'contentType': 'text',
      'isEdited': false,
      'createdAt': '2024-03-15T10:00:00.000Z',
    };

void main() {
  group('Message', () {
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
}
