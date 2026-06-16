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
        FileUploadOfflineException,
        FileUploadNonRetryableException;

/// Replays a queued `file_uploads` [SyncOperation] by re-running the real
/// 3-step presigned protocol. Injected into [SyncService] (typedef-DI) so the
/// generic `/sync/record/<table>` drain — which the backend rejects for
/// `file_uploads` (R4-05) — never handles attachment ops. Throws on failure so
/// the drain retries/marks-failed like any other op.
typedef FileUploadReplay = Future<void> Function(SyncOperation op);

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
    return _performUpload(file, onProgress: onProgress, context: context);
  }

  /// The three-step presigned upload, shared by [upload] and [replayQueued].
  Future<UploadResult> _performUpload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context,
  }) async {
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

  /// R4-05: replay a queued offline upload. The sync drain calls this for
  /// `file_uploads` ops instead of POSTing to `/sync/record/file_uploads`
  /// (which the backend rejects). Re-runs the real presigned protocol against
  /// the locally-captured file.
  ///
  /// Failure routing (R4-44 — no silent data loss): if the source file was
  /// evicted from disk, or the op is malformed (no `filePath`), the upload can
  /// NEVER succeed on retry. Throw [FileUploadNonRetryableException] so the
  /// drain dead-letters the op (→ `failed`) and the [SyncStatusBanner] tells
  /// the user the attachment didn't sync — rather than silently dropping it.
  /// Transient (network) failures from [_performUpload] propagate as ordinary
  /// errors so the op stays queued for another attempt.
  Future<void> replayQueued(SyncOperation op) async {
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
    await _performUpload(file, context: op.data['context'] as String?);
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
