import 'package:dio/dio.dart';

import 'sync_queue.dart';
import 'sync_rate_limit_bucket.dart';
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
  if (status == 403 && _isSyncReplayContextMismatch(_errorCode(error))) {
    // The JWT belongs to a different account or tenant than the durable
    // operation.
    // Preserve this edit and every sibling's retry budget; a later session for
    // the queued owner and tenant can replay it safely.
    await queue.touchAttempt(op.id, 'queued operation context does not match');
    return true;
  }
  if (status == 429) {
    final observedAt = DateTime.now();
    final retryAt = SyncRetryPolicy.retryAfterAt(
      error.response!.headers,
      now: observedAt,
    );
    if (retryAt == null || retryAt <= observedAt.millisecondsSinceEpoch) {
      // Without a usable future deadline, preserving the retry budget would
      // select this queue head on every drain forever. Treat it as a bounded
      // replay failure so normal backoff/dead-lettering applies, then continue
      // with unrelated work.
      await queue.markFailed(
        op.id,
        'rate limited without a future Retry-After deadline',
      );
      return false;
    }
    final bucket = SyncRateLimitBuckets.failedFor(error, op);
    await queue.deferRateLimit(
      op.id,
      retryAt,
      bucket,
      observedAt.millisecondsSinceEpoch,
    );
    return true;
  }
  if (status == 409 && _isPendingIdempotencyReservation(error)) {
    await queue.touchAttempt(op.id, 'idempotency reservation still pending');
    return false;
  }
  if (status == 409) {
    final tombstoneToken = _tombstoneToken(error);
    await queue.markConflicted(
      op.id,
      'Server value newer — conflict auto-resolved',
      dataPatch: {
        if (tombstoneToken != null) '_tombstone_token': tombstoneToken,
      },
    );
    return false;
  }
  if (SyncRetryPolicy.isConnectivityError(error)) {
    // The request never reached the server. Pause the shared-network drain but
    // do not consume the operation's permanent-failure budget.
    final observedAt = DateTime.now();
    await queue.deferConnectivity(
      op.id,
      observedAt
          .add(SyncRetryPolicy.connectivityBackoff)
          .millisecondsSinceEpoch,
      observedAt.millisecondsSinceEpoch,
      'offline: ${error.type.name}',
    );
    return true;
  }
  await queue.markFailed(op.id, error.toString());
  return false;
}

String? _tombstoneToken(DioException error) {
  final data = error.response?.data;
  if (data is! Map) return null;
  final nested = data['error'];
  final details = nested is Map ? nested['details'] : data['details'];
  if (details is! Map) return null;
  final token = details['tombstone_token'];
  return token is String && RegExp(r'^[a-fA-F0-9]{64}$').hasMatch(token)
      ? token
      : null;
}

bool _isSyncReplayContextMismatch(String? code) =>
    code == 'SYNC.USER_CONTEXT.MISMATCH' ||
    code == 'SYNC.TENANT_CONTEXT.MISMATCH';

String? _errorCode(DioException error) {
  final data = error.response?.data;
  if (data is! Map) return null;
  final nested = data['error'];
  if (nested is Map && nested['code'] is String) {
    return nested['code'] as String;
  }
  return data['code'] is String ? data['code'] as String : null;
}

bool _isPendingIdempotencyReservation(DioException error) {
  if (_errorCode(error) != 'CONFLICT') return false;
  final data = error.response?.data;
  if (data is! Map) return false;
  final nested = data['error'];
  final rawMessage = nested is Map ? nested['message'] : data['message'];
  if (rawMessage is! String) return false;
  final message = rawMessage.toLowerCase();
  return message.contains('idempotency key') &&
      (message.contains('already being processed') ||
          message.contains('already in progress'));
}
