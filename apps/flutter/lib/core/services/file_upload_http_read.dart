import 'dart:io';
import 'package:dio/dio.dart';
import 'package:mime/mime.dart';
import 'file_upload_http.dart';
import 'file_upload_models.dart';

/// Read-side helpers of the upload protocol (signed URL fetch, MIME sniff),
/// split from [FileUploadHttp] so the write path stays under the surface cap.
extension FileUploadHttpRead on FileUploadHttp {
  /// Step 3b: fetch a short-lived signed download URL for a confirmed file via
  /// GET /files/:id. The confirm response stores only the path (bytes are not
  /// world-readable), so the usable url is minted here. Returns '' if unsignable.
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
