import 'dart:io';

import 'file_upload_http.dart';
import 'file_upload_models.dart';

/// Durable upload reservation for a stable storage path.
///
/// New operations persist the presigned capability before PUT. Legacy queue
/// rows contain only the path/metadata because they were checkpointed after a
/// successful PUT; [putWasAcknowledged] preserves that migration contract.
class FileUploadCheckpoint {
  final String path;
  final String category;
  final String fileName;
  final String mimeType;
  final int sizeBytes;
  final String? uploadUrl;
  final int? uploadUrlExpiresAt;

  const FileUploadCheckpoint({
    required this.path,
    required this.category,
    required this.fileName,
    required this.mimeType,
    required this.sizeBytes,
    this.uploadUrl,
    this.uploadUrlExpiresAt,
  });

  static FileUploadCheckpoint? fromData(Map<String, dynamic> data) {
    final path = data['uploadedPath'];
    final category = data['uploadCategory'];
    final fileName = data['uploadFileName'];
    final mimeType = data['uploadMimeType'];
    final sizeBytes = data['uploadSizeBytes'];
    final uploadUrl = data['uploadUrl'];
    final uploadUrlExpiresAt = data['uploadUrlExpiresAt'];
    if (path is! String ||
        category is! String ||
        fileName is! String ||
        mimeType is! String ||
        sizeBytes is! int) {
      return null;
    }
    return FileUploadCheckpoint(
      path: path,
      category: category,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: sizeBytes,
      uploadUrl: uploadUrl is String ? uploadUrl : null,
      uploadUrlExpiresAt: uploadUrlExpiresAt is int ? uploadUrlExpiresAt : null,
    );
  }

  static bool putWasAcknowledged(Map<String, dynamic> data) {
    final explicit = data['uploadPutAcknowledged'];
    if (explicit is bool) return explicit;
    return !data.containsKey('uploadUrl');
  }

  bool hasUsableUploadUrl(int now) =>
      uploadUrl != null &&
      uploadUrl!.isNotEmpty &&
      (uploadUrlExpiresAt == null || uploadUrlExpiresAt! > now + 5000);

  Map<String, dynamic> toReservationPatch() => {
        'uploadedPath': path,
        'uploadCategory': category,
        'uploadFileName': fileName,
        'uploadMimeType': mimeType,
        'uploadSizeBytes': sizeBytes,
        if (uploadUrl != null) 'uploadUrl': uploadUrl,
        if (uploadUrlExpiresAt != null)
          'uploadUrlExpiresAt': uploadUrlExpiresAt,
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
      path: presigned['path'] as String,
      category: category,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: sizeBytes,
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
    return _http.confirmUpload(
      path: checkpoint.path,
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
