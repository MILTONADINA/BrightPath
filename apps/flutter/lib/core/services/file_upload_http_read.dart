import 'dart:io';
import 'package:dio/dio.dart';
import 'package:mime/mime.dart';
import 'file_upload_http.dart';
import 'file_upload_models.dart';

/// Read-side helpers of the upload protocol (signed URL fetch, MIME sniff),
/// split from [FileUploadHttp] so the write path stays under the surface cap.
extension FileUploadHttpRead on FileUploadHttp {
  /// Step 3b: fetch a short-lived signed download URL for a confirmed file via
  /// GET /files/:id (which runs one bounded inspection for a quarantined
  /// file). A signed URL exists only once the file is `usable`; a file still
  /// being checked throws the retryable [FileUploadNotReadyException], a
  /// rejected one the terminal [FileUploadRejectedException]. Returns '' only
  /// when a usable file could not be signed.
  Future<String> fetchSignedUrl(
    String fileId, {
    bool preserveDioException = false,
  }) async {
    try {
      final response =
          await apiClient.get<Map<String, dynamic>>('/files/$fileId');
      final body = response.data;
      if (body == null) return '';
      final payload = body['data'] is Map<String, dynamic>
          ? body['data'] as Map<String, dynamic>
          : body;
      final state = payload['ingestState'];
      if (state == 'rejected') {
        throw const FileUploadRejectedException(
          'The uploaded file did not pass the safety check and cannot be used.',
        );
      }
      if (state is String && state != 'usable') {
        throw const FileUploadNotReadyException(
          'File uploaded; it is still being checked.',
        );
      }
      return (payload['signedUrl'] ?? payload['url'] ?? '') as String;
    } on DioException catch (e) {
      if (preserveDioException) rethrow;
      throw FileUploadException('Failed to fetch file url: ${e.message}');
    }
  }

  String detectMime(File file) {
    final mime = lookupMimeType(file.path);
    return mime ?? 'application/octet-stream';
  }
}
