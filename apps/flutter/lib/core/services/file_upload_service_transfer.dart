part of 'file_upload_service.dart';

extension _FileUploadServiceTransfer on FileUploadService {
  /// The full presigned upload, shared by [upload] and [replayQueued]. Every
  /// irreversible boundary is patched into the durable queue before advancing.
  Future<UploadResult> _runQueuedOperation(
    SyncOperation operation, {
    void Function(UploadProgress)? onProgress,
    required bool preserveDioException,
  }) async {
    var fileId = operation.data['confirmedFileId'] as String?;
    if (fileId == null) {
      var checkpoint = FileUploadCheckpoint.fromData(operation.data);
      if (checkpoint == null) {
        final file = _outbox.replaySource(operation);
        checkpoint = await _protocol.uploadBytes(
          file,
          onProgress: onProgress,
          context: operation.data['context'] as String?,
          preserveDioException: preserveDioException,
        );
        // Persist before confirm: retry uses the same uploaded object and never
        // repeats the PUT after a later-stage connection failure.
        await _syncQueue.patchData(operation.id, checkpoint.toPatch());
      }
      fileId = await _protocol.confirm(
        checkpoint,
        preserveDioException: preserveDioException,
      );
      await _syncQueue.patchData(
        operation.id,
        {'confirmedFileId': fileId},
      );
    }
    final fileUrl = await _protocol.fetchSignedUrl(
      fileId,
      preserveDioException: preserveDioException,
    );
    if (fileUrl.trim().isEmpty) {
      throw const FileUploadException(
        'File uploaded, but its download link is not ready. Retrying safely.',
      );
    }
    return UploadResult(fileUrl: fileUrl, fileId: fileId);
  }

  Future<void> _replayQueued(SyncOperation operation) async {
    final result = await _runQueuedOperation(
      operation,
      preserveDioException: true,
    );
    await _reconcile(operation.data, result);
    await _outbox.deleteIfOwned(operation.data['filePath'] as String?);
  }

  Future<void> _discardQueued(SyncOperation operation) async {
    await _syncQueue.markCompleted(operation.id);
    await _outbox.deleteIfOwned(operation.data['filePath'] as String?);
  }

  /// Queue the upload as a pending sync op. Self-describing (R74): [reconcile]
  /// carries the originating-entity ids flattened into `data` so the replay can
  /// write the server URL back without external lookup.
  Future<SyncOperation> _stageAndEnqueue(
    File file, {
    required bool claimed,
    String? context,
    Map<String, dynamic>? reconcile,
  }) async {
    final staged = await _outbox.stage(file);
    final operation = FileUploadQueueOperation.build(
      filePath: staged.path,
      tenantId: _currentTenantId?.call() ?? '',
      userId: _currentUserId?.call() ?? '',
      context: context,
      reconcile: reconcile,
    );
    try {
      if (claimed) {
        await _syncQueue.enqueueClaimed(operation);
      } else {
        await _syncQueue.enqueue(operation);
      }
      return operation;
    } catch (_) {
      await _outbox.deleteIfOwned(staged.path);
      rethrow;
    }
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
