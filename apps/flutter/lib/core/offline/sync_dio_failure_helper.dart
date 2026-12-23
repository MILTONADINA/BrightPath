import 'package:dio/dio.dart';

import '../api/error_envelope_contract.dart';
import 'conflict_resolution_keep_mine.dart';
import 'lost_response_identity.dart';
import 'sync_attention_state.dart';
import 'profile_unavailable_outcome.dart';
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
  if (isProfileUnavailableError(error)) {
    // FR-003 typed unavailable outcome, decided by body code before any status
    // branch: never retried, never dropped; the intent stays visible.
    await moveProfileUnavailableToAttention(queue, op);
    return false;
  }
  final status = error.response?.statusCode;
  if (status == 401) {
    // Refresh may be unavailable or credentials may require sign-in. Neither
    // outcome establishes that this queued business intent itself is invalid.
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
  if (status == 400 && _errorCode(error) == 'SYNC.ROUND_TIME_AHEAD') {
    final corrected = _correctedRoundTime(error);
    if (corrected != null) {
      await queue.patchData(op.id, {'round_time': corrected});
      await queue.touchAttempt(op.id, 'device clock corrected by server');
      return false;
    }
  }
  if (status == 409 && _isPendingIdempotencyReservation(error)) {
    await queue.touchAttempt(op.id, 'idempotency reservation still pending');
    return false;
  }
  if (status == 409 && _isIndeterminateIdempotencyOutcome(error)) {
    // Feature 25 FR-009: the effect may already exist. Keep the same intent
    // and request key (a new key is prohibited), persist the identity beside
    // the op and hold it as attention until the authenticated status read by
    // intent (GET /sync/native-offline/intents/:intentId) resolves it.
    await holdIndeterminateForReconciliation(
      queue,
      op,
      decodeDioFailure(error),
    );
    return false;
  }
  if (status == 409) {
    final tombstoneToken = _tombstoneToken(error);
    final conflictId = _detail(error, 'conflict_id');
    await queue.markConflicted(
      op.id,
      'Server value newer — review the conflict',
      dataPatch: {
        if (tombstoneToken != null) '_tombstone_token': tombstoneToken,
        if (conflictId is String && conflictId.isNotEmpty)
          serverConflictIdField: conflictId,
      },
      server: serverVersionOfRefusal(error.response?.data, op),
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
  return handleTypedSyncOutcome(queue, op, decodeDioFailure(error));
}

/// One field of a refusal's `error.details` (or `details`).
Object? _detail(DioException error, String field) {
  final data = error.response?.data;
  if (data is! Map) return null;
  final nested = data['error'];
  final details = nested is Map ? nested['details'] : data['details'];
  return details is Map ? details[field] : null;
}

String? _tombstoneToken(DioException error) {
  final token = _detail(error, 'tombstone_token');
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

String? _correctedRoundTime(DioException error) {
  final data = error.response?.data;
  if (data is! Map) return null;
  final nested = data['error'];
  final value = nested is Map
      ? (nested['corrected_round_time'] ??
          (nested['details'] is Map
              ? nested['details']['corrected_round_time']
              : null))
      : data['corrected_round_time'];
  if (value is! String || DateTime.tryParse(value) == null) return null;
  return DateTime.parse(value).toUtc().toIso8601String();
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

bool _isIndeterminateIdempotencyOutcome(DioException error) {
  final code = _errorCode(error);
  if (code == 'IDEMPOTENCY_OUTCOME_INDETERMINATE' ||
      code == 'IDEMPOTENCY.OUTCOME.INDETERMINATE') {
    return true;
  }
  if (code != 'CONFLICT') return false;
  final data = error.response?.data;
  if (data is! Map) return false;
  final nested = data['error'];
  final rawMessage = nested is Map ? nested['message'] : data['message'];
  final message = rawMessage?.toString().toLowerCase() ?? '';
  return message.contains('idempotency') &&
      message.contains('did not record an outcome');
}
