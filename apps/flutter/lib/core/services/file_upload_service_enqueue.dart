part of 'file_upload_service.dart';

extension _FileUploadServiceEnqueue on FileUploadService {
  /// Queue an upload; [reconcile] carries ids needed for replay write-back.
  /// An online upload that cannot be bound to a school is staged only (feature
  /// 27 FR-005): `kept` false, and nothing is queued.
  Future<({SyncOperation operation, bool kept})> _stageAndEnqueue(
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
    if (sendsWithoutJournal(operation)) {
      if (claimed) return (operation: operation, kept: false);
      await _outbox.deleteIfOwned(staged.path);
      throw FileUploadNotSavedException(notSentNothingSaved);
    }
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
    return (operation: operation, kept: true);
  }

  /// Nothing was journaled, so nothing is left: the staged copy goes too. A
  /// server's decided refusal keeps its own words; anything else says that
  /// nothing was saved, so no message can promise a retry that will not come.
  Future<Never> _dropUnkept(SyncOperation operation, Object error) async {
    _liveReservations.remove(operation.id);
    await _outbox.deleteIfOwned(operation.data['filePath'] as String?);
    if (error is DioException && !SyncRetryPolicy.isConnectivityError(error)) {
      throw FileUploadException(_friendlyDioMessage(error));
    }
    throw FileUploadNotSavedException(notSentNothingSaved);
  }
}
