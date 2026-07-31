import 'package:dio/dio.dart';

import 'sync_queue.dart';
import 'sync_retry_policy.dart';

/// Apply the durable queue transition for an HTTP/network replay failure.
/// Returns true when this drain must stop to avoid repeating a shared failure.
Future<bool> handleSyncDioFailure(
  SyncQueueManager queue,
  SyncOperation op,
  DioException error,
) async {
  final status = error.response?.statusCode;
  if (status == 401) {
    // AuthInterceptor exhausted refresh and cleared the durable session fence.
    // Preserve every edit's retry budget and stop before charging siblings.
    await queue.touchAttempt(op.id, 'authentication required');
    return true;
  }
  if (status == 429) {
    final retryAt = SyncRetryPolicy.retryAfterAt(error.response!.headers);
    await queue.deferRateLimit(op.id, retryAt);
    return true;
  }
  if (status == 409) {
    await queue.markConflicted(
      op.id,
      'Server value newer — conflict auto-resolved',
    );
    return false;
  }
  if (SyncRetryPolicy.isConnectivityError(error)) {
    // The request never reached the server, so re-anchor without consuming a
    // permanent retry. A superseded op is dropped on the next drain.
    await queue.touchAttempt(op.id, 'offline: ${error.type.name}');
    return false;
  }
  await queue.markFailed(op.id, error.toString());
  return false;
}
