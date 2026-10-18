// ── Data classes ─────────────────────────────────────────────────────────────

/// Result returned after a successful upload.
class UploadResult {
  /// Permanent public (or signed) URL for the uploaded file.
  final String fileUrl;

  /// Backend file ID — stored alongside messages, profile pictures, etc.
  final String fileId;

  const UploadResult({required this.fileUrl, required this.fileId});
}

/// Progress reported during an active upload (0.0–1.0).
class UploadProgress {
  final double fraction;
  final int sent;
  final int total;

  const UploadProgress({
    required this.fraction,
    required this.sent,
    required this.total,
  });
}

// ── Exceptions ────────────────────────────────────────────────────────────────

class FileUploadException implements Exception {
  final String message;
  const FileUploadException(this.message);

  @override
  String toString() => 'FileUploadException: $message';
}

class FileUploadOfflineException extends FileUploadException {
  const FileUploadOfflineException(super.message);
}

/// Thrown when a queued offline upload can never succeed on retry — the source
/// file was evicted from disk before it could be replayed, or the queued op is
/// malformed (no `filePath`). The sync drain routes this to the dead-letter
/// (`failed`) state rather than silently dropping it, so the user-visible
/// failed-sync surface ([SyncStatusBanner]) reports the lost attachment.
/// Distinct from a transient (retryable) network error, which keeps the op
/// queued for another attempt.
class FileUploadNonRetryableException extends FileUploadException {
  const FileUploadNonRetryableException(super.message);
}

/// The bytes are confirmed but the server's inspection has not concluded yet
/// (INV-STORAGE-004: the file stays quarantined until an inspection of the
/// exact object promotes it). Retryable: the durable operation keeps its
/// confirmed file id and a replay only re-checks readiness — never re-sends.
class FileUploadNotReadyException extends FileUploadException {
  const FileUploadNotReadyException(super.message);
}

/// The server's inspection rejected the confirmed bytes. Terminal: no retry
/// can make them usable, so the operation dead-letters for the user.
class FileUploadRejectedException extends FileUploadNonRetryableException {
  const FileUploadRejectedException(super.message);
}
