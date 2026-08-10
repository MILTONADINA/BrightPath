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

DioException _dio(
  DioExceptionType type, {
  Response<dynamic>? response,
  Object? error,
}) =>
    DioException(
      requestOptions: RequestOptions(path: '/messages'),
      type: type,
      response: response,
      error: error,
    );

void main() {
  group('isOfflineSendError', () {
    test('true for connectivity Dio errors with no HTTP response', () {
      expect(
        isOfflineSendError(_dio(DioExceptionType.connectionError)),
        isTrue,
      );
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
      final enqueue = buildMessageOfflineEnqueue(
        queue,
        () => 'user-42',
        tenantId: () => 'tenant-7',
      );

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
      expect(op.tenantId, 'tenant-7');
      expect(op.data['conversationId'], 'conv-1');
      expect(op.data['content'], 'hi there');
      expect(op.data['clientMessageId'], 'cmid-1');
      expect(op.data['contentType'], 'text');
      expect(op.data['attachmentUrl'], 'https://cdn/a.png');
      expect(op.data['replyToId'], 'parent-1');
    });

    test('rejects enqueue while user ownership is unavailable', () async {
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      await queue.init();
      final enqueue = buildMessageOfflineEnqueue(
        queue,
        () => '',
        tenantId: () => 'tenant-7',
      );

      await expectLater(
        enqueue(
          conversationId: 'conv-2',
          content: 'plain',
          clientMessageId: 'cmid-2',
          contentType: 'text',
        ),
        throwsStateError,
      );

      expect(queue.pending, isEmpty);
    });

    test('rejects enqueue while tenant ownership is unavailable', () async {
      final queue = SyncQueueManager(storage: FakeSecureStorage());
      await queue.init();
      final enqueue = buildMessageOfflineEnqueue(
        queue,
        () => 'user-42',
        tenantId: () => '',
      );

      await expectLater(
        enqueue(
          conversationId: 'conv-2',
          content: 'plain',
          clientMessageId: 'cmid-2',
          contentType: 'text',
        ),
        throwsStateError,
      );

      expect(queue.pending, isEmpty);
    });
  });

  group('queuedMessagesForConversation', () {
    SyncOperation operation({
      required String id,
      String tenantId = 'tenant-1',
      String userId = 'user-1',
      String conversationId = 'conv-1',
      String table = 'messages',
      SyncOperationType type = SyncOperationType.create,
      int timestamp = 1000,
    }) =>
        SyncOperation(
          id: id,
          type: type,
          table: table,
          entityId: id,
          tenantId: tenantId,
          userId: userId,
          timestamp: timestamp,
          data: {
            'conversationId': conversationId,
            'content': 'content-$id',
            'clientMessageId': id,
            'contentType': 'text',
          },
        );

    test('hydrates only exact tenant, user, conversation, and create scope',
        () {
      final messages = queuedMessagesForConversation(
        operations: [
          operation(id: 'mine', timestamp: 20),
          operation(id: 'wrong-tenant', tenantId: 'tenant-2'),
          operation(id: 'wrong-user', userId: 'user-2'),
          operation(id: 'wrong-conversation', conversationId: 'conv-2'),
          operation(id: 'wrong-table', table: 'attendance'),
          operation(id: 'wrong-type', type: SyncOperationType.update),
        ],
        tenantId: 'tenant-1',
        userId: 'user-1',
        conversationId: 'conv-1',
      );

      expect(messages, hasLength(1));
      expect(messages.single.id, 'pending_mine');
      expect(messages.single.clientMessageId, 'mine');
      expect(messages.single.sender.id, 'user-1');
      expect(
        messages.single.createdAt,
        DateTime.fromMillisecondsSinceEpoch(20),
      );
    });

    test('deduplicates queued ids and requires an authenticated scope', () {
      final duplicate = operation(id: 'same');
      expect(
        queuedMessagesForConversation(
          operations: [duplicate, duplicate.copyWith(timestamp: 2000)],
          tenantId: 'tenant-1',
          userId: 'user-1',
          conversationId: 'conv-1',
        ),
        hasLength(1),
      );
      expect(
        queuedMessagesForConversation(
          operations: [duplicate],
          tenantId: '',
          userId: 'user-1',
          conversationId: 'conv-1',
        ),
        isEmpty,
      );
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

    test('server rows reconcile queued placeholders by client id', () {
      final server = messageFromRealtimeRecord({
        'id': 'server-1',
        'conversation_id': 'conv-1',
        'sender_id': 'me',
        'content': 'committed',
        'client_message_id': 'cid-1',
      });
      final pendingSame = buildOptimisticMessage(
        conversationId: 'conv-1',
        senderId: 'me',
        content: 'queued',
        clientMessageId: 'cid-1',
      );
      final pendingOther = buildOptimisticMessage(
        conversationId: 'conv-1',
        senderId: 'me',
        content: 'other queued',
        clientMessageId: 'cid-2',
      );

      final merged = mergeConversationMessages(
        [server],
        [pendingSame, pendingOther, pendingOther],
      );

      expect(merged.map((message) => message.id), [
        'server-1',
        'pending_cid-2',
      ]);
    });
  });
}
