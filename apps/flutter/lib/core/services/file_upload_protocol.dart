import 'dart:io';

import 'file_upload_http.dart';
import 'file_upload_models.dart';

/// Durable upload checkpoint for one queued upload (feature 26 FR-012/FR-013).
///
/// Only non-authorizing data may be serialized: file identity and progress.
/// The server-selected signed capability ([uploadUrl], [uploadUrlExpiresAt]) and
/// the server-selected object key ([path]) are populated exclusively by
/// [FileUploadProtocol.reserve] for one attempt, live only in memory, and are
/// never written by [toReservationPatch]/[toUploadedPatch].
///
/// [fromData] deliberately ignores the legacy `uploadUrl`, `uploadUrlExpiresAt`
/// and `uploadedPath` keys, so a checkpoint restored from a queue record holds
/// no authority and must reacquire a capability before any byte transfer.
class FileUploadCheckpoint {
  final String category;
  final String fileName;
  final String mimeType;
  final int sizeBytes;

  /// Progress state: the provider acknowledged this reservation's bytes.
  final bool putAcknowledged;

  /// In-memory-only one-purpose capability. Null on a restored checkpoint.
  final String? uploadUrl;
  final int? uploadUrlExpiresAt;

  /// In-memory-only server-selected object key, required to confirm.
  final String? path;

  const FileUploadCheckpoint({
    required this.category,
    required this.fileName,
    required this.mimeType,
    required this.sizeBytes,
    this.putAcknowledged = false,
    this.uploadUrl,
    this.uploadUrlExpiresAt,
    this.path,
  });

  static FileUploadCheckpoint? fromData(Map<String, dynamic> data) {
    final category = data['uploadCategory'];
    final fileName = data['uploadFileName'];
    final mimeType = data['uploadMimeType'];
    final sizeBytes = data['uploadSizeBytes'];
    if (category is! String ||
        fileName is! String ||
        mimeType is! String ||
        sizeBytes is! int) {
      return null;
    }
    // A legacy record's uploadUrl/uploadUrlExpiresAt/uploadedPath are NOT
    // read: a previously issued capability never authorizes a new attempt.
    return FileUploadCheckpoint(
      category: category,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: sizeBytes,
      putAcknowledged: putWasAcknowledged(data),
    );
  }

  static bool putWasAcknowledged(Map<String, dynamic> data) {
    final explicit = data['uploadPutAcknowledged'];
    if (explicit is bool) return explicit;
    // Legacy rows were checkpointed after a successful PUT and carry no URL.
    return !data.containsKey('uploadUrl');
  }

  /// True only for a capability this process recently received and that has not
  /// expired. A restored checkpoint always returns false.
  bool hasUsableCapability(int now) =>
      uploadUrl != null &&
      uploadUrl!.isNotEmpty &&
      path != null &&
      path!.isNotEmpty &&
      (uploadUrlExpiresAt == null || uploadUrlExpiresAt! > now + 5000);

  Map<String, dynamic> toReservationPatch() => {
        'uploadCategory': category,
        'uploadFileName': fileName,
        'uploadMimeType': mimeType,
        'uploadSizeBytes': sizeBytes,
        'uploadPutAcknowledged': false,
      };

  Map<String, dynamic> toUploadedPatch() => {
        ...toReservationPatch(),
        'uploadPutAcknowledged': true,
      };
}

/// Executes the presign/PUT/confirm protocol while exposing the durable boundary
/// between PUT and confirm to [FileUploadService].
class FileUploadProtocol {
  final FileUploadHttp _http;

  const FileUploadProtocol(this._http);

  Future<FileUploadCheckpoint> reserve(
    File file, {
    String? context,
    bool preserveDioException = false,
  }) async {
    final mimeType = _http.detectMime(file);
    final fileName = file.path.split(Platform.pathSeparator).last;
    final sizeBytes = await file.length();
    final category = FileUploadHttp.categoryForContext(context);
    final presigned = await _http.requestPresignedUrl(
      filename: fileName,
      mimeType: mimeType,
      fileSize: sizeBytes,
      category: category,
      preserveDioException: preserveDioException,
    );
    final expiresIn = presigned['expiresIn'];
    return FileUploadCheckpoint(
      category: category,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: sizeBytes,
      path: presigned['path'] as String,
      uploadUrl: presigned['uploadUrl'] as String,
      uploadUrlExpiresAt: expiresIn is num
          ? DateTime.now()
              .add(Duration(seconds: expiresIn.toInt()))
              .millisecondsSinceEpoch
          : null,
    );
  }

  Future<void> put(
    File file,
    FileUploadCheckpoint checkpoint, {
    void Function(UploadProgress)? onProgress,
    bool preserveDioException = false,
  }) {
    final uploadUrl = checkpoint.uploadUrl;
    if (uploadUrl == null || uploadUrl.isEmpty) {
      throw const FileUploadException('Upload reservation has no upload URL');
    }
    return _http.putToStorage(
      presignedUrl: uploadUrl,
      file: file,
      mimeType: checkpoint.mimeType,
      onProgress: onProgress,
      preserveDioException: preserveDioException,
    );
  }

  Future<String> confirm(
    FileUploadCheckpoint checkpoint, {
    bool preserveDioException = false,
  }) {
    final path = checkpoint.path;
    if (path == null || path.isEmpty) {
      throw const FileUploadException('Upload reservation has no object key');
    }
    return _http.confirmUpload(
      path: path,
      category: checkpoint.category,
      fileName: checkpoint.fileName,
      mimeType: checkpoint.mimeType,
      sizeBytes: checkpoint.sizeBytes,
      preserveDioException: preserveDioException,
    );
  }

  Future<String> fetchSignedUrl(
    String fileId, {
    bool preserveDioException = false,
  }) {
    return _http.fetchSignedUrl(
      fileId,
      preserveDioException: preserveDioException,
    );
  }
}
