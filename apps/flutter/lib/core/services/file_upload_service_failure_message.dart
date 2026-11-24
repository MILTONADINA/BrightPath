part of 'file_upload_service.dart';

/// The user-facing message for a failed upload, named by the failed step.
extension _FileUploadServiceFailureMessage on FileUploadService {
  String _friendlyDioMessage(DioException error) {
    final path = error.requestOptions.path;
    final prefix = path == '/files/upload-url'
        ? 'Failed to get upload URL'
        : path == '/files/confirm'
            ? 'Failed to confirm upload'
            : path.startsWith('/files/')
                ? 'Failed to fetch file url'
                : 'Failed to upload file to storage';
    return '$prefix: ${error.message ?? error.type.name}';
  }
}
