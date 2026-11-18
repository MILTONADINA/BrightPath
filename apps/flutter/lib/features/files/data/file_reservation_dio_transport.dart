import 'dart:typed_data';

import 'package:dio/dio.dart';

import 'file_reservation_transport.dart';
import 'file_upload_capability.dart';

/// [FileReservationTransport] over the authenticated NestJS client Dio
/// (`ApiClient.dio`, which carries the auth interceptor and TLS policy).
///
/// Interim until `swagger:export` regenerates `brightpath_mobile_api` with
/// the `/files/reservations*` operations; then this delegates to the
/// generated API. Responses are parsed into a capability held in memory only.
class FileReservationDioTransport implements FileReservationTransport {
  FileReservationDioTransport(this._dio);

  final Dio _dio;

  @override
  Future<FileReservationGrant> reserve(FileReservationRequest request) =>
      _grant(
        () => _dio.post<Object?>('/files/reservations', data: request.toJson()),
      );

  @override
  Future<FileReservationGrant> reacquire(
    String reservationRef,
    int offset,
  ) => _grant(
    () => _dio.post<Object?>(
      '/files/reservations/${Uri.encodeComponent(reservationRef)}/reacquire',
      data: {'offset': offset},
    ),
  );

  @override
  Future<String> confirm(
    String reservationRef,
    int bytes,
    String checksum,
  ) async {
    final body = await _call(
      () => _dio.post<Object?>(
        '/files/reservations/${Uri.encodeComponent(reservationRef)}/confirm',
        data: {'bytes': bytes, 'checksum': checksum},
      ),
    );
    final fileId = body['file_id'];
    if (body['state'] != 'QUARANTINED' || fileId is! String) {
      throw FileTransportDenial('FILE.CONFIRM.UNEXPECTED_STATE');
    }
    return fileId;
  }

  Future<FileReservationGrant> _grant(
    Future<Response<Object?>> Function() send,
  ) async {
    final body = await _call(send);
    final capability = body['capability'];
    final ref = body['reservation_ref'];
    final offset = body['offset'];
    if (capability is! Map || ref is! String || offset is! int) {
      throw FileTransportDenial('FILE.RESERVATION.MALFORMED');
    }
    final url = capability['url'];
    final expires = capability['expires_at'];
    if (url is! String || expires is! String) {
      throw FileTransportDenial('FILE.RESERVATION.MALFORMED');
    }
    return FileReservationGrant(
      reservationRef: ref,
      offset: offset,
      capability: FileUploadCapability(
        uri: Uri.parse(url),
        expiresAt: DateTime.parse(expires),
      ),
    );
  }

  /// Unwraps the response envelope; maps a typed 4xx refusal to a denial.
  Future<Map<String, Object?>> _call(
    Future<Response<Object?>> Function() send,
  ) async {
    try {
      final response = await send();
      final data = response.data;
      final inner = data is Map && data['data'] is Map ? data['data'] : data;
      if (inner is Map<String, Object?>) return inner;
      if (inner is Map) return inner.cast<String, Object?>();
      throw FileTransportDenial('FILE.RESPONSE.MALFORMED');
    } on DioException catch (error) {
      final status = error.response?.statusCode;
      final body = error.response?.data;
      if (status != null && status >= 400 && status < 500 && body is Map) {
        final code =
            body['code'] ??
            (body['error'] is Map ? (body['error'] as Map)['code'] : null);
        throw FileTransportDenial(code is String ? code : 'HTTP_$status');
      }
      rethrow;
    }
  }
}

/// PUTs bytes to the capability with a bare Dio: no auth interceptor (the
/// session token must never reach storage) and no logging interceptor (the
/// capability must never reach a log). Errors are re-thrown stripped of the
/// request URL so a crash reporter cannot capture the capability.
class DirectFileByteTransfer implements FileByteTransfer {
  DirectFileByteTransfer({Dio? dio}) : _dio = dio ?? Dio();

  final Dio _dio;

  @override
  Future<void> put(
    FileUploadCapability capability,
    Uint8List bytes,
    String contentType,
  ) async {
    try {
      await _dio.putUri<void>(
        capability.uri,
        data: Stream<List<int>>.value(bytes),
        options: Options(
          headers: {
            Headers.contentTypeHeader: contentType,
            Headers.contentLengthHeader: bytes.length,
            'x-upsert': 'false',
          },
        ),
      );
    } on DioException catch (error) {
      throw FileTransferFailed(error.response?.statusCode);
    }
  }
}
