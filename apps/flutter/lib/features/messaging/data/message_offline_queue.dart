import 'dart:io' show SocketException;
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_queue.dart'
    show SyncOperation, SyncOperationType, SyncQueueManager;
import '../../../core/offline/sync_service.dart' show syncQueueProvider;
import '../../../core/offline/sync_owner_scope.dart';
import '../models/message_models.dart';
import 'message_mappers.dart';

/// Enqueues an outbound chat message for later replay. Injected into
/// [ConversationMessagesController] so an offline send is NOT lost: the
/// optimistic bubble is kept and this queues a self-describing `messages`
/// [SyncOperation] (drained via [MessageReplay], not the rejected generic
/// `/sync/record/messages` path).
typedef MessageOfflineEnqueue = Future<void> Function({
  required String conversationId,
  required String content,
  required String clientMessageId,
  required String contentType,
  String? attachmentUrl,
  String? replyToId,
});

/// Rebuild optimistic bubbles from durable queue entries for one authenticated
/// conversation. Exact tenant + user + conversation fences prevent a shared
/// device session from displaying another user's queued content.
List<Message> queuedMessagesForConversation({
  required Iterable<SyncOperation> operations,
  required String tenantId,
  required String userId,
  required String conversationId,
}) {
  if (tenantId.isEmpty || userId.isEmpty || conversationId.isEmpty) {
    return const [];
  }
  final candidates = operations.toList()
    ..sort((a, b) => a.timestamp.compareTo(b.timestamp));
  final messages = <String, Message>{};
  for (final operation in candidates) {
    final data = operation.data;
    final clientId = data['clientMessageId'];
    final content = data['content'];
    if (operation.table != 'messages' ||
        operation.type != SyncOperationType.create ||
        operation.tenantId != tenantId ||
        operation.userId != userId ||
        data['conversationId'] != conversationId ||
        clientId is! String ||
        clientId.isEmpty ||
        content is! String) {
      continue;
    }
    messages.putIfAbsent(
      clientId,
      () => buildOptimisticMessage(
        conversationId: conversationId,
        senderId: userId,
        content: content,
        clientMessageId: clientId,
        contentType: data['contentType'] is String
            ? data['contentType'] as String
            : 'text',
        attachmentUrl: data['attachmentUrl'] is String
            ? data['attachmentUrl'] as String
            : null,
        replyToId:
            data['replyToId'] is String ? data['replyToId'] as String : null,
        createdAt: DateTime.fromMillisecondsSinceEpoch(operation.timestamp),
      ),
    );
  }
  return List.unmodifiable(messages.values);
}

/// True for Dio errors caused by lack of connectivity (the send never reached
/// the server), so the typed message can be safely queued rather than dropped.
/// Mirrors `SyncRetryPolicy.isConnectivityError` — a real HTTP response (e.g.
/// 400/403) is NOT offline and must keep the existing remove+rethrow path.
bool isOfflineSendError(Object error) {
  if (error is! DioException) return false;
  if (error.response != null) {
    return false; // got an HTTP response → real result
  }
  switch (error.type) {
    case DioExceptionType.connectionError:
    case DioExceptionType.connectionTimeout:
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
      return true;
    case DioExceptionType.unknown:
      return error.error is SocketException;
    default:
      return false;
  }
}

/// Build a [MessageOfflineEnqueue] that stamps the queued op with [userId] so
/// the sync drain fences it to its creator (F-008 shared-device safety —
/// without it a second user on the device could replay this send under their
/// own JWT and misattribute the sender).
MessageOfflineEnqueue buildMessageOfflineEnqueue(
  SyncQueueManager queue,
  String Function() userId, {
  required String Function() tenantId,
}) {
  return ({
    required String conversationId,
    required String content,
    required String clientMessageId,
    required String contentType,
    String? attachmentUrl,
    String? replyToId,
  }) async {
    final owner = SyncOwnerScope.require(
      tenantId: tenantId(),
      userId: userId(),
    );
    await queue.enqueue(
      SyncOperation(
        id: 'message_$clientMessageId',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: clientMessageId,
        tenantId: owner.tenantId,
        userId: owner.userId,
        data: {
          'conversationId': conversationId,
          'content': content,
          'clientMessageId': clientMessageId,
          'contentType': contentType,
          if (attachmentUrl != null) 'attachmentUrl': attachmentUrl,
          if (replyToId != null) 'replyToId': replyToId,
        },
      ),
    );
  };
}

/// Provides the [MessageOfflineEnqueue] bound to the live sync queue + session
/// user, mirroring `fileUploadServiceProvider`'s `currentUserId` stamping.
final messageOfflineEnqueueProvider = Provider<MessageOfflineEnqueue>((ref) {
  return buildMessageOfflineEnqueue(
    ref.read(syncQueueProvider),
    () => ref.read(authProvider).user?.id ?? '',
    tenantId: () => ref.read(authProvider).tenantId ?? '',
  );
});
