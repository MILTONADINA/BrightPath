/// FR-007 (BP-FILE-CAPABILITY-CUSTODY-001): a direct upload capability is a
/// CREDENTIAL. This type exists only in request-lifetime memory.
///
/// It deliberately has no `toJson`, no serializer and a redacting
/// [toString], so it cannot be written to Drift, preferences, queues, logs,
/// crash reports, the clipboard or a notification by accident. Code that
/// needs the URL reads [uri] at the single transfer call site.
class FileUploadCapability {
  FileUploadCapability({required this.uri, required this.expiresAt});

  final Uri uri;
  final DateTime expiresAt;

  bool isExpiredAt(DateTime now) => !now.isBefore(expiresAt);

  @override
  String toString() => 'FileUploadCapability(<redacted>)';
}

/// One reservation grant answered by NestJS: the opaque, non-authorizing
/// reference plus a fresh capability and the server-acknowledged offset.
class FileReservationGrant {
  FileReservationGrant({
    required this.reservationRef,
    required this.capability,
    required this.offset,
  });

  final String reservationRef;
  final FileUploadCapability capability;
  final int offset;

  @override
  String toString() =>
      'FileReservationGrant(ref: <opaque>, offset: $offset, capability: <redacted>)';
}

/// Typed refusal from NestJS (keyed by `code`, never by HTTP status).
class FileTransportDenial implements Exception {
  FileTransportDenial(this.code);

  final String code;

  @override
  String toString() => 'FileTransportDenial($code)';
}

/// Byte transfer failed. Carries no URL, header or path (crash-report safe).
class FileTransferFailed implements Exception {
  FileTransferFailed(this.statusCode);

  final int? statusCode;

  @override
  String toString() => 'FileTransferFailed(status: ${statusCode ?? 'none'})';
}
