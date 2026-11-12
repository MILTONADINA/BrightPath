import 'dart:typed_data';

import 'package:crypto/crypto.dart';

import 'file_reservation_transport.dart';
import 'file_upload_capability.dart';
import 'file_upload_checkpoint.dart';

/// Result of one upload attempt. A quarantined file is NOT usable: scan and
/// attachment are separate server authorities (US-15.3 / US-15.4).
sealed class FileUploadOutcome {
  const FileUploadOutcome();
}

class FileUploadQuarantined extends FileUploadOutcome {
  const FileUploadQuarantined(this.fileId);
  final String fileId;
}

class FileUploadDenied extends FileUploadOutcome {
  const FileUploadDenied(this.code);
  final String code;
}

/// What the caller supplies again on every attempt: the local bytes are the
/// caller's own selected file, never persisted here.
class FileUploadPayload {
  const FileUploadPayload({required this.bytes, required this.contentType});
  final Uint8List bytes;
  final String contentType;

  String get checksum => sha256.convert(bytes).toString();
}

/// FR-007 upload client. The capability lives only inside one call of
/// [_transferAndConfirm]; only the opaque reservation reference and the
/// acknowledged offset are persisted. After restart, expiry or an authority
/// change it re-authenticates through NestJS (the transport's authenticated
/// Dio) and obtains a FRESH capability or a typed denial.
///
/// Native file transfer stays disabled until a native profile admits files
/// (OWNER-FILE-001, FR-018); the server refuses before any read regardless.
class FileUploadClient {
  FileUploadClient({
    required FileReservationTransport transport,
    required FileByteTransfer transfer,
    required FileUploadCheckpointStore checkpoints,
    required FileUploadPrincipal principal,
    DateTime Function()? clock,
  }) : _transport = transport,
       _transfer = transfer,
       _checkpoints = checkpoints,
       _principal = principal,
       _clock = clock ?? DateTime.now;

  final FileReservationTransport _transport;
  final FileByteTransfer _transfer;
  final FileUploadCheckpointStore _checkpoints;
  final FileUploadPrincipal _principal;
  final DateTime Function() _clock;

  Future<FileUploadOutcome> upload({
    required String purpose,
    required String scopeRef,
    required String intentId,
    required FileUploadPayload payload,
  }) async {
    final FileReservationGrant grant;
    try {
      grant = await _transport.reserve(
        FileReservationRequest(
          purpose: purpose,
          scopeRef: scopeRef,
          expectedBytes: payload.bytes.length,
          contentType: payload.contentType,
          checksum: payload.checksum,
          intentId: intentId,
        ),
      );
    } on FileTransportDenial catch (denial) {
      return FileUploadDenied(denial.code);
    }
    await _checkpoints.save(
      FileUploadCheckpoint(
        reservationRef: grant.reservationRef,
        acknowledgedOffset: grant.offset,
        tenantId: _principal.tenantId,
        principalId: _principal.principalId,
      ),
    );
    return _transferAndConfirm(grant, payload);
  }

  /// Resume after process death from ONLY the opaque reference.
  Future<FileUploadOutcome> resume(
    String reservationRef,
    FileUploadPayload payload,
  ) async {
    final checkpoint = await _checkpoints.load(reservationRef);
    if (checkpoint == null) return const FileUploadDenied('FILE.NOT_FOUND');
    if (!checkpoint.belongsTo(_principal)) {
      await _checkpoints.delete(reservationRef);
      return const FileUploadDenied('FILE.PRINCIPAL.CHANGED');
    }
    final FileReservationGrant grant;
    try {
      grant = await _transport.reacquire(
        reservationRef,
        checkpoint.acknowledgedOffset,
      );
    } on FileTransportDenial catch (denial) {
      await _checkpoints.delete(reservationRef);
      return FileUploadDenied(denial.code);
    }
    return _transferAndConfirm(grant, payload);
  }

  Future<FileUploadOutcome> _transferAndConfirm(
    FileReservationGrant grant,
    FileUploadPayload payload,
  ) async {
    final total = payload.bytes.length;
    if (grant.offset < total) {
      if (grant.capability.isExpiredAt(_clock())) {
        // Expired before use: keep the ref; resume() reacquires.
        return const FileUploadDenied('FILE.CAPABILITY.EXPIRED');
      }
      await _transfer.put(grant.capability, payload.bytes, payload.contentType);
      await _checkpoints.save(
        FileUploadCheckpoint(
          reservationRef: grant.reservationRef,
          acknowledgedOffset: total,
          tenantId: _principal.tenantId,
          principalId: _principal.principalId,
        ),
      );
    }
    try {
      final fileId = await _transport.confirm(
        grant.reservationRef,
        total,
        payload.checksum,
      );
      await _checkpoints.delete(grant.reservationRef);
      return FileUploadQuarantined(fileId);
    } on FileTransportDenial catch (denial) {
      // "No bytes received" stays resumable (resume() reacquires and the
      // server decides); every other refusal is terminal for this ref.
      if (denial.code != 'FILE.NOT_FOUND') {
        await _checkpoints.delete(grant.reservationRef);
      }
      return FileUploadDenied(denial.code);
    }
  }
}
