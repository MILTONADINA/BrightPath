import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../auth/auth_service.dart';
import '../offline/connectivity_monitor.dart';
import '../offline/sync_queue.dart';
import '../offline/sync_service.dart' show CurrentUserIdProvider, syncQueueProvider;
import 'file_upload_http.dart';
import 'file_upload_models.dart';
import 'file_upload_reconciler.dart';

// Re-export data classes + exceptions so callers importing
// file_upload_service.dart keep compiling without changing their imports.
export 'file_upload_models.dart'
    show
        UploadResult,
        UploadProgress,
        FileUploadException,
        FileUploadOfflineException,
        FileUploadNonRetryableException;
export 'file_upload_reconciler.dart'
    show FileUploadReconcile, FileUploadReconciler, FileUploadReconcileException;

/// Replays a queued `file_uploads` [SyncOperation] by re-running the real
/// 3-step presigned protocol. Injected into [SyncService] (typedef-DI) so the
/// generic `/sync/record/<table>` drain — which the backend rejects for
/// `file_uploads` (R4-05) — never handles attachment ops. Throws on failure so
/// the drain retries/marks-failed like any other op.
typedef FileUploadReplay = Future<void> Function(SyncOperation op);

/// Three-step upload: (1) POST /files/upload-url → presigned URL + path,
/// (2) PUT bytes to Supabase Storage (progress fires here), (3) POST /files
/// confirm → fileId. Offline → queued and retried on reconnect.
class FileUploadService {
  final FileUploadHttp _http;

  /// Whether the device has connectivity (injected so tests control offline).
  final bool Function() _isOnline;
  final SyncQueueManager _syncQueue;

  /// R74: writes a replayed upload's server `fileUrl` back into the originating
  /// entity (send the deferred chat image / set avatar).
  final FileUploadReconcile _reconcile;

  /// F-008: current session user id, stamped on a queued upload so the drain
  /// fences it to its creator (shared-device safety). Null → unstamped.
  final CurrentUserIdProvider? _currentUserId;

  FileUploadService({
    required ApiClient apiClient,
    required bool Function() isOnline,
    required SyncQueueManager syncQueue,
    FileUploadReconcile? reconcile,
    CurrentUserIdProvider? currentUserId,
  })  : _http = FileUploadHttp(apiClient),
        _isOnline = isOnline,
        _syncQueue = syncQueue,
        _currentUserId = currentUserId,
        _reconcile = reconcile ?? FileUploadReconciler(apiClient).reconcile;

  /// Upload [file] with an optional [onProgress] callback. Throws
  /// [FileUploadOfflineException] when offline (upload is queued for retry) or
  /// [FileUploadException] on any other failure.
  Future<UploadResult> upload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context, // e.g. 'message', 'profile', 'assignment'
    // R74: originating-entity context (conversationId, clientMessageId, …) so a
    // queued upload can reconcile the server URL back on replay (ignored online).
    Map<String, dynamic>? reconcileContext,
  }) async {
    if (!_isOnline()) {
      await _queueForLater(file, context: context, reconcile: reconcileContext);
      throw const FileUploadOfflineException(
        'No connection — upload queued and will retry automatically.',
      );
    }
    return _performUpload(file, onProgress: onProgress, context: context);
  }

  /// The full presigned upload, shared by [upload] and [replayQueued].
  Future<UploadResult> _performUpload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context,
  }) async {
    final fileId =
        await _uploadAndConfirm(file, onProgress: onProgress, context: context);
    final fileUrl = await _http.fetchSignedUrl(fileId);
    return UploadResult(fileUrl: fileUrl, fileId: fileId);
  }

  /// Steps 1-3 (presign → PUT bytes → confirm) → the confirmed fileId. Split out
  /// so the queued replay can CHECKPOINT the fileId after confirm (the
  /// irreversible row-creating step) before the post-confirm fetch/reconcile.
  Future<String> _uploadAndConfirm(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context,
  }) async {
    final mimeType = _http.detectMime(file);
    final fileName = file.path.split(Platform.pathSeparator).last;
    final fileSize = await file.length();
    final category = FileUploadHttp.categoryForContext(context);

    final uploadUrlData = await _http.requestPresignedUrl(
      filename: fileName,
      mimeType: mimeType,
      fileSize: fileSize,
      category: category,
    );
    await _http.putToStorage(
      presignedUrl: uploadUrlData['uploadUrl'] as String,
      file: file,
      mimeType: mimeType,
      onProgress: onProgress,
    );
    return _http.confirmUpload(
      path: uploadUrlData['path'] as String,
      category: category,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: fileSize,
    );
  }

  /// R4-05: replay a queued offline `file_uploads` op. R4-44: a gone source file
  /// / missing `filePath` dead-letters via [FileUploadNonRetryableException];
  /// transient failures propagate so the op stays queued. R74: the server url is
  /// RECONCILED into the originating entity via [_reconcile].
  ///
  /// R68 (idempotent replay): confirm creates a storage object + file_uploads row
  /// on a FRESH path each run, so a re-run after a POST-confirm failure orphans a
  /// duplicate. After confirm we CHECKPOINT the fileId into the op; a resumed
  /// replay skips straight to fetch + reconcile.
  Future<void> replayQueued(SyncOperation op) async {
    final confirmedFileId = op.data['confirmedFileId'] as String?;
    if (confirmedFileId != null) {
      final url = await _http.fetchSignedUrl(confirmedFileId);
      await _reconcile(
          op.data, UploadResult(fileUrl: url, fileId: confirmedFileId),);
      return;
    }
    final filePath = op.data['filePath'] as String?;
    if (filePath == null) {
      throw const FileUploadNonRetryableException(
        'Queued upload op has no filePath — cannot replay.',
      );
    }
    final file = File(filePath);
    if (!file.existsSync()) {
      throw FileUploadNonRetryableException(
        'Queued upload source file is gone ($filePath) — cannot replay.',
      );
    }
    final fileId =
        await _uploadAndConfirm(file, context: op.data['context'] as String?);
    await _syncQueue.patchData(op.id, {'confirmedFileId': fileId});
    final url = await _http.fetchSignedUrl(fileId);
    await _reconcile(op.data, UploadResult(fileUrl: url, fileId: fileId));
  }

  /// Queue the upload as a pending sync op. Self-describing (R74): [reconcile]
  /// carries the originating-entity ids flattened into `data` so the replay can
  /// write the server URL back without external lookup.
  Future<void> _queueForLater(
    File file, {
    String? context,
    Map<String, dynamic>? reconcile,
  }) async {
    // F-008: stamp the session user so the drain fences this op to its creator.
    final userId = _currentUserId?.call() ?? '';
    final operation = SyncOperation(
      id: 'upload_${DateTime.now().millisecondsSinceEpoch}',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: file.path,
      tenantId: '', // populated by sync service on retry
      userId: userId,
      data: {
        'filePath': file.path,
        if (context != null) 'context': context,
        if (reconcile != null) ...reconcile,
      },
    );
    await _syncQueue.enqueue(operation);
  }
}

// ── Riverpod Provider ─────────────────────────────────────────────────────────

final fileUploadServiceProvider = Provider<FileUploadService>((ref) {
  return FileUploadService(
    apiClient: ref.read(apiClientProvider),
    isOnline: () => ref.read(isOnlineProvider),
    syncQueue: ref.read(syncQueueProvider),
    // F-008: stamp queued offline uploads with the signed-in user.
    currentUserId: () => ref.read(authProvider).user?.id,
  );
});
