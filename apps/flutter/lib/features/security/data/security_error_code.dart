import 'package:dio/dio.dart';

import '../../../core/offline/sync_retry_policy.dart';

/// Typed error envelope of a backend refusal (`{code, message, details}`,
/// optionally nested under `error`). Clients discriminate by `code`, never by
/// HTTP status (feature 33 cross-spec convention 3).
class SecurityApiError {
  final int? status;
  final String? code;
  final Map<String, dynamic> details;

  const SecurityApiError({this.status, this.code, this.details = const {}});

  static SecurityApiError? from(Object error) {
    if (error is! DioException) return null;
    final response = error.response;
    if (response == null) return null;
    final body = response.data;
    Map<String, dynamic> envelope = const {};
    if (body is Map) {
      final nested = body['error'];
      envelope = Map<String, dynamic>.from(nested is Map ? nested : body);
    }
    final code = envelope['code'] ?? envelope['error_code'];
    final details = envelope['details'];
    return SecurityApiError(
      status: response.statusCode,
      code: code is String ? code : null,
      details: details is Map ? Map<String, dynamic>.from(details) : const {},
    );
  }
}

/// True when the failure says nothing about the record, only that the network
/// or the backend is unavailable (offline, timeout, 5xx). Drives FR-008.
bool isSecurityBackendUnavailable(Object error) {
  if (error is! DioException) return false;
  if (SyncRetryPolicy.isConnectivityError(error)) return true;
  final status = error.response?.statusCode;
  return status == 408 || (status != null && status >= 500);
}
