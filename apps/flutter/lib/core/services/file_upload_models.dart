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
