import '../api/api_client.dart';
import 'file_upload_models.dart';

/// Writes a confirmed upload back into the entity that referenced the local
/// file path (R74). Only the file id is ever sent: [UploadResult.fileUrl] is a
/// signed read capability and is never persisted (feature 15 FR-007).
///
/// The same durable action runs in the foreground and on queued replay. This
/// keeps completion independent of widget lifecycle and makes a retried action
/// idempotent by its persisted entity context.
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
///   - `message` / `chat_image` → POST /messages with the confirmed attachmentFileId
///     (idempotent by clientMessageId — the backend dedupes on it).
///   - `profile` / `avatar`     → refused: the profile stores a URL, and the only
///     URL an upload has is a signed one.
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
        return _refuseAvatar();
      default:
        return Future<void>.value(); // nothing local to reconcile
    }
  }

  /// Sends the deferred image message now that the file is confirmed. The body
  /// carries the confirmed file id, never a URL (feature 09 FR-025).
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
        'attachmentFileId': result.fileId,
        if (opData['replyToId'] != null) 'replyToId': opData['replyToId'],
      },
    );
  }

  /// No published operation attaches an uploaded file to a profile by id, so
  /// the avatar is not saved. Saying so keeps the upload from being reported as
  /// done when the profile did not change.
  Future<void> _refuseAvatar() => Future<void>.error(
        const FileUploadReconcileException(
          'The file uploaded, but it could not be set as your profile photo.',
        ),
      );
}
