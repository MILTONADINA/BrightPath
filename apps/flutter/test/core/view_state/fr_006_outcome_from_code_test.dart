// FR-006 (BP-UX-STATE-MODEL-001, AC BP-UX-STATE-MODEL-AC-002): outcomes map
// by registered code, never HTTP status alone, to distinct safe actions.
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/view_state/delivery_signal.dart';
import 'package:brightpath/core/view_state/outcome_from_code.dart';
import 'package:brightpath/core/view_state/view_state.dart';
import 'package:brightpath/core/view_state/view_state_from_failure.dart';

DioException _answer(int status, Object? body) {
  final req = RequestOptions(path: '/api/v1/x');
  return DioException(
    requestOptions: req,
    type: DioExceptionType.badResponse,
    response: Response<Object?>(
      requestOptions: req,
      statusCode: status,
      data: body,
    ),
  );
}

void main() {
  group('FR-006 outcome from code', () {
    test('every table row maps each of its codes to its own outcome', () {
      for (final row in outcomeTableRows) {
        for (final code in row.codes) {
          expect(outcomeFromCode(code), row.outcome, reason: code);
        }
      }
    });

    test('fails when two outcome rows share a UI action', () {
      expect(ambiguousOutcomeRows(), isEmpty);
      final collapsed = Map<UiOutcome, SafeAction>.of(outcomeSafeAction)
        ..[UiOutcome.disabled] = SafeAction.waitAndReconcile;
      expect(
        ambiguousOutcomeRows(collapsed),
        contains(('Operation disabled', 'Provider degraded')),
      );
    });

    test('the five side states have the five named safe actions', () {
      expect(safeActionFor(UiOutcome.unauthorized), SafeAction.signInKeepDraft);
      expect(
        safeActionFor(UiOutcome.revoked),
        SafeAction.lockQuarantinePurgeThenRedirect,
      );
      expect(
        safeActionFor(UiOutcome.disabled),
        SafeAction.explainUnavailableNoRetry,
      );
      expect(
        safeActionFor(UiOutcome.unsupportedVersion),
        SafeAction.updateRequiredPreserveIntent,
      );
      expect(
        safeActionFor(UiOutcome.providerDegraded),
        SafeAction.waitAndReconcile,
      );
    });

    test('a 503 is discriminated by code, never by status', () {
      final degraded = viewStateFromFailure<int>(
        _answer(503, {'statusCode': 503, 'code': 'PROVIDER.SERVICE.DEGRADED'}),
        kind: RequestKind.read,
      );
      final disabled = viewStateFromFailure<int>(
        _answer(503, {
          'success': false,
          'error': {'code': 'RELEASE_AUTHORITY_UNAVAILABLE'},
        }),
        kind: RequestKind.read,
      );
      expect((degraded as SideState<int>).outcome, UiOutcome.providerDegraded);
      expect((disabled as SideState<int>).outcome, UiOutcome.disabled);
    });

    test('a 503 with no recognised code collapses into no side state', () {
      final read = viewStateFromFailure<int>(
        _answer(503, {'message': 'x'}),
        kind: RequestKind.read,
      );
      final unknown = viewStateFromFailure<int>(
        _answer(503, {'code': 'SERVICE_UNAVAILABLE'}),
        kind: RequestKind.read,
      );
      final mutation = viewStateFromFailure<int>(
        _answer(503, null),
        kind: RequestKind.mutation,
      );
      expect(read, isA<LoadFailed<int>>());
      expect(unknown, isA<LoadFailed<int>>());
      expect(mutation, isA<Indeterminate<int>>());
    });

    test('conflict and indeterminate codes keep their recovery states', () {
      expect(
        viewStateFromFailure<int>(
          _answer(409, {'code': 'RECORD.VERSION.CONFLICT'}),
          kind: RequestKind.mutation,
        ),
        isA<Conflicted<int>>(),
      );
      expect(
        viewStateFromFailure<int>(
          _answer(200, {'code': 'OUTCOME_INDETERMINATE'}),
          kind: RequestKind.mutation,
        ),
        isA<Indeterminate<int>>(),
      );
    });

    test('only a fresh sign-in may lead to a repeated mutation', () {
      for (final o in UiOutcome.values) {
        expect(
          allowsRepeatMutation(o),
          o == UiOutcome.unauthorized,
          reason: '$o',
        );
      }
    });

    test('weaker signals never prove stronger claims', () {
      expect(
        signalProves(
          DeliverySignal.interfaceOnline,
          DeliverySignal.backendReachable,
        ),
        isFalse,
      );
      expect(
        signalProves(DeliverySignal.queued, DeliverySignal.serverCommitted),
        isFalse,
      );
      expect(
        signalProves(
          DeliverySignal.providerAccepted,
          DeliverySignal.providerSettled,
        ),
        isFalse,
      );
      expect(
        signalProves(
          DeliverySignal.providerAccepted,
          DeliverySignal.delivered,
        ),
        isFalse,
      );
      expect(
        signalProves(DeliverySignal.pushReceived, DeliverySignal.read),
        isFalse,
      );
      expect(
        signalProves(
          DeliverySignal.backendReachable,
          DeliverySignal.interfaceOnline,
        ),
        isTrue,
      );
    });
  });
}
