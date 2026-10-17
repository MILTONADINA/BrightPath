import '../../../core/api/strict_data_list.dart';

class PaymentInvoicePage {
  final List<Map<String, dynamic>> rows;
  final int? total;
  final bool hasMore;
  final String? generation;

  const PaymentInvoicePage({
    required this.rows,
    this.total,
    this.hasMore = false,
    this.generation,
  });
}

PaymentInvoicePage parsePaymentInvoicePage(Object? body) {
  Object? payload = body;
  if (payload is Map && payload['success'] == true) {
    payload = payload['data'];
  }
  if (payload is Map && payload['data'] is List) {
    final rows = parseStrictDataList(
      payload,
      responseName: 'Outstanding invoice response',
    );
    final meta = payload['meta'];
    if (meta == null) return PaymentInvoicePage(rows: rows);
    if (meta is! Map ||
        meta['total'] is! int ||
        meta['hasMore'] is! bool ||
        meta['generation'] is! String ||
        !RegExp(r'^[0-9a-f]{32}$').hasMatch(meta['generation'] as String) ||
        (meta['nextCursor'] != null && meta['nextCursor'] is! String)) {
      throw const FormatException(
        'Outstanding invoice response has invalid page metadata',
      );
    }
    final hasMore = meta['hasMore'] as bool;
    if (hasMore != (meta['nextCursor'] is String)) {
      throw const FormatException(
        'Outstanding invoice response has inconsistent continuation',
      );
    }
    return PaymentInvoicePage(
      rows: rows,
      total: meta['total'] as int,
      hasMore: hasMore,
      generation: meta['generation'] as String,
    );
  }
  // One-deploy rollout compatibility for the former bare-array contract.
  return PaymentInvoicePage(
    rows: parseStrictDataList(
      payload,
      responseName: 'Outstanding invoice response',
    ),
  );
}

List<Map<String, dynamic>> parsePaymentConfirmationRows(Object? body) {
  return parseStrictDataList(
    body,
    responseName: 'Payment confirmation response',
  );
}
