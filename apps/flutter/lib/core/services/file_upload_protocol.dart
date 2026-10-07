import 'dart:io';

import 'file_upload_http.dart';
import 'file_upload_http_read.dart';
import 'file_upload_checkpoint.dart';
import 'file_upload_models.dart';

export 'file_upload_checkpoint.dart' show FileUploadCheckpoint;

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
      reservationId: presigned['reservationId'] as String,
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
      reservationId: checkpoint.reservationId,
      path: checkpoint.reservationId == null ? checkpoint.path : null,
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
