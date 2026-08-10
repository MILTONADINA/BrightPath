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

double defaultMpesaAmount(Invoice invoice) => invoice.balance.floorToDouble();

String? validateMpesaAmount(String? value, Invoice invoice) {
  final blocked = mpesaInvoiceBlockReason(invoice);
  if (blocked != null) return blocked;
  final amount = double.tryParse(value?.trim() ?? '');
  if (amount == null || !amount.isFinite || amount <= 0) {
    return 'Enter a positive amount.';
  }
  if (amount != amount.truncateToDouble()) {
    return 'M-Pesa accepts whole KES amounts only.';
  }
  if (amount > invoice.balance) {
    return 'Amount cannot exceed the outstanding balance.';
  }
  return null;
}
