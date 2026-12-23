part of 'file_upload_service.dart';

extension _FileUploadServiceEnqueue on FileUploadService {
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
    } on SyncSchoolUnconfirmed catch (error) {
      await _outbox.deleteIfOwned(staged.path);
      throw FileUploadException(error.message);
    } catch (_) {
      await _outbox.deleteIfOwned(staged.path);
      rethrow;
    }
    if (deferred) {
      await _syncQueue.settleCustody();
      throw const FileUploadOfflineException(
        'Upload paused by a server rate limit. The file was not sent; it is '
        'saved on this device.',
      );
    }
    return operation;
  }
}
