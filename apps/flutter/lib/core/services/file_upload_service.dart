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

  /// R74: writes a replayed upload's server `fileUrl` back into the entity that
  /// referenced the local path (e.g. send the deferred chat image / set avatar).
  final FileUploadReconcile _reconcile;

  /// F-008: resolves the current session user id so a queued offline upload is
  /// stamped with its creator. The sync drain fences ops by `userId`, so an
  /// unstamped op would replay under whoever next signs in on a shared device.
  /// Null (background-isolate replay path, which never queues) → unstamped.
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

  /// Upload [file] with an optional [onProgress] callback.
  ///
  /// Throws [FileUploadOfflineException] if offline — the caller should
  /// present appropriate UI and the upload is queued for retry.
  /// Throws [FileUploadException] on any other failure.
  Future<UploadResult> upload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context, // e.g. 'message', 'profile', 'assignment'
    // R74: originating-entity context (conversationId, clientMessageId, …) so a
    // queued upload can reconcile the server URL back into the right entity on
    // replay. Ignored online (the caller writes the URL back synchronously).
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
  ///
  /// R74: the server `fileUrl` from the replayed upload is RECONCILED back into
  /// the originating entity (chat message / avatar) via [_reconcile]. The op is
  /// marked done only once reconciliation succeeds — a reconcile failure
  /// propagates so the drain retries (transient) or dead-letters (the entity is
  /// unreachable, [FileUploadReconcileException]) rather than orphaning the URL.
  /// Idempotent: re-runs send the same clientMessageId, which the backend dedupes.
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
    final result =
        await _performUpload(file, context: op.data['context'] as String?);
    await _reconcile(op.data, result);
  }

  /// Queue the upload as a pending sync operation so it retries automatically.
  /// The op is SELF-DESCRIBING (R74): [reconcile] carries the originating-entity
  /// identifiers (conversationId, clientMessageId, …) flattened into `data` so
  /// the replay can write the server URL back without external lookup.
  Future<void> _queueForLater(
    File file, {
    String? context,
    Map<String, dynamic>? reconcile,
  }) async {
    // F-008: stamp the current session user so the drain fences this op to its
    // creator (mirrors the attendance/grade/clinic save services). Without it a
    // second user on a shared device could replay another user's queued upload.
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
