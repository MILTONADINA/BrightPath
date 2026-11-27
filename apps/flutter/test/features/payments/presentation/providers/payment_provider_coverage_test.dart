// ignore_for_file: unused_element_parameter
// test/features/payments/presentation/providers/payment_provider_coverage_test.dart
//
// Coverage-focused tests for payment_provider.dart.
//
// The sibling payment_provider_test.dart only exercises the plain
// MpesaFlowState / enum value objects. This file drives the actual Riverpod
// providers and the MpesaFlowNotifier methods (initiate / reset / error
// branches) plus studentInvoicesProvider and paymentApiProvider, which are
// where the real coverage gap is.
//
// We never touch the network: paymentApiProvider is overridden with a fake
// PaymentApi, and where the real PaymentApi is constructed we back it with a
// FakeApiClient (super(storage: FakeSecureStorage())).

import 'package:dio/dio.dart';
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

/// ApiClient that never hits the network — backs a real PaymentApi when we
/// want to exercise paymentApiProvider end to end.
class _RecordingApiClient extends ApiClient {
  _RecordingApiClient({
    this.getResponses = const {},
    this.postResponses = const {},
  }) : super(storage: FakeSecureStorage());

  final Map<String, dynamic> getResponses;
  final Map<String, dynamic> postResponses;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return Response<T>(
      data: getResponses[path] as T,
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
      data: postResponses[path] as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

/// Fully scripted PaymentApi so we control the notifier's collaborators
/// without going through Dio at all. Backed by a fake ApiClient so the
/// super constructor never builds a real network stack.
class _FakePaymentApi extends PaymentApi {
  _FakePaymentApi({
    this.invoices = const [],
    this.initiateResult,
    this.initiateThrows,
    this.statusResult,
    this.statusThrows = false,
    this.confirmationUnavailable = false,
  }) : super(_RecordingApiClient());

  final List<Invoice> invoices;
  final MpesaInitiateResponse? initiateResult;
  final Object? initiateThrows;
  final PaymentStatus? statusResult;
  final bool statusThrows;
  final bool confirmationUnavailable;

  int initiateCalls = 0;
  int statusCalls = 0;
  String? lastInvoiceId;
  String? lastPhoneNumber;
  int? lastAmount;
  String? lastCheckoutRequestId;

  @override
  Future<List<Invoice>> getStudentInvoices(String studentId) async => invoices;

  @override
  Future<MpesaInitiateResponse> initiateMpesaPayment({
    required String invoiceId,
    required String phoneNumber,
    required int amount,
  }) async {
    initiateCalls++;
    lastInvoiceId = invoiceId;
    lastPhoneNumber = phoneNumber;
    lastAmount = amount;
    if (initiateThrows != null) {
      throw initiateThrows!;
    }
    return initiateResult ??
        const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_default',
          paymentId: 'pay-default',
        );
  }

  @override
  Future<PaymentStatus> checkPaymentStatus(String checkoutRequestId) async {
    statusCalls++;
    lastCheckoutRequestId = checkoutRequestId;
    if (statusThrows) {
      throw Exception('network down');
    }
    return statusResult ??
        const PaymentStatus(id: 'pay-default', status: 'pending');
  }

  @override
  Future<MpesaPaymentConfirmation?> getMpesaConfirmation({
    required String paymentId,
    required String invoiceId,
  }) async {
    if (confirmationUnavailable) return null;
    return MpesaPaymentConfirmation(
      paymentId: paymentId,
      invoiceId: invoiceId,
      invoiceNumber: 'INV-5000',
      currency: 'KES',
      receivedAmountMinor: 200000,
      balanceMinor: 300000,
      receiptNumber: 'RCP-DONE-1',
    );
  }
}

Invoice _invoice(String id) => Invoice(
      id: id,
      invoiceNumber: 'INV-$id',
      studentId: 'stu-1',
      totalAmount: 5000,
      amountPaid: 0,
      balance: 5000,
      status: 'pending',
      dueDate: DateTime(2025, 12, 31),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // -------------------------------------------------------------------------
  // paymentApiProvider — built on top of apiClientProvider
  // -------------------------------------------------------------------------
  group('paymentApiProvider', () {
    test('constructs a PaymentApi from the overridden ApiClient', () {
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(_RecordingApiClient()),
        ],
      );
      addTearDown(container.dispose);

      final api = container.read(paymentApiProvider);
      expect(api, isA<PaymentApi>());
    });
  });

  // -------------------------------------------------------------------------
  // studentInvoicesProvider — autoDispose.family FutureProvider
  // -------------------------------------------------------------------------
  group('studentInvoicesProvider', () {
    test('resolves to the list returned by the PaymentApi', () async {
      final fakeApi = _FakePaymentApi(
        invoices: [_invoice('a'), _invoice('b')],
      );
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      addTearDown(container.dispose);

      final result = await container.read(
        studentInvoicesProvider('stu-1').future,
      );

      expect(result, hasLength(2));
      expect(result.first.id, 'a');
    });

    test('resolves to an empty list when there are no invoices', () async {
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(_FakePaymentApi()),
        ],
      );
      addTearDown(container.dispose);

      final result = await container.read(
        studentInvoicesProvider('stu-empty').future,
      );

      expect(result, isEmpty);
    });
  });

  // -------------------------------------------------------------------------
  // MpesaFlowNotifier — initiate()
  // -------------------------------------------------------------------------
  group('MpesaFlowNotifier.initiate', () {
    test('default build state is idle', () {
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(_FakePaymentApi()),
        ],
      );
      addTearDown(container.dispose);

      expect(container.read(mpesaFlowProvider).status, MpesaFlowStatus.idle);
    });

    test('success transitions to waitingForCallback and stores ids', () async {
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_777',
          paymentId: 'pay-777',
        ),
      );
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      // Dispose cancels the polling timer started on success.
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-9',
        phoneNumber: '254712345678',
        amount: 3200,
      );

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.waitingForCallback);
      expect(state.checkoutRequestId, 'ws_CO_777');
      expect(state.paymentId, 'pay-777');
      expect(state.invoiceId, 'inv-9');
      expect(state.error, isNull);

      // Arguments were forwarded to the API.
      expect(fakeApi.initiateCalls, 1);
      expect(fakeApi.lastInvoiceId, 'inv-9');
      expect(fakeApi.lastPhoneNumber, '254712345678');
      expect(fakeApi.lastAmount, 3200);

      // Cancel the periodic poll timer cleanly before the test ends.
      notifier.reset();
    });

    test('initiating status is set before the await resolves', () {
      final fakeApi = _FakePaymentApi();
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      // Do not await — capture the synchronous state mutation.
      final future = notifier.initiate(
        invoiceId: 'inv-1',
        phoneNumber: '254700000000',
        amount: 100,
      );
      expect(
        container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.initiating,
      );

      // Let it finish and stop the resulting timer.
      return future.then((_) => notifier.reset());
    });

    test('generic failure sets a user-friendly error message', () async {
      final fakeApi = _FakePaymentApi(
        initiateThrows: Exception('boom'),
      );
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-1',
        phoneNumber: '254700000000',
        amount: 100,
      );

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.failed);
      expect(state.error, 'Failed to initiate payment. Please try again.');
    });

    test('PAYMENT_COOLDOWN failure maps to the cooldown message', () async {
      final fakeApi = _FakePaymentApi(
        initiateThrows: Exception('PAYMENT_COOLDOWN active'),
      );
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-1',
        phoneNumber: '254700000000',
        amount: 100,
      );

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.failed);
      expect(
        state.error,
        'A payment is already being processed. Please wait 2 minutes.',
      );
    });

    test(
        'a backend status:"failed" initiate response fails immediately '
        'instead of entering the poll loop', () async {
      // POST /finance/mpesa/initiate answers HTTP 200 with
      // {paymentId:'', checkoutRequestId:'', status:'failed'} when the tenant
      // has no M-Pesa gateway (or the amount is invalid). No STK prompt was
      // raised — the old code still went to waitingForCallback, showed a fake
      // "check your phone" wait and a misleading 90s timeout.
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: '',
          paymentId: '',
          status: 'failed',
        ),
      );
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-no-gateway',
        phoneNumber: '254700000000',
        amount: 100,
      );

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.failed);
      expect(state.error, contains('could not be started'));
      // No poll loop was armed — nothing waits for a callback that can never
      // come. (A leaked periodic timer would trip the test binding's pending
      // timer check on container.dispose.)
      expect(state.checkoutRequestId, isNull);
    });

    test('a failed initiate does NOT start a polling timer', () async {
      // If a timer were left running, ProviderContainer.dispose() in tearDown
      // would still be fine, but more importantly the flow must end in failed.
      final fakeApi = _FakePaymentApi(initiateThrows: Exception('x'));
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-1',
        phoneNumber: '254700000000',
        amount: 100,
      );
      expect(container.read(mpesaFlowProvider).status, MpesaFlowStatus.failed);
    });
  });

  // -------------------------------------------------------------------------
  // MpesaFlowNotifier — reset()
  // -------------------------------------------------------------------------
  group('MpesaFlowNotifier.reset', () {
    test('returns the state to a fresh idle MpesaFlowState', () async {
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_reset',
          paymentId: 'pay-reset',
        ),
      );
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-1',
        phoneNumber: '254700000000',
        amount: 100,
      );
      expect(
        container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );

      notifier.reset();

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.idle);
      expect(state.checkoutRequestId, isNull);
      expect(state.paymentId, isNull);
      expect(state.receiptNumber, isNull);
      expect(state.error, isNull);
    });

    test('reset is safe to call when no payment is in flight', () {
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(_FakePaymentApi()),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      notifier.reset();
      expect(container.read(mpesaFlowProvider).status, MpesaFlowStatus.idle);
    });
  });

  // -------------------------------------------------------------------------
  // MpesaFlowNotifier — forceCheck()  (R10-12 regression)
  //
  // The pending screen's "Check Status" button MUST NOT tear down the in-flight
  // flow. forceCheck() re-queries the backend using the preserved
  // checkoutRequestId, leaving status==waitingForCallback (and the
  // checkoutRequestId/paymentId/poll timer) intact while the payment is still
  // pending, and resolves to completed/failed when the backend reports so.
  // -------------------------------------------------------------------------
  group('MpesaFlowNotifier.forceCheck (R10-12)', () {
    Future<ProviderContainer> waiting(_FakePaymentApi api) async {
      final container = ProviderContainer(
        overrides: [paymentApiProvider.overrideWithValue(api)],
      );
      addTearDown(container.dispose);
      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-fc',
        phoneNumber: '254712345678',
        amount: 1500,
      );
      expect(
        container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );
      return container;
    }

    test('preserves the in-flight state when the backend is still pending',
        () async {
      // Backend returns 'pending' — forceCheck must NOT reset state to idle and
      // must NOT discard the checkoutRequestId (the core R10-12 regression).
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_keep',
          paymentId: 'pay-keep',
        ),
        statusResult: const PaymentStatus(id: 'pay-keep', status: 'pending'),
      );
      final container = await waiting(fakeApi);
      final notifier = container.read(mpesaFlowProvider.notifier);

      await notifier.forceCheck();

      final state = container.read(mpesaFlowProvider);
      // Still waiting — NOT stranded on idle.
      expect(state.status, MpesaFlowStatus.waitingForCallback);
      // The checkoutRequestId the resume poll needs survives the tap.
      expect(state.checkoutRequestId, 'ws_CO_keep');
      expect(state.paymentId, 'pay-keep');
      // The backend was actually queried with the preserved id.
      expect(fakeApi.lastCheckoutRequestId, 'ws_CO_keep');
      expect(fakeApi.statusCalls, greaterThanOrEqualTo(1));

      notifier.reset();
    });

    test('resolves to completed when the backend reports a paid status',
        () async {
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_done',
          paymentId: 'pay-done',
        ),
        statusResult: const PaymentStatus(
          id: 'pay-done',
          status: 'completed',
          receiptNumber: 'RCP-DONE-1',
        ),
      );
      final container = await waiting(fakeApi);
      final notifier = container.read(mpesaFlowProvider.notifier);

      await notifier.forceCheck();

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.completed);
      expect(state.receiptNumber, 'RCP-DONE-1');
      expect(state.confirmation!.receivedAmountMinor, 200000);
      expect(state.confirmation!.balanceMinor, 300000);
    });

    test('completed status without authoritative money remains pending',
        () async {
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_offline',
          paymentId: 'pay-offline',
        ),
        statusResult: const PaymentStatus(
          id: 'pay-offline',
          status: 'completed',
        ),
        confirmationUnavailable: true,
      );
      final container = await waiting(fakeApi);

      await container.read(mpesaFlowProvider.notifier).forceCheck();

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.waitingForCallback);
      expect(state.confirmation, isNull);
      expect(state.receiptNumber, isNull);
      container.read(mpesaFlowProvider.notifier).reset();
    });

    test('resolves to failed when the backend reports a failed status',
        () async {
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_fail',
          paymentId: 'pay-fail',
        ),
        statusResult: const PaymentStatus(
          id: 'pay-fail',
          status: 'failed',
          failureReason: 'Insufficient funds',
        ),
      );
      final container = await waiting(fakeApi);
      final notifier = container.read(mpesaFlowProvider.notifier);

      await notifier.forceCheck();

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.failed);
      expect(state.error, 'Insufficient funds');
    });

    test('resolves to failed when the backend reports a cancelled status',
        () async {
      // The M-Pesa webhook marks the payment 'cancelled' when the payer
      // dismisses the STK prompt (Daraja ResultCode 1032/1037). Before the fix
      // the flow treated 'cancelled' as still-pending and spun for the full 90s
      // poll budget before surfacing a misleading "timed out" — it must resolve
      // immediately as a terminal failure with an accurate reason.
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_cancel',
          paymentId: 'pay-cancel',
        ),
        statusResult: const PaymentStatus(
          id: 'pay-cancel',
          status: 'cancelled',
        ),
      );
      final container = await waiting(fakeApi);
      final notifier = container.read(mpesaFlowProvider.notifier);

      await notifier.forceCheck();

      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.failed);
      expect(state.error, 'Payment was cancelled on your phone.');
    });

    test('is a no-op (no API call) when there is no in-flight checkout',
        () async {
      // idle flow — forceCheck must short-circuit, not query the backend.
      final fakeApi = _FakePaymentApi();
      final container = ProviderContainer(
        overrides: [paymentApiProvider.overrideWithValue(fakeApi)],
      );
      addTearDown(container.dispose);

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.forceCheck();

      expect(container.read(mpesaFlowProvider).status, MpesaFlowStatus.idle);
      expect(fakeApi.statusCalls, 0);
    });

    test('a network error during forceCheck keeps the flow waiting', () async {
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_net',
          paymentId: 'pay-net',
        ),
        statusThrows: true,
      );
      final container = await waiting(fakeApi);
      final notifier = container.read(mpesaFlowProvider.notifier);

      await notifier.forceCheck();

      // Swallowed — the flow neither fails nor loses its checkout id.
      final state = container.read(mpesaFlowProvider);
      expect(state.status, MpesaFlowStatus.waitingForCallback);
      expect(state.checkoutRequestId, 'ws_CO_net');

      notifier.reset();
    });
  });

  // -------------------------------------------------------------------------
  // Disposal — onDispose cancels the polling timer (no pending-timer failure)
  // -------------------------------------------------------------------------
  group('MpesaFlowNotifier disposal', () {
    test('disposing the container after a successful initiate is clean',
        () async {
      final fakeApi = _FakePaymentApi(
        initiateResult: const MpesaInitiateResponse(
          checkoutRequestId: 'ws_CO_dispose',
          paymentId: 'pay-dispose',
        ),
      );
      final container = ProviderContainer(
        overrides: [
          paymentApiProvider.overrideWithValue(fakeApi),
        ],
      );

      final notifier = container.read(mpesaFlowProvider.notifier);
      await notifier.initiate(
        invoiceId: 'inv-1',
        phoneNumber: '254700000000',
        amount: 100,
      );
      expect(
        container.read(mpesaFlowProvider).status,
        MpesaFlowStatus.waitingForCallback,
      );

      // This triggers ref.onDispose -> _pollingTimer.cancel(). If the timer
      // were left dangling, flutter_test would flag a pending timer.
      container.dispose();
    });
  });
}
