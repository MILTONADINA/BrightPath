import 'package:dio/dio.dart';

import '../core/api/api_client.dart';
import '../core/offline/typed_operation_codec.dart';
import '../core/offline/typed_operation_record.dart';
import 'revoked_entitlement_replay.dart'
    show ReplayDecision, ReplayFacts, decideReplay;

/// Feature 39 FR-003 / FR-009: sends ONE typed outbox record to
/// `POST /sync/operations` (built by group B) and returns its next state.
/// Clients discriminate by the error envelope `code`, not the HTTP status
/// (cross-spec API convention); the status is only a fallback class.

const String kTypedOperationsPath = '/sync/operations';

/// Outcome of one HTTP attempt. [status] null = no response arrived.
class TypedPostResult {
  const TypedPostResult({this.status, this.code, this.mayHaveBeenSent = true});
  final int? status;
  final String? code;

  /// False only when the transport proves the request never left the device
  /// (connection refused before send); then the effect cannot exist.
  final bool mayHaveBeenSent;
}

typedef TypedPost = Future<TypedPostResult> Function(
  String idempotencyKey,
  Map<String, Object?> body,
);

/// Codes that mean "not admitted / revoked": the record is locked for a
/// person, never retried automatically.
const Set<String> kLockingCodes = {
  'RELEASE.OPERATION.DISABLED',
  'RELEASE_OPERATION_DISABLED',
  'SYNC.OPERATION.NOT_ALLOWLISTED',
  'AUTH.FORBIDDEN',
  'FORBIDDEN',
  'VALIDATION_ERROR',
  // Registered backend codes returned by POST /sync/operations.
  'VALIDATION.FIELD_INVALID',
  'OPERATION.NOT_PERMITTED',
  'RESOURCE.NOT_FOUND',
  'AUTH.ROLE.INSUFFICIENT',
};

/// Codes that mean the server refused before any effect, retry later.
const Set<String> kRetryLaterCodes = {
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RATE_LIMITED',
  'AUTH.RATE_LIMITED',
};

const Set<String> kConflictCodes = {
  'SYNC_CONFLICT',
  'SYNC.CONFLICT',
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};

/// Next state for a sending record given the attempt outcome.
OutboxState classifyTypedResult(TypedPostResult r) {
  final status = r.status;
  if (status != null && status >= 200 && status < 300) return OutboxState.done;
  final code = r.code;
  if (code != null) {
    if (kConflictCodes.contains(code)) return OutboxState.conflict;
    if (kRetryLaterCodes.contains(code)) return OutboxState.pending;
    if (kLockingCodes.contains(code)) return OutboxState.locked;
  }
  if (status == null) {
    return r.mayHaveBeenSent ? OutboxState.indeterminate : OutboxState.pending;
  }
  if (status == 409) return OutboxState.conflict;
  if (status == 401 || status == 429) return OutboxState.pending;
  if (status >= 500) return OutboxState.indeterminate;
  return OutboxState.locked; // any other 4xx needs a person, never a loop
}

/// Production transport through the authenticated [ApiClient] Dio.
TypedPost apiClientTypedPost(ApiClient api) {
  return (String key, Map<String, Object?> body) async {
    try {
      final res = await api.dio.post<Object?>(
        kTypedOperationsPath,
        data: body,
        options: Options(headers: {'Idempotency-Key': key}),
      );
      return TypedPostResult(status: res.statusCode);
    } on DioException catch (e) {
      final data = e.response?.data;
      final code = data is Map ? data['code'] as String? : null;
      return TypedPostResult(
        status: e.response?.statusCode,
        code: code,
        mayHaveBeenSent: e.type != DioExceptionType.connectionError,
      );
    }
  };
}

/// Decides, sends and returns the record in its new state. Never throws for
/// a transport failure; an illegal record is locked, never dropped.
Future<OutboxOperationRecord> sendTypedRecord(
  OutboxOperationRecord queued,
  ReplayFacts facts,
  TypedPost post, {
  Future<void> Function(OutboxOperationRecord sending)? persistSending,
}) async {
  var record = queued;
  // A conflict waits for a person to review it; it is never auto-resent.
  if (record.state == OutboxState.conflict) return record;
  // A record found mid-send (crash, kill) may have reached the server.
  if (record.state == OutboxState.sending) {
    record = record.transition(OutboxState.indeterminate, effectInitiated: true);
  }
  final decision = decideReplay(record.replayView, facts);
  switch (decision) {
    case ReplayDecision.skip:
      return record;
    case ReplayDecision.lock:
      return record.transition(
        OutboxState.locked,
        error:
            'Locked: entitlement, profile or key is no longer valid, so it '
            'was not sent again. Kept on this device for export.',
      );
    case ReplayDecision.send:
    // Reconciliation resends the SAME bound key; the server resolves the
    // already-initiated effect and never applies it twice.
    case ReplayDecision.reconcileOnly:
      break;
  }
  final sending = record.transition(OutboxState.sending, countAttempt: true);
  // Persist `sending` BEFORE the request so a crash mid-send is recovered
  // as indeterminate (same key), never as a fresh pending duplicate.
  if (persistSending != null) await persistSending(sending);
  final result = await post(record.idempotencyKey, encodeWireBody(record));
  final next = classifyTypedResult(result);
  return sending.transition(
    next,
    error: next == OutboxState.done
        ? null
        : (result.code ?? 'HTTP ${result.status ?? 'none'}'),
    effectInitiated: next == OutboxState.indeterminate ? true : null,
  );
}
