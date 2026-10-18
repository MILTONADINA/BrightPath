import 'package:dio/dio.dart';

import '../../../core/offline/sync_retry_policy.dart';

/// Failures that do not prove rejection for the captured outbox owner.
bool retainSecurityOutboxAfter(Object error) {
  if (error is! DioException) return false;
  if (SyncRetryPolicy.isConnectivityError(error)) return true;
  final status = error.response?.statusCode;
  if (status == 401 ||
      status == 408 ||
      status == 429 ||
      (status != null && status >= 500)) {
    return true;
  }
  if (status != 403) return false;
  final data = error.response?.data;
  if (data is! Map) return false;
  final nested = data['error'];
  final code = nested is Map ? nested['code'] : data['code'];
  return code == 'SYNC.USER_CONTEXT.MISMATCH' ||
      code == 'SYNC.TENANT_CONTEXT.MISMATCH';
}
