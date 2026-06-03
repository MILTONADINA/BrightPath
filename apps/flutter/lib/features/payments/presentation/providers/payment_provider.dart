import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/api/api_client.dart';
import '../../data/payment_api.dart';
import '../../domain/payment_model.dart';

/// Payment API provider
final paymentApiProvider = Provider<PaymentApi>((ref) {
  return PaymentApi(ref.read(apiClientProvider));
});

/// Invoices for a student — cached by studentId
final studentInvoicesProvider =
    FutureProvider.autoDispose.family<List<Invoice>, String>((ref, studentId) async {
  final api = ref.read(paymentApiProvider);
  return api.getStudentInvoices(studentId);
});

/// M-Pesa STK Push state
enum MpesaFlowStatus { idle, initiating, waitingForCallback, completed, failed }

class MpesaFlowState {
  final MpesaFlowStatus status;
  final String? checkoutRequestId;
  final String? paymentId;
  final String? receiptNumber;
  final String? error;

  const MpesaFlowState({
    this.status = MpesaFlowStatus.idle,
    this.checkoutRequestId,
    this.paymentId,
    this.receiptNumber,
    this.error,
  });

  MpesaFlowState copyWith({
    MpesaFlowStatus? status,
    String? checkoutRequestId,
    String? paymentId,
    String? receiptNumber,
    String? error,
  }) =>
      MpesaFlowState(
        status: status ?? this.status,
        checkoutRequestId: checkoutRequestId ?? this.checkoutRequestId,
        paymentId: paymentId ?? this.paymentId,
        receiptNumber: receiptNumber ?? this.receiptNumber,
        error: error ?? this.error,
      );
}

/// M-Pesa payment flow notifier
class MpesaFlowNotifier extends Notifier<MpesaFlowState> {
  Timer? _pollingTimer;
  int _pollCount = 0;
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
    required double amount,
  }) async {
    state = state.copyWith(status: MpesaFlowStatus.initiating, error: null);

    try {
      final api = ref.read(paymentApiProvider);
      final result = await api.initiateMpesaPayment(
        invoiceId: invoiceId,
        phoneNumber: phoneNumber,
        amount: amount,
      );

      state = state.copyWith(
        status: MpesaFlowStatus.waitingForCallback,
        checkoutRequestId: result.checkoutRequestId,
        paymentId: result.paymentId,
      );

      // Start polling for payment status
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
    _pollCount++;
    if (_pollCount > _maxPolls) {
      _pollingTimer?.cancel();
      state = state.copyWith(
        status: MpesaFlowStatus.failed,
        error: 'Payment timed out. Check your M-Pesa messages for confirmation.',
      );
      return;
    }

    try {
      final api = ref.read(paymentApiProvider);
      final status = await api.checkPaymentStatus(state.checkoutRequestId!);

      if (status.status == 'completed') {
        _pollingTimer?.cancel();
        state = state.copyWith(
          status: MpesaFlowStatus.completed,
          receiptNumber: status.receiptNumber,
        );
      } else if (status.status == 'failed') {
        _pollingTimer?.cancel();
        state = state.copyWith(
          status: MpesaFlowStatus.failed,
          error: status.failureReason ?? 'Payment failed',
        );
      }
      // If still pending, continue polling
    } catch (_) {
      // Network error during poll — continue, don't fail the flow
    }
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
