import 'dart:io' show SocketException;
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/sync_queue.dart'
    show SyncOperation, SyncOperationType, SyncQueueManager;
import '../../../core/offline/sync_service.dart' show syncQueueProvider;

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
  String Function()? tenantId,
}) {
  return ({
    required String conversationId,
    required String content,
    required String clientMessageId,
    required String contentType,
    String? attachmentUrl,
    String? replyToId,
  }) async {
    await queue.enqueue(
      SyncOperation(
        id: 'message_$clientMessageId',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: clientMessageId,
        tenantId: tenantId?.call() ?? '',
        userId: userId(),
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
