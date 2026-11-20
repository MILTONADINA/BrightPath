/// Feature 26 file transfer custody on the device (BP-FILE-TRANSFER-001,
/// BP-FILE-REVOCATION-BOUNDARY-001).
///
/// A file capability is a short-lived bearer chosen by the server. The client
/// holds it in memory for one attempt, never chooses a bucket path and never
/// persists it. Only a non-authorizing checkpoint (an opaque reservation
/// reference plus acknowledged offset) may be written to the durable queue.
library;

/// Opaque server reference: no ':', '/', '?', '.', '=' so it cannot be a URL,
/// a storage path or a signed token.
final RegExp _opaqueReference = RegExp(r'^[A-Za-z0-9_-]{8,128}$');

/// In-memory, one-purpose capability. Deliberately has no `toJson` and its
/// `toString` never prints the URL, so it cannot reach a queue, log or export.
class TransferCapability {
  const TransferCapability({required this.url, required this.expiresAt});

  final String url;
  final DateTime expiresAt;

  /// A bearer is bounded by its expiry only; the client cannot recheck
  /// BrightPath authority after issuance, so it never claims it can.
  bool usableAt(DateTime now) => now.isBefore(expiresAt);

  @override
  String toString() => 'TransferCapability(expiresAt: $expiresAt)';
}

/// The only transfer state that may persist: reference and progress.
class TransferCheckpoint {
  const TransferCheckpoint._(
    this.reservationRef,
    this.acknowledgedOffset,
    this.totalBytes,
  );

  final String reservationRef;
  final int acknowledgedOffset;
  final int totalBytes;

  /// Allowlist build: every other key (url, token, path, headers) is dropped,
  /// and a reference that is not opaque or an impossible offset is refused.
  static TransferCheckpoint? fromJson(Map<String, Object?> json) {
    final ref = json['reservationRef'];
    final offset = json['acknowledgedOffset'];
    final total = json['totalBytes'];
    if (ref is! String || !_opaqueReference.hasMatch(ref)) return null;
    if (offset is! int || total is! int) return null;
    if (offset < 0 || total <= 0 || offset > total) return null;
    return TransferCheckpoint._(ref, offset, total);
  }

  Map<String, Object?> toJson() => {
    'reservationRef': reservationRef,
    'acknowledgedOffset': acknowledgedOffset,
    'totalBytes': totalBytes,
  };

  /// Advances only on a server acknowledgement of the next contiguous range.
  TransferCheckpoint? acknowledge({
    required int offset,
    required int length,
    required bool serverAcknowledged,
  }) {
    if (!serverAcknowledged || offset != acknowledgedOffset || length <= 0) {
      return null;
    }
    if (offset + length > totalBytes) return null;
    return TransferCheckpoint._(reservationRef, offset + length, totalBytes);
  }

  /// A complete checkpoint makes the file eligible to ASK for confirmation; it
  /// is never confirmation, and one PUT success never implies resumability.
  bool get eligibleToRequestConfirmation => acknowledgedOffset == totalBytes;
}

/// Honest product copy for a file that was shared before access was removed.
/// It never claims immediate revocation or recall of delivered bytes.
String deliveredBytesNotice(String sharedAtLocalTime) =>
    'This file was shared at $sharedAtLocalTime; copies already downloaded '
    'cannot be recalled.';
