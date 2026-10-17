import 'payment_model.dart';

const payableInvoiceStatuses = {'pending', 'partial', 'overdue'};

enum MpesaAmountValidationIssue {
  invoiceUnavailable,
  kesOnly,
  belowMinimum,
  wholeKesOnly,
  positiveAmount,
  exceedsBalance,
}

bool isOutstandingInvoice(Invoice invoice) =>
    payableInvoiceStatuses.contains(invoice.status.toLowerCase()) &&
    invoice.balanceScale2 > 0;

String? mpesaInvoiceBlockReason(Invoice invoice) {
  if (!isOutstandingInvoice(invoice)) {
    return 'This invoice is not available for payment.';
  }
  if (invoice.currency.toUpperCase() != 'KES') {
    return 'M-Pesa is available only for KES invoices.';
  }
  if (invoice.balanceScale2 < 100) {
    return 'The balance is below the minimum whole-shilling payment.';
  }
  return null;
}

int defaultMpesaAmount(Invoice invoice) => invoice.balanceScale2 ~/ 100;

String? validateMpesaAmount(String? value, Invoice invoice) {
  return switch (mpesaAmountValidationIssue(value, invoice)) {
    MpesaAmountValidationIssue.invoiceUnavailable =>
      'This invoice is not available for payment.',
    MpesaAmountValidationIssue.kesOnly =>
      'M-Pesa is available only for KES invoices.',
    MpesaAmountValidationIssue.belowMinimum =>
      'The balance is below the minimum whole-shilling payment.',
    MpesaAmountValidationIssue.wholeKesOnly =>
      'M-Pesa accepts whole KES amounts only.',
    MpesaAmountValidationIssue.positiveAmount => 'Enter a positive amount.',
    MpesaAmountValidationIssue.exceedsBalance =>
      'Amount cannot exceed the outstanding balance.',
    null => null,
  };
}

MpesaAmountValidationIssue? mpesaAmountValidationIssue(
  String? value,
  Invoice invoice,
) {
  if (!isOutstandingInvoice(invoice)) {
    return MpesaAmountValidationIssue.invoiceUnavailable;
  }
  if (invoice.currency.toUpperCase() != 'KES') {
    return MpesaAmountValidationIssue.kesOnly;
  }
  if (invoice.balanceScale2 < 100) {
    return MpesaAmountValidationIssue.belowMinimum;
  }
  final raw = value?.trim() ?? '';
  final amount = int.tryParse(raw);
  if (amount == null && RegExp(r'^[-+]?\d+\.\d+$').hasMatch(raw)) {
    return MpesaAmountValidationIssue.wholeKesOnly;
  }
  if (amount == null || amount <= 0) {
    return MpesaAmountValidationIssue.positiveAmount;
  }
  if (amount * 100 > invoice.balanceScale2) {
    return MpesaAmountValidationIssue.exceedsBalance;
  }
  return null;
}
