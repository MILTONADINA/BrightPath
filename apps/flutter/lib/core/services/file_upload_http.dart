import 'dart:io';
import 'package:dio/dio.dart';
import '../api/api_client.dart';
import 'file_upload_models.dart';

/// Low-level HTTP helpers for the three-step upload protocol.
/// Kept in a sibling file to keep file_upload_service.dart short.
class FileUploadHttp {
  final ApiClient apiClient;

  /// Separate Dio instance without auth headers for the presigned PUT.
  /// Shared across instances because it holds no per-request state.
  static final Dio _storageDio = Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 30),
      receiveTimeout: const Duration(seconds: 30),
      sendTimeout: const Duration(seconds: 120),
    ),
  );

  FileUploadHttp(this.apiClient);

  /// Map the caller's freeform `context` to the backend FileCategory enum. The
  /// backend RequestUploadUrlDto @IsEnum-validates this against
  /// avatar/document/assignment/chat_attachment.
  static String categoryForContext(String? context) {
    switch (context) {
      case 'message':
      case 'chat':
      case 'chat_image':
        return 'chat_attachment';
      case 'profile':
      case 'avatar':
        return 'avatar';
      case 'assignment':
        return 'assignment';
      default:
        return 'document';
    }
  }

  /// Step 1: Request a presigned upload URL from our backend. The body MUST match
  /// RequestUploadUrlDto exactly ({filename, mimeType, fileSize, category}) — the
  /// backend runs whitelist + forbidNonWhitelisted, so a stray field or a missing
  /// required one 400s. Returns {reservationId, uploadUrl, expiresIn}.
  Future<Map<String, dynamic>> requestPresignedUrl({
    required String filename,
    required String mimeType,
    required int fileSize,
    required String category,
    bool preserveDioException = false,
  }) async {
    try {
      final response = await apiClient.post<Map<String, dynamic>>(
        '/files/upload-url',
        data: {
          'filename': filename,
          'mimeType': mimeType,
          'fileSize': fileSize,
          'category': category,
        },
      );

      final body = response.data;
      if (body == null) {
        throw const FileUploadException(
          'Empty response from upload-url endpoint',
        );
      }

      final payload = body['data'] is Map<String, dynamic>
          ? body['data'] as Map<String, dynamic>
          : body;

      // INV-STORAGE-005: the reservation id is the only durable handle; the
      // capability URL is used for this attempt and never persisted.
      if (payload['uploadUrl'] == null || payload['reservationId'] == null) {
        throw const FileUploadException(
          'upload-url response missing uploadUrl or reservationId',
        );
      }
      return payload;
    } on DioException catch (e) {
      if (preserveDioException) rethrow;
      throw FileUploadException('Failed to get upload URL: ${e.message}');
    }
  }

  /// Step 2: Upload the file bytes directly to Supabase Storage.
  Future<void> putToStorage({
    required String presignedUrl,
    required File file,
    required String mimeType,
    void Function(UploadProgress)? onProgress,
    bool preserveDioException = false,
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
            onProgress(
              UploadProgress(
                fraction: sent / total,
                sent: sent,
                total: total,
              ),
            );
          }
        },
      );
    } on DioException catch (e) {
      if (preserveDioException) rethrow;
      throw FileUploadException(
        'Failed to upload file to storage: ${e.message}',
      );
    }
  }

  /// Step 3: Confirm upload completion with the backend. Body MUST match
  /// ConfirmUploadDto: exactly one of {reservationId (preferred), path
  /// (legacy rows only)} plus category and optional metadata. Returns the
  /// created file record id (the confirm response carries no usable url — the
  /// object is not world-readable; a signed url is fetched separately).
  Future<String> confirmUpload({
    String? reservationId,
    String? path,
    required String category,
    String? fileName,
    String? mimeType,
    int? sizeBytes,
    bool preserveDioException = false,
  }) async {
    if ((reservationId == null) == (path == null)) {
      throw const FileUploadException(
        'confirm needs exactly one of reservationId or path',
      );
    }
    try {
      final response = await apiClient.post<Map<String, dynamic>>(
        '/files/confirm',
        data: {
          if (reservationId != null) 'reservationId': reservationId,
          if (reservationId == null) 'path': path,
          'category': category,
          if (fileName != null) 'fileName': fileName,
          if (mimeType != null) 'mimeType': mimeType,
          if (sizeBytes != null) 'sizeBytes': sizeBytes,
        },
      );

      final body = response.data;
      if (body == null) {
        throw const FileUploadException('Empty response from confirm endpoint');
      }

      final payload = body['data'] is Map<String, dynamic>
          ? body['data'] as Map<String, dynamic>
          : body;

      final id = payload['id'] as String?;
      if (id == null) {
        throw const FileUploadException('confirm response missing id');
      }
      return id;
    } on DioException catch (e) {
      if (preserveDioException) rethrow;
      throw FileUploadException('Failed to confirm upload: ${e.message}');
    }
  }
}
