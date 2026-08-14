import 'payment_model.dart';

const payableInvoiceStatuses = {'pending', 'partial', 'overdue'};

bool isOutstandingInvoice(Invoice invoice) =>
    payableInvoiceStatuses.contains(invoice.status.toLowerCase()) &&
    invoice.balance > 0;

String? mpesaInvoiceBlockReason(Invoice invoice) {
  if (!isOutstandingInvoice(invoice)) {
    return 'This invoice is not available for payment.';
  }
  if (invoice.currency.toUpperCase() != 'KES') {
    return 'M-Pesa is available only for KES invoices.';
  }
  if (invoice.balance < 1) {
    return 'The balance is below the minimum whole-shilling payment.';
  }
  return null;
}

int defaultMpesaAmount(Invoice invoice) => invoice.balance.floor();

String? validateMpesaAmount(String? value, Invoice invoice) {
  final blocked = mpesaInvoiceBlockReason(invoice);
  if (blocked != null) return blocked;
  final raw = value?.trim() ?? '';
  final amount = int.tryParse(raw);
  if (amount == null && RegExp(r'^[-+]?\d+\.\d+$').hasMatch(raw)) {
    return 'M-Pesa accepts whole KES amounts only.';
  }
  if (amount == null || amount <= 0) {
    return 'Enter a positive amount.';
  }
  if (amount > invoice.balance) {
    return 'Amount cannot exceed the outstanding balance.';
  }
  return null;
}
