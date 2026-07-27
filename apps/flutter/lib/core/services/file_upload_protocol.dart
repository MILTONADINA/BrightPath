import 'dart:io';

import 'file_upload_http.dart';
import 'file_upload_models.dart';

/// Durable description of bytes already PUT to a stable storage path.
///
/// Persisting this before `/files/confirm` closes the lost-response window:
/// retry confirms the SAME path (which the backend deduplicates) instead of
/// presigning and uploading a second orphaned object.
class FileUploadCheckpoint {
  final String path;
  final String category;
  final String fileName;
  final String mimeType;
  final int sizeBytes;

  const FileUploadCheckpoint({
    required this.path,
    required this.category,
    required this.fileName,
    required this.mimeType,
    required this.sizeBytes,
  });

  static FileUploadCheckpoint? fromData(Map<String, dynamic> data) {
    final path = data['uploadedPath'];
    final category = data['uploadCategory'];
    final fileName = data['uploadFileName'];
    final mimeType = data['uploadMimeType'];
    final sizeBytes = data['uploadSizeBytes'];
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
    );
  }

  Map<String, dynamic> toPatch() => {
        'uploadedPath': path,
        'uploadCategory': category,
        'uploadFileName': fileName,
        'uploadMimeType': mimeType,
        'uploadSizeBytes': sizeBytes,
      };
}

/// Executes the presign/PUT/confirm protocol while exposing the durable boundary
/// between PUT and confirm to [FileUploadService].
class FileUploadProtocol {
  final FileUploadHttp _http;

  const FileUploadProtocol(this._http);

  Future<FileUploadCheckpoint> uploadBytes(
    File file, {
    void Function(UploadProgress)? onProgress,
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
    await _http.putToStorage(
      presignedUrl: presigned['uploadUrl'] as String,
      file: file,
      mimeType: mimeType,
      onProgress: onProgress,
      preserveDioException: preserveDioException,
    );
    return FileUploadCheckpoint(
      path: presigned['path'] as String,
      category: category,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: sizeBytes,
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
