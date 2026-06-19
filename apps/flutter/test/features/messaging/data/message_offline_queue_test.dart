// test/features/messaging/data/message_offline_queue_test.dart
//
// Covers the offline-send helpers that back the DATA-LOSS fix: the connectivity
// detector and the SyncOperation builder (self-describing payload + F-008
// userId stamping).

import 'dart:io' show SocketException;
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/messaging/data/message_mappers.dart';
import 'package:brightpath/features/messaging/data/message_offline_queue.dart';

import '../../../helpers/fake_secure_storage.dart';

DioException _dio(DioExceptionType type, {Response<dynamic>? response, Object? error}) =>
    DioException(
      requestOptions: RequestOptions(path: '/messages'),
      type: type,
      response: response,
      error: error,
    );

void main() {
  group('isOfflineSendError', () {
    test('true for connectivity Dio errors with no HTTP response', () {
      expect(isOfflineSendError(_dio(DioExceptionType.connectionError)), isTrue);
      expect(
        isOfflineSendError(_dio(DioExceptionType.connectionTimeout)),
        isTrue,
      );
      expect(isOfflineSendError(_dio(DioExceptionType.sendTimeout)), isTrue);
      expect(isOfflineSendError(_dio(DioExceptionType.receiveTimeout)), isTrue);
      expect(
        isOfflineSendError(
          _dio(DioExceptionType.unknown, error: const SocketException('x')),
        ),
        isTrue,
      );
    });

    test('false when an HTTP response was received (real server error)', () {
      final resp = Response<dynamic>(
        statusCode: 403,
        requestOptions: RequestOptions(path: '/messages'),
      );
      expect(
        isOfflineSendError(
          _dio(DioExceptionType.connectionError, response: resp),
        ),
        isFalse,
      );
      expect(
        isOfflineSendError(_dio(DioExceptionType.badResponse, response: resp)),
        isFalse,
      );
    });

    test('false for non-Dio errors and unknown without SocketException', () {
      expect(isOfflineSendError(StateError('boom')), isFalse);
      expect(isOfflineSendError(_dio(DioExceptionType.unknown)), isFalse);
      expect(isOfflineSendError(_dio(DioExceptionType.cancel)), isFalse);
    });
  });

  group('buildMessageOfflineEnqueue', () {
    test('enqueues a self-describing messages op stamped with the user id',
        () async {
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      await queue.init();
      final enqueue = buildMessageOfflineEnqueue(queue, () => 'user-42');

      await enqueue(
        conversationId: 'conv-1',
        content: 'hi there',
        clientMessageId: 'cmid-1',
        contentType: 'text',
        attachmentUrl: 'https://cdn/a.png',
        replyToId: 'parent-1',
      );

      expect(queue.pending, hasLength(1));
      final op = queue.pending.single;
      expect(op.table, 'messages');
      expect(op.type, SyncOperationType.create);
      expect(op.entityId, 'cmid-1');
      expect(op.id, 'message_cmid-1');
      expect(op.userId, 'user-42'); // F-008 shared-device fence
      expect(op.data['conversationId'], 'conv-1');
      expect(op.data['content'], 'hi there');
      expect(op.data['clientMessageId'], 'cmid-1');
      expect(op.data['contentType'], 'text');
      expect(op.data['attachmentUrl'], 'https://cdn/a.png');
      expect(op.data['replyToId'], 'parent-1');
    });

    test('omits null optional fields and stamps an empty user id when signed out',
        () async {
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      await queue.init();
      final enqueue = buildMessageOfflineEnqueue(queue, () => '');

      await enqueue(
        conversationId: 'conv-2',
        content: 'plain',
        clientMessageId: 'cmid-2',
        contentType: 'text',
      );

      final op = queue.pending.single;
      expect(op.userId, '');
      expect(op.data.containsKey('attachmentUrl'), isFalse);
      expect(op.data.containsKey('replyToId'), isFalse);
    });
  });

  group('message mappers', () {
    test('buildOptimisticMessage produces a pending_ placeholder', () {
      final m = buildOptimisticMessage(
        conversationId: 'conv-1',
        senderId: 'me',
        content: 'draft',
        clientMessageId: 'cmid-9',
        attachmentUrl: 'https://cdn/a.png',
        replyToId: 'parent-9',
      );
      expect(m.id, 'pending_cmid-9');
      expect(m.clientMessageId, 'cmid-9');
      expect(m.sender.id, 'me');
      expect(m.content, 'draft');
      expect(m.attachmentUrl, 'https://cdn/a.png');
      expect(m.replyToId, 'parent-9');
    });

    test('messageFromRealtimeRecord maps snake_case payload + defaults', () {
      final m = messageFromRealtimeRecord({
        'id': 'm-1',
        'conversation_id': 'conv-1',
        'sender_id': 'other',
        'content': 'hello',
        'message_type': 'image',
        'reply_to_id': 'p-1',
        'is_edited': true,
        'created_at': '2026-05-04T10:00:00Z',
      });
      expect(m.id, 'm-1');
      expect(m.sender.id, 'other');
      expect(m.contentType, 'image');
      expect(m.replyToId, 'p-1');
      expect(m.isEdited, isTrue);

      final defaults = messageFromRealtimeRecord({
        'id': 'm-2',
        'conversation_id': 'conv-1',
        // no sender_id / content / message_type / created_at
      });
      expect(defaults.sender.id, '');
      expect(defaults.content, '');
      expect(defaults.contentType, 'text');
      expect(defaults.isEdited, isFalse);
    });
  });
}
