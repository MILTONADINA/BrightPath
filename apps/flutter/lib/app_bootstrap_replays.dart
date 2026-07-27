import 'core/api/api_client.dart';
import 'core/offline/sync_queue.dart';
import 'core/services/file_upload_service.dart';
import 'features/messaging/data/message_replay.dart' show MessageReplay;
import 'features/messaging/repositories/messages_repository.dart';

/// R6-02: builds the `file_uploads` replay for SyncService instances created
/// outside the Riverpod scope (deferred startup + desktop tray). Without it,
/// `SyncService._executeOperation` null-crashes on `_uploadReplay!` for a queued
/// `file_uploads` op, which `processQueue` burns to permanent `failed` — silently
/// dropping the attachment despite the "will retry when connected" promise.
///
/// [FileUploadService.replayQueued] runs the real 3-step presigned protocol
/// directly and never consults `isOnline`, so a constant-online provider is
/// correct here (mirrors `background_sync.dart`'s `_backgroundUploadReplay`).
FileUploadReplay bootstrapUploadReplay(
  ApiClient api,
  SyncQueueManager queue,
) {
  final service = FileUploadService(
    apiClient: api,
    isOnline: () => true,
    syncQueue: queue,
  );
  return service.replayQueued;
}

/// Builds the real queued-message replay for the startup foreground drain.
///
/// Without this, `_messageReplay!` throws on every 30-second drain and a message
/// typed offline reaches permanent `failed` instead of POSTing to `/messages`.
/// The queued `clientMessageId` is reused so a lost response remains idempotent.
MessageReplay bootstrapMessageReplay(ApiClient api) {
  final repository = MessagesRepository(api);
  return (op) async {
    final data = op.data;
    await repository.sendMessage(
      conversationId: data['conversationId'] as String,
      content: data['content'] as String,
      clientMessageId: data['clientMessageId'] as String,
      contentType: (data['contentType'] as String?) ?? 'text',
      attachmentUrl: data['attachmentUrl'] as String?,
      replyToId: data['replyToId'] as String?,
    );
  };
}
