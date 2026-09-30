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
