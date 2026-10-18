import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/api/api_client.dart';
import '../../data/payment_api.dart';
import '../../domain/payment_model.dart';
import 'mpesa_flow_state.dart';

export 'mpesa_flow_state.dart';

/// Payment API provider
final paymentApiProvider = Provider<PaymentApi>((ref) {
  return PaymentApi(ref.read(apiClientProvider));
});

/// Invoices for a student — cached by studentId
final studentInvoicesProvider = FutureProvider.autoDispose
    .family<List<Invoice>, String>((ref, studentId) async {
  final api = ref.read(paymentApiProvider);
  return api.getStudentInvoices(studentId);
});

/// M-Pesa payment flow notifier
class MpesaFlowNotifier extends Notifier<MpesaFlowState> {
  Timer? _pollingTimer;
  int _pollCount = 0;
  bool _queryInFlight = false;
  static const _maxPolls = 18; // 18 × 5s = 90s timeout
  static const _pollInterval = Duration(seconds: 5);

  @override
  MpesaFlowState build() {
    ref.onDispose(() {
      _pollingTimer?.cancel();
    });
    return const MpesaFlowState();
  }

  /// Initiate M-Pesa STK Push
  Future<void> initiate({
    required String invoiceId,
    required String phoneNumber,
    required int amount,
  }) async {
    state = MpesaFlowState(
      status: MpesaFlowStatus.initiating,
      invoiceId: invoiceId,
    );

    try {
      final api = ref.read(paymentApiProvider);
      final result = await api.initiateMpesaPayment(
        invoiceId: invoiceId,
        phoneNumber: phoneNumber,
        amount: amount,
      );

      // HTTP 200 + status:'failed' (empty checkoutRequestId) = the charge
      // never started (no tenant M-Pesa gateway / bad amount). No STK prompt
      // exists, so polling would just fake a 90s "check your phone" timeout.
      if (result.isFailed) {
        state = state.copyWith(
          status: MpesaFlowStatus.failed,
          error: 'M-Pesa payment could not be started. The school may not '
              'have M-Pesa enabled — please try another payment method or '
              'contact the school office.',
        );
        return;
      }

      state = state.copyWith(
        status: MpesaFlowStatus.waitingForCallback,
        checkoutRequestId: result.checkoutRequestId,
        paymentId: result.paymentId,
      );
      _startPolling();
    } catch (e) {
      state = state.copyWith(
        status: MpesaFlowStatus.failed,
        error: e.toString().contains('PAYMENT_COOLDOWN')
            ? 'A payment is already being processed. Please wait 2 minutes.'
            : 'Failed to initiate payment. Please try again.',
      );
    }
  }

  void _startPolling() {
    _pollCount = 0;
    _pollingTimer?.cancel();
    _pollingTimer = Timer.periodic(_pollInterval, (_) => _poll());
  }

  Future<void> _poll() async {
    if (_queryInFlight) return;
    _pollCount++;
    if (_pollCount > _maxPolls) {
      _pollingTimer?.cancel();
      state = state.copyWith(
        status: MpesaFlowStatus.reconciliationPending,
        clearError: true,
      );
      return;
    }
    await _runQuery();
  }

  Future<void> _runQuery() async {
    if (_queryInFlight) return;
    _queryInFlight = true;
    try {
      await _queryStatus();
    } finally {
      _queryInFlight = false;
    }
  }

  /// Query the backend once for the current checkout's status and resolve the
  /// flow if it has completed/failed. Shared by the periodic poll and the
  /// manual [forceCheck]. Never throws — a network error is swallowed so the
  /// flow keeps waiting rather than failing spuriously.
  Future<void> _queryStatus() async {
    final checkoutRequestId = state.checkoutRequestId;
    if (checkoutRequestId == null) return;

    try {
      final api = ref.read(paymentApiProvider);
      final status = await api.checkPaymentStatus(checkoutRequestId);

      if (status.status == 'completed') {
        final paymentId = state.paymentId;
        final invoiceId = state.invoiceId;
        if (paymentId == null || invoiceId == null) return;
        final confirmation = await api.getMpesaConfirmation(
          paymentId: paymentId,
          invoiceId: invoiceId,
        );
        // A completed provider status is not enough to render a receipt. If
        // either authoritative money read is missing (including offline/lost
        // responses), remain pending so the next poll/manual check can retry.
        if (confirmation == null) return;
        _pollingTimer?.cancel();
        state = state.copyWith(
          status: MpesaFlowStatus.completed,
          receiptNumber: confirmation.receiptNumber ?? status.receiptNumber,
          confirmation: confirmation,
        );
      } else if (status.status == 'failed' || status.status == 'cancelled') {
        // The webhook marks the payment 'cancelled' when the payer dismisses
        // the STK prompt (Daraja ResultCode 1032/1037). Treating it as
        // still-pending spun the full 90s poll budget into a misleading
        // "timed out" — resolve it immediately as a terminal failure.
        _pollingTimer?.cancel();
        state = state.copyWith(
          status: MpesaFlowStatus.failed,
          error: status.failureReason ??
              (status.status == 'cancelled'
                  ? 'Payment was cancelled on your phone.'
                  : 'Payment failed'),
        );
      }
      // Any other status (e.g. still 'pending') keeps polling.
    } catch (_) {
      // Network error during poll — continue, don't fail the flow
    }
  }

  /// Force an immediate status check while waiting for the M-Pesa callback.
  ///
  /// Triggered by the pending screen's "Check Status" button. This MUST NOT
  /// destroy the in-flight flow: it queries the backend once right now using
  /// the preserved [MpesaFlowState.checkoutRequestId] and leaves the periodic
  /// polling timer (and the checkoutRequestId/paymentId) intact so the flow can
  /// still resolve on its own. Invalidating the provider instead would dispose
  /// the notifier, cancel the timer and reset state to idle — stranding a
  /// possibly-completed payment forever. A manual check does NOT consume the
  /// auto-poll timeout budget (it bypasses _pollCount).
  Future<void> forceCheck() async {
    // Only meaningful while we have a checkout id and are still waiting for the
    // callback; otherwise the flow has already resolved or never started.
    if (state.status != MpesaFlowStatus.waitingForCallback &&
            state.status != MpesaFlowStatus.reconciliationPending ||
        state.checkoutRequestId == null) {
      return;
    }
    await _runQuery();
  }

  /// Reset state for a new payment
  void reset() {
    _pollingTimer?.cancel();
    state = const MpesaFlowState();
  }
}

final mpesaFlowProvider = NotifierProvider<MpesaFlowNotifier, MpesaFlowState>(
  MpesaFlowNotifier.new,
);
