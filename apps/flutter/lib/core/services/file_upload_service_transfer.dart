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
      // The live capability (this process only) or the durable projection.
      var checkpoint = _liveCapabilities[operation.id] ??
          FileUploadCheckpoint.fromData(operation.data);
      if (checkpoint == null) {
        final file = _outbox.replaySource(operation);
        checkpoint = await _reserveAndPersist(
          operation,
          file,
        );
        await _putAndCheckpoint(
          operation,
          file,
          checkpoint,
          onProgress: onProgress,
          preserveDioException: preserveDioException,
        );
      } else if (!FileUploadCheckpoint.putWasAcknowledged(operation.data)) {
        // The prior PUT may have committed even though its response was lost.
        // Confirm the stable path before considering another byte transfer.
        try {
          fileId = await _protocol.confirm(
            checkpoint,
            preserveDioException: preserveDioException,
          );
        } on DioException catch (error) {
          if (!isUncommittedUpload(error)) rethrow;
          final file = _outbox.replaySource(operation);
          if (!checkpoint
              .hasUsableUploadUrl(DateTime.now().millisecondsSinceEpoch)) {
            checkpoint = await _reserveAndPersist(operation, file);
          }
          checkpoint = await _putUncommittedReservation(
            operation,
            file,
            checkpoint,
            onProgress: onProgress,
            preserveDioException: preserveDioException,
          );
        }
      }
      fileId ??= await _protocol.confirm(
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
      throw const FileUploadNotReadyException(
        'File uploaded, but its download link is not ready. Retrying safely.',
      );
    }
    return UploadResult(fileUrl: fileUrl, fileId: fileId);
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
    // This durable write happens before any bytes leave the device. A crash or
    // lost PUT response can therefore probe this exact reservation on replay.
    // Only the opaque id and metadata are persisted; the capability stays in
    // memory for this attempt (INV-STORAGE-005).
    _liveCapabilities[operation.id] = checkpoint;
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

  Future<FileUploadCheckpoint> _putUncommittedReservation(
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
}
