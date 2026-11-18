import 'dart:typed_data';

import 'file_upload_capability.dart';

/// What the client asks NestJS to reserve (FR-011). No path, bucket or URL:
/// the server assigns the storage location.
class FileReservationRequest {
  const FileReservationRequest({
    required this.purpose,
    required this.scopeRef,
    required this.expectedBytes,
    required this.contentType,
    required this.checksum,
    required this.intentId,
  });

  final String purpose;
  final String scopeRef;
  final int expectedBytes;
  final String contentType;
  final String checksum;
  final String intentId;

  Map<String, Object> toJson() => {
    'purpose': purpose,
    'scope_ref': scopeRef,
    'expected_bytes': expectedBytes,
    'content_type': contentType,
    'checksum': checksum,
    'intent_id': intentId,
  };
}

/// The authenticated NestJS file lifecycle (reserve, reacquire, confirm).
/// Implementations throw [FileTransportDenial] for a typed refusal and let
/// connectivity errors propagate (the checkpoint is then kept for resume).
abstract class FileReservationTransport {
  Future<FileReservationGrant> reserve(FileReservationRequest request);

  Future<FileReservationGrant> reacquire(String reservationRef, int offset);

  /// Returns the quarantined file id.
  Future<String> confirm(String reservationRef, int bytes, String checksum);
}

/// Moves bytes to the exact one-purpose capability (never through NestJS).
abstract class FileByteTransfer {
  Future<void> put(
    FileUploadCapability capability,
    Uint8List bytes,
    String contentType,
  );
}
