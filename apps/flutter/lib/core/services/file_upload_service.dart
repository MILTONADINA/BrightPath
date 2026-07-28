import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../auth/auth_service.dart';
import '../offline/connectivity_monitor.dart';
import '../offline/sync_queue.dart';
import '../offline/sync_service.dart'
    show CurrentTenantIdProvider, CurrentUserIdProvider, syncQueueProvider;
import 'file_upload_http.dart';
import 'file_upload_models.dart';
import 'file_upload_protocol.dart';
import 'file_upload_queue_operation.dart';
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
    show
        FileUploadReconcile,
        FileUploadReconciler,
        FileUploadReconcileException;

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
  final FileUploadProtocol _protocol;

  /// Whether the device has connectivity (injected so tests control offline).
  final bool Function() _isOnline;
  final SyncQueueManager _syncQueue;

  /// R74: writes a replayed upload's server `fileUrl` back into the originating
  /// entity (send the deferred chat image / set avatar).
  final FileUploadReconcile _reconcile;

  /// F-008: current session user id, stamped on a queued upload so the drain
  /// fences it to its creator (shared-device safety). Null → unstamped.
  final CurrentUserIdProvider? _currentUserId;

  /// Tenant at enqueue time. The drain uses this alongside user identity so a
  /// later tenant reassignment cannot replay an old upload into the new tenant.
  final CurrentTenantIdProvider? _currentTenantId;
  FileUploadService({
    required ApiClient apiClient,
    required bool Function() isOnline,
    required SyncQueueManager syncQueue,
    FileUploadReconcile? reconcile,
    CurrentUserIdProvider? currentUserId,
    CurrentTenantIdProvider? currentTenantId,
  })  : _protocol = FileUploadProtocol(FileUploadHttp(apiClient)),
        _isOnline = isOnline,
        _syncQueue = syncQueue,
        _currentUserId = currentUserId,
        _currentTenantId = currentTenantId,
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
    final checkpoint = await _protocol.uploadBytes(
      file,
      onProgress: onProgress,
      context: context,
    );
    final fileId = await _protocol.confirm(checkpoint);
    final fileUrl = await _protocol.fetchSignedUrl(fileId);
    return UploadResult(fileUrl: fileUrl, fileId: fileId);
  }

  /// R4-05: replay a queued offline `file_uploads` op. R4-44: a gone source file
  /// / missing `filePath` dead-letters via [FileUploadNonRetryableException];
  /// transient failures propagate so the op stays queued. R74: the server url is
  /// RECONCILED into the originating entity via [_reconcile].
  ///
  /// R68 (idempotent replay): confirm creates a storage object + file_uploads row
  /// on a FRESH path each run, so a re-run after a POST-confirm failure orphans a
  /// duplicate. Checkpoint the stable uploaded path BEFORE confirm, then the
  /// fileId after confirm; retries resume without uploading a second object.
  Future<void> replayQueued(SyncOperation op) async {
    final confirmedFileId = op.data['confirmedFileId'] as String?;
    if (confirmedFileId != null) {
      final url = await _protocol.fetchSignedUrl(
        confirmedFileId,
        preserveDioException: true,
      );
      await _reconcile(
        op.data,
        UploadResult(fileUrl: url, fileId: confirmedFileId),
      );
      return;
    }
    var checkpoint = FileUploadCheckpoint.fromData(op.data);
    if (checkpoint == null) {
      final file = _replaySource(op);
      checkpoint = await _protocol.uploadBytes(
        file,
        context: op.data['context'] as String?,
        preserveDioException: true,
      );
      // Persist before confirm: a committed confirm with a lost response can be
      // retried against this same backend-deduplicated path.
      await _syncQueue.patchData(op.id, checkpoint.toPatch());
    }
    final fileId = await _protocol.confirm(
      checkpoint,
      preserveDioException: true,
    );
    await _syncQueue.patchData(op.id, {'confirmedFileId': fileId});
    final url = await _protocol.fetchSignedUrl(
      fileId,
      preserveDioException: true,
    );
    await _reconcile(op.data, UploadResult(fileUrl: url, fileId: fileId));
  }

  File _replaySource(SyncOperation op) {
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
    return file;
  }

  /// Queue the upload as a pending sync op. Self-describing (R74): [reconcile]
  /// carries the originating-entity ids flattened into `data` so the replay can
  /// write the server URL back without external lookup.
  Future<void> _queueForLater(
    File file, {
    String? context,
    Map<String, dynamic>? reconcile,
  }) async {
    final operation = FileUploadQueueOperation.build(
      filePath: file.path,
      tenantId: _currentTenantId?.call() ?? '',
      userId: _currentUserId?.call() ?? '',
      context: context,
      reconcile: reconcile,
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
    currentTenantId: () => ref.read(authProvider).tenantId,
  );
});
