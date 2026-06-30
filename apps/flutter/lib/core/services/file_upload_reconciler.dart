import '../api/api_client.dart';
import 'file_upload_models.dart';

/// Writes the server [UploadResult.fileUrl] of a *replayed offline upload* back
/// into the entity that referenced the local file path (R74).
///
/// When a chat image / avatar is composed offline, [FileUploadService.upload]
/// throws before it can return a URL, so the originating action (sending the
/// message / setting the avatar) never happened. On reconnect the queued upload
/// replays and finally has a real `fileUrl` — this reconciler FINISHES that
/// action so the attachment is no longer orphaned at the dead local path.
///
/// Injected into [FileUploadService] (typedef-DI) so the network-coupled upload
/// service stays test-isolated and the reconcile targets stay swappable.
typedef FileUploadReconcile = Future<void> Function(
  Map<String, dynamic> opData,
  UploadResult result,
);

/// Reconcile target could not be located (e.g. the conversation/message context
/// is missing or malformed). The upload itself SUCCEEDED, but the URL has nowhere
/// to land. Non-retryable: surfaced as a dead-letter so the user is told the
/// attachment didn't finish, rather than silently dropping the server URL.
class FileUploadReconcileException extends FileUploadNonRetryableException {
  const FileUploadReconcileException(super.message);
}

/// Default reconciler. Dispatches on `opData['context']`:
///   - `message` / `chat_image` → POST /messages with the resolved attachmentUrl
///     (idempotent by clientMessageId — the backend dedupes on it).
///   - `profile` / `avatar`     → PATCH /users/me/profile with the avatar url.
/// Unknown contexts are a no-op (the upload + confirm already persisted the file
/// server-side; nothing local references it).
class FileUploadReconciler {
  final ApiClient _api;

  const FileUploadReconciler(this._api);

  Future<void> reconcile(Map<String, dynamic> opData, UploadResult result) {
    final context = opData['context'] as String?;
    switch (context) {
      case 'message':
      case 'chat_image':
        return _reconcileChatImage(opData, result);
      case 'profile':
      case 'avatar':
        return _reconcileAvatar(result);
      default:
        return Future<void>.value(); // nothing local to reconcile
    }
  }

  /// Sends the deferred image message now that the attachment URL is known.
  /// Idempotent: the backend dedupes on [clientMessageId], so a re-run after a
  /// transient post-success failure cannot create a duplicate message.
  Future<void> _reconcileChatImage(
    Map<String, dynamic> opData,
    UploadResult result,
  ) async {
    final conversationId = opData['conversationId'] as String?;
    final clientMessageId = opData['clientMessageId'] as String?;
    if (conversationId == null || clientMessageId == null) {
      throw const FileUploadReconcileException(
        'chat_image upload has no conversationId/clientMessageId to reconcile.',
      );
    }
    await _api.post<Map<String, dynamic>>(
      '/messages',
      data: {
        'conversationId': conversationId,
        'content': opData['content'] as String? ?? '',
        'clientMessageId': clientMessageId,
        'contentType': 'image',
        'attachmentUrl': result.fileUrl,
        if (opData['replyToId'] != null) 'replyToId': opData['replyToId'],
      },
    );
  }

  /// Sets the signed-in user's avatar to the freshly uploaded file URL.
  /// Idempotent: PATCH to the same url is a no-op server-side.
  Future<void> _reconcileAvatar(UploadResult result) async {
    await _api.patch<Map<String, dynamic>>(
      '/users/me/profile',
      data: {'avatar_url': result.fileUrl},
    );
  }
}
