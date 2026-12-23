import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';
import '../auth/auth_service.dart';
import '../offline/connectivity_monitor.dart';
import '../offline/native_offline_admission.dart';
import '../offline/native_offline_boundary.dart';
import '../offline/native_operation_catalogue.dart';
import '../offline/sync_queue.dart';
import '../offline/sync_owner_scope.dart';
import '../offline/sync_retry_policy.dart';
import '../offline/sync_replay_scope.dart';
import '../offline/sync_school_stamp.dart';
import '../offline/sync_service.dart'
    show CurrentTenantIdProvider, CurrentUserIdProvider, syncQueueProvider;
import 'file_upload_http.dart';
import 'file_upload_models.dart';
import 'file_upload_outbox.dart';
import 'file_upload_protocol.dart';
import 'file_upload_queue_operation.dart';
import 'file_upload_reconciler.dart';
import 'file_upload_retry_classifier.dart';

// Re-export data classes + exceptions so callers importing
// file_upload_service.dart keep compiling without changing their imports.
export 'file_upload_models.dart'
    show
        UploadResult,
        UploadProgress,
        FileUploadException,
        FileUploadOfflineException,
        FileUploadNonRetryableException,
        FileUploadNotSavedException,
        legacyUploadCapabilityKeys;
export 'file_upload_outbox.dart' show FileUploadOutbox, UploadOutboxDirectory;
export 'file_upload_protocol.dart'
    show FileUploadCheckpoint, FileUploadProtocol;
export 'file_upload_reconciler.dart'
    show
        FileUploadReconcile,
        FileUploadReconciler,
        FileUploadReconcileException;

part 'file_upload_service_enqueue.dart';
part 'file_upload_service_failure_message.dart';
part 'file_upload_service_provider.dart';
part 'file_upload_service_transfer.dart';
part 'file_upload_service_owner_scope.dart';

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
  final FileUploadOutbox _outbox;

  /// R74: writes a replayed upload's server `fileUrl` back into the originating
  /// entity (send the deferred chat image / set avatar).
  final FileUploadReconcile _reconcile;

  /// F-008: current session user id, stamped on a queued upload so the drain
  /// fences it to its creator (shared-device safety). Null → unstamped.
  final CurrentUserIdProvider? _currentUserId;

  /// Tenant at enqueue time. The drain uses this alongside user identity so a
  /// later tenant reassignment cannot replay an old upload into the new tenant.
  final CurrentTenantIdProvider? _currentTenantId;

  /// Feature 27 FR-003: an offline upload is staged only when the release
  /// profile admits it; the default V1 boundary admits nothing.
  final void Function(String catalogueOperationId) _requireOfflineAdmission;

  /// Feature 26 FR-012/FR-013: the signed capability of an operation's current
  /// reservation. Process memory only — never serialized, never shared across
  /// an account change, and empty after a restart so the next attempt
  /// reacquires under current authority.
  final Map<String, FileUploadCheckpoint> _liveReservations = {};
  FileUploadService({
    required ApiClient apiClient,
    required bool Function() isOnline,
    required SyncQueueManager syncQueue,
    FileUploadReconcile? reconcile,
    CurrentUserIdProvider? currentUserId,
    CurrentTenantIdProvider? currentTenantId,
    FileUploadOutbox? outbox,
    FileUploadProtocol? protocol,
    void Function(String catalogueOperationId)? requireOfflineAdmission,
  })  : _requireOfflineAdmission = requireOfflineAdmission ??
            OfflineQueueGate(NativeOfflineBoundary.firstSchoolPortalV1)
                .requireAdmitted,
        _protocol = protocol ?? FileUploadProtocol(FileUploadHttp(apiClient)),
        _isOnline = isOnline,
        _syncQueue = syncQueue,
        _outbox = outbox ?? FileUploadOutbox(),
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
    // R74: originating-entity context (conversationId, clientMessageId, …) so
    // both foreground and replayed uploads durably reconcile the server URL.
    Map<String, dynamic>? reconcileContext,
  }) async {
    final online = _isOnline();
    if (!online) {
      _requireOfflineAdmission(NativeCatalogueOperation.fileUploadTransfer);
    }
    final (:operation, :kept) = await _stageAndEnqueue(
      file,
      claimed: online,
      context: context,
      reconcile: reconcileContext,
    );
    if (!online) {
      throw const FileUploadOfflineException(
        'No connection — upload queued and will retry automatically.',
      );
    }
    try {
      return await runInSyncReplayScope(operation, () async {
        _requireCurrentOwner(operation);
        final result = await _runQueuedOperation(
          operation,
          onProgress: onProgress,
          preserveDioException: true,
        );
        _requireCurrentOwner(operation);
        if (reconcileContext != null) {
          await _reconcile(operation.data, result);
          _requireCurrentOwner(operation);
        }
        await _outbox.deleteIfOwned(operation.data['filePath'] as String?);
        await _syncQueue.markCompleted(operation.id);
        return result;
      });
    } on _FileUploadOwnerChanged catch (error) {
      if (!kept) await _dropUnkept(operation, error);
      await _pauseForOwnerChange(operation, error);
    } on DioException catch (error) {
      if (!kept) await _dropUnkept(operation, error);
      if (!_hasCurrentOwner(operation)) {
        await _pauseForOwnerChange(operation, const _FileUploadOwnerChanged());
      }
      final message = _friendlyDioMessage(error);
      if (SyncRetryPolicy.isConnectivityError(error)) {
        await _syncQueue.touchAttempt(operation.id, message);
        await _syncQueue.settleCustody();
        throw FileUploadOfflineException(
          '$message. The file was not sent; it is saved on this device.',
        );
      }
      await _syncQueue.markFailed(operation.id, message);
      throw FileUploadException(message);
    } catch (error) {
      if (!kept) await _dropUnkept(operation, error);
      await _syncQueue.markFailed(operation.id, error.toString());
      rethrow;
    }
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
  Future<void> replayQueued(SyncOperation op) => _replayQueued(op);

  /// User-confirmed discard: remove the durable operation before its bytes.
  Future<void> discardQueued(SyncOperation op) => _discardQueued(op);
}
