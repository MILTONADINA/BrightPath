import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../offline/connectivity_monitor.dart';
import '../offline/sync_queue.dart';
import '../offline/sync_service.dart' show syncQueueProvider;
import 'file_upload_http.dart';
import 'file_upload_models.dart';

// Re-export data classes + exceptions so callers importing
// file_upload_service.dart keep compiling without changing their imports.
export 'file_upload_models.dart'
    show
        UploadResult,
        UploadProgress,
        FileUploadException,
        FileUploadOfflineException;

/// Handles the three-step file upload protocol:
///
///   1. POST /api/v1/files/upload-url  → get presigned URL + fileId
///   2. PUT presignedUrl               → push bytes directly to Supabase Storage
///   3. POST /api/v1/files/confirm     → tell backend the upload succeeded
///
/// Progress callbacks fire during step 2.
/// When offline, the upload is queued and retried when connectivity returns.
class FileUploadService {
  final FileUploadHttp _http;

  /// Whether the device currently has network connectivity.
  /// Injected so callers (and tests) can control offline behaviour.
  final bool Function() _isOnline;
  final SyncQueueManager _syncQueue;

  FileUploadService({
    required ApiClient apiClient,
    required bool Function() isOnline,
    required SyncQueueManager syncQueue,
  })  : _http = FileUploadHttp(apiClient),
        _isOnline = isOnline,
        _syncQueue = syncQueue;

  /// Upload [file] with an optional [onProgress] callback.
  ///
  /// Throws [FileUploadOfflineException] if offline — the caller should
  /// present appropriate UI and the upload is queued for retry.
  /// Throws [FileUploadException] on any other failure.
  Future<UploadResult> upload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context, // e.g. 'message', 'profile', 'assignment'
  }) async {
    if (!_isOnline()) {
      await _queueForLater(file, context: context);
      throw const FileUploadOfflineException(
        'No connection — upload queued and will retry automatically.',
      );
    }

    final mimeType = _http.detectMime(file);
    final fileName = file.path.split(Platform.pathSeparator).last;

    final uploadUrlData = await _http.requestPresignedUrl(
      fileName: fileName,
      mimeType: mimeType,
      context: context,
    );

    final presignedUrl = uploadUrlData['uploadUrl'] as String;
    final fileId = uploadUrlData['fileId'] as String;

    await _http.putToStorage(
      presignedUrl: presignedUrl,
      file: file,
      mimeType: mimeType,
      onProgress: onProgress,
    );

    final fileUrl = await _http.confirmUpload(fileId: fileId);

    return UploadResult(fileUrl: fileUrl, fileId: fileId);
  }

  /// Queue the upload as a pending sync operation so it retries automatically.
  Future<void> _queueForLater(File file, {String? context}) async {
    final operation = SyncOperation(
      id: 'upload_${DateTime.now().millisecondsSinceEpoch}',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: file.path,
      tenantId: '', // populated by sync service on retry
      data: {
        'filePath': file.path,
        if (context != null) 'context': context,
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
  );
});
