String requiredInvoiceCurrency(Map<String, dynamic> json) {
  final raw = json['currency'];
  // The live invoices column is nullable for legacy rows. Backend finance
  // treats an explicit NULL as the column's historical default (KES); a
  // missing key is still malformed and must not silently borrow tenant config.
  if (json.containsKey('currency') && raw == null) return 'KES';
  final currency = raw is String ? raw.trim().toUpperCase() : '';
  if (!RegExp(r'^[A-Z]{3}$').hasMatch(currency)) {
    // Currency is per invoice. Guessing KES makes a malformed row look like a
    // valid historical KES debt after a tenant changes its default currency.
    throw const FormatException('Invoice currency is unavailable');
  }
  return currency;
}

String requiredInvoiceStatus(Map<String, dynamic> json) {
  final raw = json['status'];
  final status = raw is String ? raw.trim().toLowerCase() : '';
  if (status.isEmpty) {
    // Missing status cannot be treated as `pending`: that fabricates a debt.
    throw const FormatException('Invoice status is unavailable');
  }
  return status;
}
