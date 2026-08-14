import '../../domain/mpesa_payment_confirmation.dart';

enum MpesaFlowStatus {
  idle,
  initiating,
  waitingForCallback,
  reconciliationPending,
  completed,
  failed,
}

class MpesaFlowState {
  final MpesaFlowStatus status;
  final String? checkoutRequestId;
  final String? paymentId;
  final String? invoiceId;
  final String? receiptNumber;
  final MpesaPaymentConfirmation? confirmation;
  final String? error;

  const MpesaFlowState({
    this.status = MpesaFlowStatus.idle,
    this.checkoutRequestId,
    this.paymentId,
    this.invoiceId,
    this.receiptNumber,
    this.confirmation,
    this.error,
  });

  MpesaFlowState copyWith({
    MpesaFlowStatus? status,
    String? checkoutRequestId,
    String? paymentId,
    String? invoiceId,
    String? receiptNumber,
    MpesaPaymentConfirmation? confirmation,
    String? error,
    bool clearError = false,
  }) =>
      MpesaFlowState(
        status: status ?? this.status,
        checkoutRequestId: checkoutRequestId ?? this.checkoutRequestId,
        paymentId: paymentId ?? this.paymentId,
        invoiceId: invoiceId ?? this.invoiceId,
        receiptNumber: receiptNumber ?? this.receiptNumber,
        confirmation: confirmation ?? this.confirmation,
        error: clearError ? null : (error ?? this.error),
      );
}
