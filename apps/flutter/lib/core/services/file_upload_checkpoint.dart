/// Durable upload reservation identified by an OPAQUE reservation id.
///
/// INV-STORAGE-005: durable queue state carries only server-issued opaque
/// identifiers and acknowledged progress. The presigned capability
/// ([uploadUrl]) is transient — it lives in memory for the current process
/// and is never written to the queue. Rows checkpointed before reservation
/// ids existed carry a legacy `uploadedPath` (and possibly a persisted
/// `uploadUrl`); they are still readable and confirm by path.
class FileUploadCheckpoint {
  /// Opaque reservation id from POST /files/upload-url (new rows).
  final String? reservationId;

  /// Legacy provider path (rows written before reservation ids).
  final String? path;
  final String category;
  final String fileName;
  final String mimeType;
  final int sizeBytes;

  /// Transient capability for the current attempt; never persisted.
  final String? uploadUrl;
  final int? uploadUrlExpiresAt;

  const FileUploadCheckpoint({
    this.reservationId,
    this.path,
    required this.category,
    required this.fileName,
    required this.mimeType,
    required this.sizeBytes,
    this.uploadUrl,
    this.uploadUrlExpiresAt,
  }) : assert(reservationId != null || path != null);

  static FileUploadCheckpoint? fromData(Map<String, dynamic> data) {
    final reservationId = data['uploadReservationId'];
    final path = data['uploadedPath'];
    final category = data['uploadCategory'];
    final fileName = data['uploadFileName'];
    final mimeType = data['uploadMimeType'];
    final sizeBytes = data['uploadSizeBytes'];
    final uploadUrl = data['uploadUrl'];
    final uploadUrlExpiresAt = data['uploadUrlExpiresAt'];
    if ((reservationId is! String && path is! String) ||
        category is! String ||
        fileName is! String ||
        mimeType is! String ||
        sizeBytes is! int) {
      return null;
    }
    return FileUploadCheckpoint(
      reservationId: reservationId is String ? reservationId : null,
      path: path is String ? path : null,
      category: category,
      fileName: fileName,
      mimeType: mimeType,
      sizeBytes: sizeBytes,
      // Legacy rows may still carry a persisted capability; it is read for
      // their replay but never written again.
      uploadUrl: uploadUrl is String ? uploadUrl : null,
      uploadUrlExpiresAt: uploadUrlExpiresAt is int ? uploadUrlExpiresAt : null,
    );
  }

  /// Migration contract: rows without the explicit flag were checkpointed
  /// after a successful PUT unless they persisted a capability.
  static bool putWasAcknowledged(Map<String, dynamic> data) {
    final explicit = data['uploadPutAcknowledged'];
    if (explicit is bool) return explicit;
    return !data.containsKey('uploadUrl');
  }

  bool hasUsableUploadUrl(int now) =>
      uploadUrl != null &&
      uploadUrl!.isNotEmpty &&
      (uploadUrlExpiresAt == null || uploadUrlExpiresAt! > now + 5000);

  /// Durable projection: identifiers and acknowledged progress only.
  Map<String, dynamic> toReservationPatch() => {
        if (reservationId != null) 'uploadReservationId': reservationId,
        if (reservationId == null && path != null) 'uploadedPath': path,
        'uploadCategory': category,
        'uploadFileName': fileName,
        'uploadMimeType': mimeType,
        'uploadSizeBytes': sizeBytes,
        'uploadPutAcknowledged': false,
      };

  Map<String, dynamic> toUploadedPatch() => {
        ...toReservationPatch(),
        'uploadPutAcknowledged': true,
      };
}
