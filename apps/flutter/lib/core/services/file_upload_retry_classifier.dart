import 'package:dio/dio.dart';

/// True only for the backend's exact confirmation that reserved bytes do not
/// exist. An arbitrary 404 must never authorize a second PUT.
bool isUncommittedUpload(DioException error) {
  if (error.response?.statusCode != 404) return false;
  final data = error.response?.data;
  if (data is! Map) return false;
  final nested = data['error'];
  final code = nested is Map ? nested['code'] : data['code'];
  return code == 'FILE.NOT_FOUND';
}

/// Storage responses that mean an expiring presigned capability itself can no
/// longer be used. Other failures retain the same reservation for safe replay.
bool isRejectedUploadReservation(DioException error) =>
    const {400, 401, 403}.contains(error.response?.statusCode);
