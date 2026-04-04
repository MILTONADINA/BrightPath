import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mime/mime.dart';
import '../api/api_client.dart';
import '../offline/connectivity_monitor.dart';
import '../offline/sync_queue.dart';
import '../offline/sync_service.dart' show syncQueueProvider;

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

// ── Service ───────────────────────────────────────────────────────────────────

/// Handles the three-step file upload protocol:
///
///   1. POST /api/v1/files/upload-url  → get presigned URL + fileId
///   2. PUT presignedUrl               → push bytes directly to Supabase Storage
///   3. POST /api/v1/files/confirm     → tell backend the upload succeeded
///
/// Progress callbacks fire during step 2.
/// When offline, the upload is queued and retried when connectivity returns.
class FileUploadService {
  final ApiClient _apiClient;

  /// Whether the device currently has network connectivity.
  /// Injected so callers (and tests) can control offline behaviour.
  final bool Function() _isOnline;
  final SyncQueueManager _syncQueue;

  // Separate Dio instance without auth headers for the presigned PUT
  static final Dio _storageDio = Dio(BaseOptions(
    connectTimeout: const Duration(seconds: 30),
    receiveTimeout: const Duration(seconds: 30),
    sendTimeout: const Duration(seconds: 120),
  ));

  FileUploadService({
    required ApiClient apiClient,
    required bool Function() isOnline,
    required SyncQueueManager syncQueue,
  })  : _apiClient = apiClient,
        _isOnline = isOnline,
        _syncQueue = syncQueue;

  /// Upload [file] with an optional [onProgress] callback.
  ///
  /// Throws [FileUploadOfflineException] if offline — the caller should
  /// present appropriate UI and the upload is queued for retry.
  /// Throws [FileUploadException] on any other failure.
  Future<UploadResult> upload(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context, // e.g. 'message', 'profile', 'assignment'
  }) async {
    // --- Offline guard ---
    if (!_isOnline()) {
      await _queueForLater(file, context: context);
      throw const FileUploadOfflineException(
        'No connection — upload queued and will retry automatically.',
      );
    }

    final mimeType = _detectMime(file);
    final fileName = file.path.split(Platform.pathSeparator).last;

    // Step 1: Request a presigned upload URL from our backend
    final uploadUrlData = await _requestPresignedUrl(
      fileName: fileName,
      mimeType: mimeType,
      context: context,
    );

    final presignedUrl = uploadUrlData['uploadUrl'] as String;
    final fileId = uploadUrlData['fileId'] as String;

    // Step 2: Upload the file bytes directly to Supabase Storage
    await _putToStorage(
      presignedUrl: presignedUrl,
      file: file,
      mimeType: mimeType,
      onProgress: onProgress,
    );

    // Step 3: Confirm upload completion with the backend
    final fileUrl = await _confirmUpload(fileId: fileId);

    return UploadResult(fileUrl: fileUrl, fileId: fileId);
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> _requestPresignedUrl({
    required String fileName,
    required String mimeType,
    String? context,
  }) async {
    try {
      final response = await _apiClient.post<Map<String, dynamic>>(
        '/files/upload-url',
        data: {
          'fileName': fileName,
          'mimeType': mimeType,
          if (context != null) 'context': context,
        },
      );

      final body = response.data;
      if (body == null) throw const FileUploadException('Empty response from upload-url endpoint');

      // Unwrap { data: { uploadUrl, fileId } } or flat { uploadUrl, fileId }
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

  Future<void> _putToStorage({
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
            ));
          }
        },
      );
    } on DioException catch (e) {
      throw FileUploadException(
        'Failed to upload file to storage: ${e.message}',
      );
    }
  }

  Future<String> _confirmUpload({required String fileId}) async {
    try {
      final response = await _apiClient.post<Map<String, dynamic>>(
        '/files/confirm',
        data: {'fileId': fileId},
      );

      final body = response.data;
      if (body == null) throw const FileUploadException('Empty response from confirm endpoint');

      final payload = body['data'] is Map<String, dynamic>
          ? body['data'] as Map<String, dynamic>
          : body;

      final fileUrl = payload['fileUrl'] as String?;
      if (fileUrl == null) throw const FileUploadException('confirm response missing fileUrl');
      return fileUrl;
    } on DioException catch (e) {
      throw FileUploadException('Failed to confirm upload: ${e.message}');
    }
  }

  String _detectMime(File file) {
    final mime = lookupMimeType(file.path);
    return mime ?? 'application/octet-stream';
  }

  /// Queue the upload as a pending sync operation so it retries automatically.
  Future<void> _queueForLater(File file, {String? context}) async {
    final operation = SyncOperation(
      id: 'upload_${DateTime.now().millisecondsSinceEpoch}',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: file.path,
      tenantId: '', // populated by sync service on retry
      data: {
        'filePath': file.path,
        if (context != null) 'context': context,
      },
    );
    await _syncQueue.enqueue(operation);
  }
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

// ── Riverpod Provider ─────────────────────────────────────────────────────────

final fileUploadServiceProvider = Provider<FileUploadService>((ref) {
  return FileUploadService(
    apiClient: ref.read(apiClientProvider),
    isOnline: () => ref.read(isOnlineProvider),
    syncQueue: ref.read(syncQueueProvider),
  );
});

