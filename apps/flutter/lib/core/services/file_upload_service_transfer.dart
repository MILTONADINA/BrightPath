part of 'file_upload_service.dart';

extension _FileUploadServiceTransfer on FileUploadService {
  /// The full presigned upload, shared by [upload] and [replayQueued].
  ///
  /// Only the non-authorizing checkpoint is durable. The signed capability is
  /// held in memory for the current attempt; when it is missing (process
  /// restart) or expired, a fresh capability is acquired under current
  /// authority before any byte is sent (feature 26 FR-012/FR-013).
  Future<UploadResult> _runQueuedOperation(
    SyncOperation operation, {
    void Function(UploadProgress)? onProgress,
    required bool preserveDioException,
  }) async {
    var fileId = operation.data['confirmedFileId'] as String?;
    if (fileId == null) {
      final cached = _liveReservations[operation.id];
      final FileUploadCheckpoint checkpoint;
      final bool resumed;
      if (cached != null &&
          cached.hasUsableCapability(DateTime.now().millisecondsSinceEpoch)) {
        checkpoint = cached;
        resumed = true;
      } else {
        final source = _outbox.replaySource(operation);
        _requireSameBytes(
          FileUploadCheckpoint.fromData(operation.data),
          await source.length(),
        );
        checkpoint = await _reserveAndPersist(operation, source);
        resumed = false;
      }
      fileId = await _confirmOrTransfer(
        operation,
        checkpoint,
        resumed: resumed,
        onProgress: onProgress,
        preserveDioException: preserveDioException,
      );
      _liveReservations.remove(operation.id);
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

  /// Confirms the reservation this attempt already transferred, or moves the
  /// bytes to the reservation's capability and confirms them.
  ///
  /// A resumed attempt may only probe confirm for bytes this process already
  /// PUT; an arbitrary confirm failure is not permission to transfer again. A
  /// refused capability acquisition propagates, so the operation is never
  /// reported as confirmed.
  Future<String> _confirmOrTransfer(
    SyncOperation operation,
    FileUploadCheckpoint checkpoint, {
    required bool resumed,
    void Function(UploadProgress)? onProgress,
    required bool preserveDioException,
  }) async {
    if (resumed) {
      try {
        return await _protocol.confirm(
          checkpoint,
          preserveDioException: preserveDioException,
        );
      } on DioException catch (error) {
        // Only the backend's exact "these bytes do not exist" answer may
        // authorize another PUT to the same reservation.
        if (!isUncommittedUpload(error)) rethrow;
      }
    }
    final transferred = await _putWithRenewal(
      operation,
      _outbox.replaySource(operation),
      checkpoint,
      onProgress: onProgress,
      preserveDioException: preserveDioException,
    );
    _liveReservations[operation.id] = transferred;
    return _protocol.confirm(
      transferred,
      preserveDioException: preserveDioException,
    );
  }

  /// A queued record's identity must still describe the staged bytes; a swap
  /// must never become a new transfer target (FR-013 byte/range mismatch).
  void _requireSameBytes(FileUploadCheckpoint? restored, int sizeBytes) {
    if (restored != null && restored.sizeBytes != sizeBytes) {
      throw const FileUploadNonRetryableException(
        'Staged upload bytes no longer match the queued checkpoint.',
      );
    }
  }

  Future<FileUploadCheckpoint> _reserveAndPersist(
    SyncOperation operation,
    File file,
  ) async {
    final checkpoint = await _protocol.reserve(
      file,
      context: operation.data['context'] as String?,
      preserveDioException: true,
    );
    // The capability stays in memory for this attempt only; the durable patch
    // carries file identity and progress, never the URL or the object key.
    _liveReservations[operation.id] = checkpoint;
    await _syncQueue.patchData(
      operation.id,
      checkpoint.toReservationPatch(),
    );
    return checkpoint;
  }

  Future<void> _putAndCheckpoint(
    SyncOperation operation,
    File file,
    FileUploadCheckpoint checkpoint, {
    void Function(UploadProgress)? onProgress,
    required bool preserveDioException,
  }) async {
    await _protocol.put(
      file,
      checkpoint,
      onProgress: onProgress,
      preserveDioException: preserveDioException,
    );
    await _syncQueue.patchData(operation.id, checkpoint.toUploadedPatch());
  }

  Future<FileUploadCheckpoint> _putWithRenewal(
    SyncOperation operation,
    File file,
    FileUploadCheckpoint checkpoint, {
    void Function(UploadProgress)? onProgress,
    required bool preserveDioException,
  }) async {
    try {
      await _putAndCheckpoint(
        operation,
        file,
        checkpoint,
        onProgress: onProgress,
        preserveDioException: preserveDioException,
      );
      return checkpoint;
    } on DioException catch (error) {
      if (!isRejectedUploadReservation(error)) rethrow;
      final renewed = await _reserveAndPersist(operation, file);
      await _putAndCheckpoint(
        operation,
        file,
        renewed,
        onProgress: onProgress,
        preserveDioException: preserveDioException,
      );
      return renewed;
    }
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
    _liveReservations.remove(operation.id);
    await _syncQueue.markCompleted(operation.id);
    await _outbox.deleteIfOwned(operation.data['filePath'] as String?);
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
