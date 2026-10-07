part of 'file_upload_service.dart';

/// Queue admission, replay and discard for durable uploads — split from the
/// transfer part so the byte-transfer protocol stays under the surface cap.
extension _FileUploadServiceQueue on FileUploadService {
  Future<void> _replayQueued(SyncOperation operation) async {
    final result = await _runQueuedOperation(
      operation,
      preserveDioException: true,
    );
    await _reconcile(operation.data, result);
    await _outbox.deleteIfOwned(operation.data['filePath'] as String?);
    _liveCapabilities.remove(operation.id);
  }

  Future<void> _discardQueued(SyncOperation operation) async {
    _liveCapabilities.remove(operation.id);
    await _syncQueue.markCompleted(operation.id);
    await _outbox.deleteIfOwned(operation.data['filePath'] as String?);
  }

  /// Queue an upload; [reconcile] carries ids needed for replay write-back.
  Future<SyncOperation> _stageAndEnqueue(
    File file, {
    required bool claimed,
    String? context,
    Map<String, dynamic>? reconcile,
  }) async {
    final owner = SyncOwnerScope.require(
      tenantId: _currentTenantId?.call(),
      userId: _currentUserId?.call(),
    );
    final staged = await _outbox.stage(file);
    final operation = FileUploadQueueOperation.build(
      filePath: staged.path,
      tenantId: owner.tenantId,
      userId: owner.userId,
      context: context,
      reconcile: reconcile,
    );
    var deferred = false;
    try {
      if (claimed) {
        deferred = !await _syncQueue.enqueueClaimed(operation);
      } else {
        await _syncQueue.enqueue(operation);
      }
    } catch (_) {
      await _outbox.deleteIfOwned(staged.path);
      rethrow;
    }
    if (deferred) {
      throw const FileUploadOfflineException(
        'Upload paused by a server rate limit — queued for automatic retry.',
      );
    }
    return operation;
  }

  String _friendlyDioMessage(DioException error) {
    final path = error.requestOptions.path;
    final prefix = path == '/files/upload-url'
        ? 'Failed to get upload URL'
        : path == '/files/confirm'
            ? 'Failed to confirm upload'
            : path.startsWith('/files/')
                ? 'Failed to fetch file url'
                : 'Failed to upload file to storage';
    return '$prefix: ${error.message ?? error.type.name}';
  }
}
