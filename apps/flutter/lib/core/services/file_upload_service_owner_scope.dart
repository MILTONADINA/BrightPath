part of 'file_upload_service.dart';

final class _FileUploadOwnerChanged implements Exception {
  const _FileUploadOwnerChanged();
}

extension _FileUploadServiceOwnerScope on FileUploadService {
  bool _hasCurrentOwner(SyncOperation operation) =>
      _currentTenantId?.call()?.trim() == operation.tenantId &&
      _currentUserId?.call()?.trim() == operation.userId;

  void _requireCurrentOwner(SyncOperation operation) {
    if (!_hasCurrentOwner(operation)) throw const _FileUploadOwnerChanged();
  }

  Future<Never> _pauseForOwnerChange(
    SyncOperation operation,
    _FileUploadOwnerChanged _,
  ) async {
    await _syncQueue.touchAttempt(
      operation.id,
      'Upload paused because the signed-in account changed.',
    );
    throw const FileUploadOfflineException(
      'Account changed — upload remains queued for its original owner.',
    );
  }
}
