import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

Map<String, Object?> _envelope(
  String code,
  String transition, {
  Object? version = 1,
  Map<String, Object?> details = const {},
}) => {
  'success': false,
  'data': null,
  'error': {
    'code': code,
    'message': 'safe',
    'message_key': 'error.x',
    'correlation_id': 'corr-12345678',
    'envelope_version': version,
    'retryable': false,
    'client_transition': transition,
    'details': details,
  },
};

ErrorOutcome _decode(int status, Object? body, {String type = 'application/json'}) =>
    decodeErrorResponse(status: status, contentType: type, body: body);

void main() {
  group('FR-001 FR-003 FR-004 FR-005 US-25.1 error envelope contract', () {
    test(
      'journey: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered',
      () {
        const registered = {
          'VALIDATION.FAILED': [400, 'show_field_errors'],
          'AUTH.SESSION.EXPIRED': [401, 'sign_in_again'],
          'AUTH.ACCESS.REVOKED': [403, 'access_removed'],
          'RESOURCE.NOT_FOUND': [404, 'unavailable'],
          'SYNC.CONFLICT': [409, 'review_conflict'],
          'SYNC.QUEUE_FULL': [429, 'retry_later'],
          'APP.VERSION.UNSUPPORTED': [426, 'update_app'],
          'RELEASE.OPERATION.DISABLED': [404, 'not_available_for_school'],
          'PROVIDER.SERVICE.DEGRADED': [503, 'provider_wait_and_check_status'],
          'IDEMPOTENCY.OUTCOME.INDETERMINATE': [409, 'check_result'],
          'INTERNAL.ERROR': [500, 'retry_later'],
        };
        registered.forEach((code, pair) {
          final outcome = _decode(
            pair[0] as int,
            _envelope(code, pair[1] as String, details: {'retry_after': 3}),
          );
          expect(outcome.kind, ErrorOutcomeKind.registered, reason: code);
          expect(outcome.code, code);
          expect(outcome.correlationId, 'corr-12345678');
          expect(outcome.details['retry_after'], 3);
          expect(outcome.authorizesIntentDeletion, isFalse);
        });

        expect(
          _decode(418, _envelope('BRAND.NEW', 'brand_new')).kind,
          ErrorOutcomeKind.unknownCode,
        );
        expect(
          _decode(409, _envelope('SYNC.CONFLICT', 'review_conflict', version: 9))
              .kind,
          ErrorOutcomeKind.unsupportedEnvelopeVersion,
        );
        expect(
          _decode(200, '<html>Sign in to Wi-Fi</html>', type: 'text/html').kind,
          ErrorOutcomeKind.nonJson,
        );
        expect(_decode(502, '{"err').kind, ErrorOutcomeKind.malformed);
        expect(_decode(502, {'unexpected': true}).kind, ErrorOutcomeKind.malformed);
        expect(
          _decode(500, 'x' * (maxErrorBodyBytes + 1), type: 'text/plain').kind,
          ErrorOutcomeKind.oversized,
        );
        final options = RequestOptions(path: '/sync/attendance_records');
        expect(
          decodeDioFailure(
            DioException(requestOptions: options, type: DioExceptionType.connectionTimeout),
          ).kind,
          ErrorOutcomeKind.timeout,
        );
        final lost = decodeDioFailure(
          DioException(requestOptions: options, type: DioExceptionType.receiveTimeout),
        );
        expect(lost.kind, ErrorOutcomeKind.lostResponse);
        expect(lost.transition, ClientTransition.checkResult);
        // The unknown code keeps its typed details for recovery.
        expect(
          _decode(418, _envelope('BRAND.NEW', 'brand_new', details: {'a': 1}))
              .details,
          {'a': 1},
        );
      },
    );

    test('safeSummary never carries the body, URL or token', () {
      final outcome = _decode(
        500,
        _envelope('INTERNAL.ERROR', 'retry_later'),
      );
      expect(outcome.safeSummary, 'error:registered:INTERNAL.ERROR ref:corr-12345678');
    });
  });
}
