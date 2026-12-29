/// Durable queue payload keys that only a record written before the custody
/// fix may still carry: the signed capability, its expiry and the
/// server-selected object key. A reservation scrubs them (feature 26 FR-012).
const legacyUploadCapabilityKeys = <String>[
  'uploadUrl',
  'uploadUrlExpiresAt',
  'uploadedPath',
];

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

/// The send failed and nothing could be kept on the device.
class FileUploadNotSavedException extends FileUploadException {
  const FileUploadNotSavedException(super.message);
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
