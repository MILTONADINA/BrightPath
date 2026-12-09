// test/features/payments/presentation/providers/payment_provider_coverage2_test.dart
//
// SECOND coverage pass for payment_provider.dart.
//
// The sibling payment_provider_test.dart covers the MpesaFlowState value
// object, and payment_provider_coverage_test.dart drives initiate() (success +
// both error branches), reset(), studentInvoicesProvider and paymentApiProvider.
//
// What NONE of those exercise is the periodic polling loop _poll(): after a
// successful initiate() a Timer.periodic is armed, but every existing test
// either resets/disposes the container immediately or never lets the 5s timer
// fire. This file targets exactly the still-uncovered _poll() branches:
//
//   * status == 'completed'  -> completed + receiptNumber          (poll happy path)
//   * status == 'failed' with failureReason                        (?? left side)
//   * status == 'failed' without failureReason  -> 'Payment failed'(?? right side)
//   * status == 'pending'    -> keep polling, no state change      (fall-through)
//   * checkPaymentStatus throws -> swallowed, flow keeps polling   (catch (_))
//   * _pollCount > _maxPolls -> timeout failure + timer cancelled  (guard branch)
//
// We drive the real Timer.periodic deterministically with the
// TestWidgetsFlutterBinding fake clock: a Timer created during a widget test is
// scheduled on that fake clock, so `tester.pump(Duration(...))` advances it and
// fires _poll() without any wall-clock waiting (and no extra dependency). The
// fake PaymentApi never touches the network and is backed by a fake ApiClient
// (super(storage: FakeSecureStorage())).

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/payments/data/payment_api.dart';
import 'package:brightpath/features/payments/domain/mpesa_payment_confirmation.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';

import '../../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// ApiClient that never hits the network — only used so the real PaymentApi
/// super constructor of [_PollPaymentApi] has something to hold.
class _RecordingApiClient extends ApiClient {
  _RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return Response<T>(
      data: null as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    return Response<T>(
      data: null as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

/// PaymentApi whose checkPaymentStatus return value can change call-by-call,
/// so a single flow can poll "pending" a few times then resolve. Backed by a
/// fake ApiClient so no real network stack is ever constructed.
class _PollPaymentApi extends PaymentApi {
  _PollPaymentApi({
    required this.statusSequence,
    this.throwOnStatus = false,
    this.queryGate,
  }) : super(_RecordingApiClient());

  /// One [PaymentStatus] per poll. The last entry is reused if polling
  /// continues past the end of the list (e.g. a long "pending" run).
  final List<PaymentStatus> statusSequence;
  final bool throwOnStatus;
  final Completer<void>? queryGate;

  int statusCalls = 0;
  final List<String> checkoutIds = [];

  @override
  Future<MpesaInitiateResponse> initiateMpesaPayment({
    required String invoiceId,
    required String phoneNumber,
    required int amount,
  }) async {
    return const MpesaInitiateResponse(
      checkoutRequestId: 'ws_CO_poll',
      paymentId: 'pay-poll',
    );
  }

  @override
  Future<PaymentStatus> checkPaymentStatus(String checkoutRequestId) async {
    checkoutIds.add(checkoutRequestId);
    final index = statusCalls;
    statusCalls++;
    if (throwOnStatus) {
      throw Exception('network down during poll');
    }
    await queryGate?.future;
    return index < statusSequence.length
        ? statusSequence[index]
        : statusSequence.last;
  }

  @override
  Future<MpesaPaymentConfirmation?> getMpesaConfirmation({
    required String paymentId,
    required String invoiceId,
  }) async =>
      MpesaPaymentConfirmation(
        paymentId: paymentId,
        invoiceId: invoiceId,
        invoiceNumber: 'INV-POLL',
        currency: 'KES',
        receivedAmountMinor: 150000,
        balanceMinor: 350000,
        receiptNumber: 'RCP-999',
      );
}

/// Creates the container, pumps a trivial widget so the test binding's fake
/// clock owns any Timer the notifier arms, then kicks off initiate() and lets
/// it reach waitingForCallback (timer armed). Returns the notifier + container.
Future<({MpesaFlowNotifier notifier, ProviderContainer container})> _startFlow(
  WidgetTester tester,
  _PollPaymentApi api,
) async {
  final container = ProviderContainer(
    overrides: [paymentApiProvider.overrideWithValue(api)],
  );

  // A widget is pumped only so we're inside the binding's fake-async zone where
  // Timer.periodic is driven by tester.pump(Duration(...)).
  await tester.pumpWidget(const MaterialApp(home: Scaffold(body: SizedBox())));

  final notifier = container.read(mpesaFlowProvider.notifier);
  unawaited(
    notifier.initiate(
      invoiceId: 'inv-poll',
      phoneNumber: '254700000000',
      amount: 1500,
    ),
  );
  // Let the (already-resolved) initiate future settle so the polling timer is
  // armed and state is waitingForCallback.
  await tester.pump();

  return (notifier: notifier, container: container);
}

void main() {
  group('MpesaFlowNotifier polling — _poll() happy path', () {
    testWidgets('completed status cancels timer and stores receipt number',
        (tester) async {
      final api = _PollPaymentApi(
        statusSequence: const [
          PaymentStatus(
            id: 'pay-poll',
            status: 'completed',
            receiptNumber: 'RCP-999',
          ),
        ],
      );
      final flow = await _startFlow(tester, api);
      addTearDown(flow.container.dispose);

      // Armed but not yet fired.
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );
      expect(api.statusCalls, 0);

      // First 5s tick -> _poll() sees 'completed'.
      await tester.pump(const Duration(seconds: 5));

      final state = flow.container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.completed);
      expect(state.receiptNumber, 'RCP-999');
      expect(api.statusCalls, 1);
      // Checkout id from initiate() was forwarded to the status check.
      expect(api.checkoutIds.single, 'ws_CO_poll');

      // Timer was cancelled — elapsing further triggers no more polls.
      await tester.pump(const Duration(seconds: 30));
      expect(api.statusCalls, 1);
    });

    testWidgets('pending polls do not change state, then completion resolves',
        (tester) async {
      final api = _PollPaymentApi(
        statusSequence: const [
          PaymentStatus(id: 'pay-poll', status: 'pending'),
          PaymentStatus(id: 'pay-poll', status: 'pending'),
          PaymentStatus(
            id: 'pay-poll',
            status: 'completed',
            receiptNumber: 'RCP-1',
          ),
        ],
      );
      final flow = await _startFlow(tester, api);
      addTearDown(flow.container.dispose);

      // First pending tick — still waiting.
      await tester.pump(const Duration(seconds: 5));
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );

      // Second pending tick — still waiting.
      await tester.pump(const Duration(seconds: 5));
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );
      expect(api.statusCalls, 2);

      // Third tick — completed.
      await tester.pump(const Duration(seconds: 5));
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.completed,
      );
      expect(api.statusCalls, 3);
    });
  });

  group('MpesaFlowNotifier polling — _poll() failure branches', () {
    testWidgets('failed status with a failureReason surfaces that reason',
        (tester) async {
      final api = _PollPaymentApi(
        statusSequence: const [
          PaymentStatus(
            id: 'pay-poll',
            status: 'failed',
            failureReason: 'Insufficient funds',
          ),
        ],
      );
      final flow = await _startFlow(tester, api);
      addTearDown(flow.container.dispose);

      await tester.pump(const Duration(seconds: 5));

      final state = flow.container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.failed);
      expect(state.error, 'Insufficient funds');

      // Timer cancelled — no further polls.
      await tester.pump(const Duration(seconds: 20));
      expect(api.statusCalls, 1);
    });

    testWidgets(
        'failed status without a failureReason falls back to "Payment failed"',
        (tester) async {
      final api = _PollPaymentApi(
        statusSequence: const [
          PaymentStatus(id: 'pay-poll', status: 'failed'),
        ],
      );
      final flow = await _startFlow(tester, api);
      addTearDown(flow.container.dispose);

      await tester.pump(const Duration(seconds: 5));

      final state = flow.container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.failed);
      expect(state.error, 'Payment failed');
    });
  });

  group('MpesaFlowNotifier polling — _poll() swallows network errors', () {
    testWidgets(
        'a throwing checkPaymentStatus does not fail the flow; polling continues',
        (tester) async {
      // throwOnStatus makes every poll throw; the catch (_) branch swallows it
      // and the flow stays in waitingForCallback (until the eventual timeout).
      final api = _PollPaymentApi(
        statusSequence: const [
          PaymentStatus(id: 'pay-poll', status: 'pending'),
        ],
        throwOnStatus: true,
      );
      final flow = await _startFlow(tester, api);
      addTearDown(flow.container.dispose);

      // Two failing polls — error is swallowed, flow is unchanged.
      await tester.pump(const Duration(seconds: 5));
      await tester.pump(const Duration(seconds: 5));

      expect(api.statusCalls, 2);
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );
      expect(flow.container.read(mpesaFlowProvider).error, isNull);

      // Cancel the live timer before the test ends.
      flow.notifier.reset();
    });

    testWidgets('a slow 3G query is serialized and cannot exhaust poll budget',
        (tester) async {
      final gate = Completer<void>();
      final api = _PollPaymentApi(
        statusSequence: const [
          PaymentStatus(id: 'pay-poll', status: 'pending'),
        ],
        queryGate: gate,
      );
      final flow = await _startFlow(tester, api);
      addTearDown(flow.container.dispose);

      await tester.pump(const Duration(seconds: 5));
      expect(api.statusCalls, 1);
      await tester.pump(const Duration(seconds: 5 * 30));

      expect(api.statusCalls, 1);
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );

      gate.complete();
      await tester.pump();
      flow.notifier.reset();
    });
  });

  group('MpesaFlowNotifier polling — timeout guard (_pollCount > _maxPolls)',
      () {
    testWidgets('after 18 pending polls the outcome remains reconcilable',
        (tester) async {
      // Always pending so the loop runs to the _maxPolls guard.
      final api = _PollPaymentApi(
        statusSequence: const [
          PaymentStatus(id: 'pay-poll', status: 'pending'),
        ],
      );
      final flow = await _startFlow(tester, api);
      addTearDown(flow.container.dispose);

      // 18 polls keep waiting (counts 1..18 <= _maxPolls=18 -> no timeout yet).
      await tester.pump(const Duration(seconds: 5 * 18));
      expect(api.statusCalls, 18);
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );

      // The automatic budget stops, but an unknown outcome is not a failure.
      await tester.pump(const Duration(seconds: 5));

      final state = flow.container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.reconciliationPending);
      expect(state.status, isNot(MpesaFlowStatus.failed));
      expect(state.error, isNull);
      // The guard returns BEFORE calling checkPaymentStatus on the 19th tick.
      expect(api.statusCalls, 18);

      // Timer cancelled inside the guard — no further polls fire.
      await tester.pump(const Duration(seconds: 30));
      expect(api.statusCalls, 18);

      // A manual reconciliation check remains available after auto-polling.
      await flow.notifier.forceCheck();
      expect(api.statusCalls, 19);
      expect(
        flow.container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.reconciliationPending,
      );
    });
  });
}
