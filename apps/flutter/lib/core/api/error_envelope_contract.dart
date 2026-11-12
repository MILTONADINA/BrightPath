import 'package:dio/dio.dart';

import '../offline/offline_error.dart';

/// Feature 25 (BP-ERROR-CONTRACT-001, FR-005): every HTTP answer decodes to a
/// typed outcome. The registry binding (`client_transition`, `retryable`,
/// `reconciliation`) is read from the server envelope, so this client keeps
/// no hand-written second registry; only the closed transition vocabulary is
/// mapped. Unknown codes, unknown envelope versions, proxy HTML, captive
/// portals, malformed or oversized bodies, timeouts and lost responses become
/// typed unavailable/indeterminate outcomes that keep their safe details.
const int supportedErrorEnvelopeVersion = 1;
const int maxErrorBodyBytes = 64 * 1024;

enum ErrorOutcomeKind {
  registered,
  unknownCode,
  unsupportedEnvelopeVersion,
  nonJson,
  malformed,
  oversized,
  timeout,
  lostResponse,
}

enum ClientTransition {
  showFieldErrors,
  signInAgain,
  accessRemoved,
  notAvailableForSchool,
  updateApp,
  providerWaitAndCheckStatus,
  reviewConflict,
  retryLater,
  checkResult,
  unavailable,
}

const Map<String, ClientTransition> _transitionWire = {
  'show_field_errors': ClientTransition.showFieldErrors,
  'sign_in_again': ClientTransition.signInAgain,
  'access_removed': ClientTransition.accessRemoved,
  'not_available_for_school': ClientTransition.notAvailableForSchool,
  'update_app': ClientTransition.updateApp,
  'provider_wait_and_check_status': ClientTransition.providerWaitAndCheckStatus,
  'review_conflict': ClientTransition.reviewConflict,
  'retry_later': ClientTransition.retryLater,
  'check_result': ClientTransition.checkResult,
  'unavailable': ClientTransition.unavailable,
};

class ErrorOutcome {
  const ErrorOutcome({
    required this.kind,
    required this.transition,
    this.status,
    this.code,
    this.correlationId,
    this.messageKey,
    this.retryable = false,
    this.details = const {},
  });

  final ErrorOutcomeKind kind;
  final ClientTransition transition;
  final int? status;
  final String? code;
  final String? correlationId;
  final String? messageKey;
  final bool retryable;

  /// Safe typed details retained for recovery (never reduced to a message).
  final Map<String, Object?> details;

  /// No decoded failure ever authorizes deleting a queued intent.
  bool get authorizesIntentDeletion => false;

  /// A summary safe to persist in the queue (no URL, no body, no token).
  String get safeSummary =>
      'error:${kind.name}${code == null ? '' : ':$code'}'
      '${correlationId == null ? '' : ' ref:$correlationId'}';
}

/// Decode a Dio failure. A receive timeout means the request left the device
/// and the server may have applied the effect: a lost response.
ErrorOutcome decodeDioFailure(DioException error) {
  final response = error.response;
  if (response == null) {
    final mayHaveArrived = error.type == DioExceptionType.receiveTimeout;
    if (mayHaveArrived) {
      return const ErrorOutcome(
        kind: ErrorOutcomeKind.lostResponse,
        transition: ClientTransition.checkResult,
      );
    }
    return ErrorOutcome(
      kind: isOfflineDioException(error)
          ? ErrorOutcomeKind.timeout
          : ErrorOutcomeKind.malformed,
      transition: ClientTransition.retryLater,
    );
  }
  return decodeErrorResponse(
    status: response.statusCode,
    contentType: response.headers.value(Headers.contentTypeHeader),
    body: response.data,
  );
}

ErrorOutcome decodeErrorResponse({
  required int? status,
  required String? contentType,
  required Object? body,
}) {
  ErrorOutcome typed(ErrorOutcomeKind kind) => ErrorOutcome(
    kind: kind,
    transition: ClientTransition.unavailable,
    status: status,
  );
  if (body is String && body.length > maxErrorBodyBytes) {
    return typed(ErrorOutcomeKind.oversized);
  }
  final isJson = RegExp(
    r'application/([\w.+-]+\+)?json',
    caseSensitive: false,
  ).hasMatch(contentType ?? '');
  if (!isJson || body is String) {
    // Proxy HTML, captive portal, plain text or a body Dio could not parse.
    return typed(
      isJson ? ErrorOutcomeKind.malformed : ErrorOutcomeKind.nonJson,
    );
  }
  if (body is! Map || body['error'] is! Map) {
    return typed(ErrorOutcomeKind.malformed);
  }
  final error = Map<String, Object?>.from(body['error'] as Map);
  final code = error['code'] is String ? error['code'] as String : null;
  final correlationId = error['correlation_id'] is String
      ? error['correlation_id'] as String
      : null;
  final rawDetails = error['details'];
  final details = rawDetails is Map
      ? Map<String, Object?>.from(rawDetails)
      : const <String, Object?>{};
  final version = error['envelope_version'];
  final transition = _transitionWire[error['client_transition']];
  ErrorOutcome withKind(ErrorOutcomeKind kind, ClientTransition t) =>
      ErrorOutcome(
        kind: kind,
        transition: t,
        status: status,
        code: code,
        correlationId: correlationId,
        messageKey: error['message_key'] is String
            ? error['message_key'] as String
            : null,
        retryable: error['retryable'] == true,
        details: details,
      );
  if (version != null && version != supportedErrorEnvelopeVersion) {
    return withKind(
      ErrorOutcomeKind.unsupportedEnvelopeVersion,
      ClientTransition.unavailable,
    );
  }
  if (code == null || transition == null) {
    return withKind(ErrorOutcomeKind.unknownCode, ClientTransition.unavailable);
  }
  return withKind(ErrorOutcomeKind.registered, transition);
}
