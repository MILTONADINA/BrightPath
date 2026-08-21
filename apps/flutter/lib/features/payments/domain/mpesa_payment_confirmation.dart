import 'fixed_scale_money.dart';
import 'payment_model.dart';

/// Route context captured when an STK push is accepted for processing.
/// [requestedAmountMinor] is context only; it is never used as receipt proof.
class MpesaPaymentAttempt {
  final Invoice invoice;
  final String paymentId;
  final String checkoutRequestId;
  final int requestedAmountMinor;

  const MpesaPaymentAttempt({
    required this.invoice,
    required this.paymentId,
    required this.checkoutRequestId,
    required this.requestedAmountMinor,
  });
}

/// Authoritative, completed M-Pesa payment plus its post-payment invoice state.
///
/// Confirmation money uses the invoice ledger's database scale (two units per
/// decimal place), so one KES is 100 minor units. Daraja still accepts only
/// whole KES; that provider rule is checked separately from ledger precision.
class MpesaPaymentConfirmation {
  final String paymentId;
  final String invoiceId;
  final String invoiceNumber;
  final String currency;
  final int receivedAmountMinor;
  final int balanceMinor;
  final String? receiptNumber;

  const MpesaPaymentConfirmation({
    required this.paymentId,
    required this.invoiceId,
    required this.invoiceNumber,
    required this.currency,
    required this.receivedAmountMinor,
    required this.balanceMinor,
    this.receiptNumber,
  });

  bool get paidInFull => balanceMinor == 0;

  /// Builds a confirmation only from the exact completed payment row and the
  /// corresponding post-payment invoice ledger. Prisma Decimal values arrive
  /// as JSON strings, so parsing stays exact through receipt rendering.
  static MpesaPaymentConfirmation? tryFromApi({
    required Map<String, dynamic> payment,
    required Map<String, dynamic> invoice,
    required String expectedPaymentId,
    required String expectedInvoiceId,
  }) {
    final paymentId = payment['id'] as String?;
    final paymentInvoiceId = payment['invoice_id'] as String?;
    final invoiceId = invoice['id'] as String?;
    final paymentCurrency = (payment['currency'] as String?)?.toUpperCase();
    final invoiceCurrency = (invoice['currency'] as String?)?.toUpperCase();
    final received =
        _tryParseScale2(payment['amount'], field: 'payment amount');
    final total = _tryParseScale2(
      invoice['total_amount'],
      field: 'invoice total_amount',
    );
    final paid = _tryParseScale2(
      invoice['amount_paid'],
      field: 'invoice amount_paid',
    );

    if (paymentId != expectedPaymentId ||
        paymentInvoiceId != expectedInvoiceId ||
        invoiceId != expectedInvoiceId ||
        payment['status'] != 'completed' ||
        paymentCurrency != 'KES' ||
        invoiceCurrency != 'KES' ||
        received == null ||
        total == null ||
        paid == null ||
        received <= 0 ||
        // M-Pesa/Daraja collects whole KES, but the shared invoice ledger is
        // scale-2 because card payments and fee amounts may carry cents.
        received % 100 != 0 ||
        total < 0 ||
        paid < received) {
      return null;
    }

    final outstanding = total - paid;
    final receipt = payment['receipt_number'] as String?;
    return MpesaPaymentConfirmation(
      paymentId: paymentId!,
      invoiceId: invoiceId!,
      invoiceNumber: invoice['invoice_number'] as String? ?? '',
      currency: invoiceCurrency!,
      receivedAmountMinor: received,
      balanceMinor: outstanding < 0 ? 0 : outstanding,
      receiptNumber: receipt == null || receipt.isEmpty ? null : receipt,
    );
  }
}

int? _tryParseScale2(dynamic value, {required String field}) {
  try {
    return parseScale2Money(value, field: field);
  } on FormatException {
    return null;
  }
}
