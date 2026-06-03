import 'dart:io';
import 'package:dio/dio.dart';
import 'package:mime/mime.dart';
import '../api/api_client.dart';
import 'file_upload_models.dart';

/// Low-level HTTP helpers for the three-step upload protocol.
/// Kept in a sibling file to keep file_upload_service.dart short.
class FileUploadHttp {
  final ApiClient apiClient;

  /// Separate Dio instance without auth headers for the presigned PUT.
  /// Shared across instances because it holds no per-request state.
  static final Dio _storageDio = Dio(BaseOptions(
    connectTimeout: const Duration(seconds: 30),
    receiveTimeout: const Duration(seconds: 30),
    sendTimeout: const Duration(seconds: 120),
  ),);

  FileUploadHttp(this.apiClient);

  /// Step 1: Request a presigned upload URL from our backend.
  Future<Map<String, dynamic>> requestPresignedUrl({
    required String fileName,
    required String mimeType,
    String? context,
  }) async {
    try {
      final response = await apiClient.post<Map<String, dynamic>>(
        '/files/upload-url',
        data: {
          'fileName': fileName,
          'mimeType': mimeType,
          if (context != null) 'context': context,
        },
      );

      final body = response.data;
      if (body == null) {
        throw const FileUploadException(
            'Empty response from upload-url endpoint',);
      }

      final payload = body['data'] is Map<String, dynamic>
          ? body['data'] as Map<String, dynamic>
          : body;

      if (payload['uploadUrl'] == null || payload['fileId'] == null) {
        throw const FileUploadException(
          'upload-url response missing uploadUrl or fileId',
        );
      }
      return payload;
    } on DioException catch (e) {
      throw FileUploadException('Failed to get upload URL: ${e.message}');
    }
  }

  /// Step 2: Upload the file bytes directly to Supabase Storage.
  Future<void> putToStorage({
    required String presignedUrl,
    required File file,
    required String mimeType,
    void Function(UploadProgress)? onProgress,
  }) async {
    final fileLength = await file.length();

    try {
      await _storageDio.put<void>(
        presignedUrl,
        data: file.openRead(),
        options: Options(
          headers: {
            'Content-Type': mimeType,
            'Content-Length': fileLength,
          },
        ),
        onSendProgress: (sent, total) {
          if (onProgress != null && total > 0) {
            onProgress(UploadProgress(
              fraction: sent / total,
              sent: sent,
              total: total,
            ),);
          }
        },
      );
    } on DioException catch (e) {
      throw FileUploadException(
        'Failed to upload file to storage: ${e.message}',
      );
    }
  }

  /// Step 3: Confirm upload completion with the backend.
  Future<String> confirmUpload({required String fileId}) async {
    try {
      final response = await apiClient.post<Map<String, dynamic>>(
        '/files/confirm',
        data: {'fileId': fileId},
      );

      final body = response.data;
      if (body == null) {
        throw const FileUploadException('Empty response from confirm endpoint');
      }

      final payload = body['data'] is Map<String, dynamic>
          ? body['data'] as Map<String, dynamic>
          : body;

      final fileUrl = payload['fileUrl'] as String?;
      if (fileUrl == null) {
        throw const FileUploadException('confirm response missing fileUrl');
      }
      return fileUrl;
    } on DioException catch (e) {
      throw FileUploadException('Failed to confirm upload: ${e.message}');
    }
  }

  String detectMime(File file) {
    final mime = lookupMimeType(file.path);
    return mime ?? 'application/octet-stream';
  }
}
