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
/// KES is zero-decimal here: one minor unit is one shilling. Values stay as
/// integers from parsing through rendering; they are never divided by 100.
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
  /// as JSON strings, so parsing is exact and rejects fractional KES.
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
    final received = _zeroDecimalMinorUnits(payment['amount']);
    final total = _zeroDecimalMinorUnits(invoice['total_amount']);
    final paid = _zeroDecimalMinorUnits(invoice['amount_paid']);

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

int? _zeroDecimalMinorUnits(dynamic value) {
  final raw = switch (value) {
    final int value => value.toString(),
    final String value => value.trim(),
    _ => null,
  };
  if (raw == null) return null;
  final match = RegExp(r'^(-?)(\d+)(?:\.(\d+))?$').firstMatch(raw);
  if (match == null) return null;
  final fraction = match.group(3);
  if (fraction != null && fraction.contains(RegExp('[1-9]'))) return null;
  final whole = int.tryParse(match.group(2)!);
  if (whole == null) return null;
  return match.group(1) == '-' ? -whole : whole;
}
