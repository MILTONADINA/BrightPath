/// Payment domain models matching NestJS backend DTOs
library;

class Invoice {
  final String id;
  final String invoiceNumber;
  final String studentId;
  final double totalAmount;
  final double amountPaid;
  final double balance;
  final String status; // draft, pending, partial, paid, overdue
  final String currency;
  final DateTime dueDate;
  final DateTime? issueDate;
  final String? notes;
  final List<InvoiceItem> items;

  const Invoice({
    required this.id,
    required this.invoiceNumber,
    required this.studentId,
    required this.totalAmount,
    required this.amountPaid,
    required this.balance,
    required this.status,
    this.currency = 'KES',
    required this.dueDate,
    this.issueDate,
    this.notes,
    this.items = const [],
  });

  factory Invoice.fromJson(Map<String, dynamic> json) {
    // R77 (defense-in-depth): NEVER trust the server's `balance` field. The
    // backend `invoices.balance` column is a create-time DEFAULT
    // (total_amount - amount_paid) that the payment paths never decrement, so a
    // fully-paid invoice would otherwise still show its full balance due and
    // overstate what the parent owes. Compute outstanding from the maintained
    // ledger (total - paid), clamped at 0 for overpayment. The backend now
    // recomputes this too; this is the client-side backstop.
    // @db.Decimal money columns (total_amount/amount_paid) serialize to JSON
    // STRINGS ("1500.00") over PostgREST/Prisma — a bare `as num?` cast throws a
    // _TypeError on a String, crashing the whole fee list / M-Pesa flow. Coerce.
    final total = _asDouble(json['total_amount']);
    final paid = _asDouble(json['amount_paid']);
    final outstanding = total - paid;
    return Invoice(
        id: json['id'] as String,
        invoiceNumber: json['invoice_number'] as String? ?? '',
        studentId: json['student_id'] as String,
        totalAmount: total,
        amountPaid: paid,
        balance: outstanding < 0 ? 0 : outstanding,
        status: json['status'] as String? ?? 'pending',
        currency: json['currency'] as String? ?? 'KES',
        dueDate: DateTime.parse(json['due_date'] as String),
        issueDate: json['issue_date'] != null ? DateTime.parse(json['issue_date'] as String) : null,
        notes: json['notes'] as String?,
        // Backend GET /financial/invoices includes the Prisma relation
        // `invoiceItems` (model invoices: `invoiceItems invoice_items[]`), so the
        // JSON key is camelCase `invoiceItems` — there is no snake_case response
        // transform. Accept the legacy `invoice_items` shape too for resilience.
        items: ((json['invoiceItems'] ?? json['invoice_items']) as List?)
                ?.map((e) => InvoiceItem.fromJson(e as Map<String, dynamic>))
                .toList() ??
            [],
      );
  }
}

class InvoiceItem {
  final String id;
  final String description;
  final double amount;

  const InvoiceItem({required this.id, required this.description, required this.amount});

  factory InvoiceItem.fromJson(Map<String, dynamic> json) => InvoiceItem(
        id: json['id'] as String,
        description: json['description'] as String? ?? '',
        amount: _asDouble(json['amount']),
      );
}

/// Coerce a JSON money value to a double. @db.Decimal columns arrive as STRINGS
/// ("1500.00") over PostgREST/Prisma, so a plain `as num` cast would throw.
double _asDouble(dynamic v) {
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v) ?? 0;
  return 0;
}

class PaymentStatus {
  final String id;
  final String status; // pending, completed, failed, needs_review
  final String? receiptNumber;
  final String? failureReason;

  const PaymentStatus({
    required this.id,
    required this.status,
    this.receiptNumber,
    this.failureReason,
  });

  factory PaymentStatus.fromJson(Map<String, dynamic> json) => PaymentStatus(
        id: json['id'] as String,
        status: json['status'] as String? ?? 'pending',
        receiptNumber: json['receipt_number'] as String?,
        failureReason: json['metadata'] is Map ? (json['metadata'] as Map)['failed_reason'] as String? : null,
      );
}

class MpesaInitiateResponse {
  final String checkoutRequestId;
  final String paymentId;

  /// 'pending' when the STK push was raised; 'failed' when the backend could
  /// not start the charge (no M-Pesa gateway for the tenant, invalid amount,
  /// provider outage). POST /finance/mpesa/initiate returns
  /// `{paymentId: '', checkoutRequestId: '', status: 'failed'}` in that case
  /// with HTTP 200 — ignoring it made the app wait 90s for a callback that
  /// can never come and then show a misleading timeout.
  final String status;

  const MpesaInitiateResponse({
    required this.checkoutRequestId,
    required this.paymentId,
    this.status = 'pending',
  });

  bool get isFailed => status == 'failed' || checkoutRequestId.isEmpty;

  factory MpesaInitiateResponse.fromJson(Map<String, dynamic> json) => MpesaInitiateResponse(
        checkoutRequestId: json['CheckoutRequestID'] as String? ?? json['checkoutRequestId'] as String? ?? '',
        paymentId: json['paymentId'] as String? ?? json['payment_id'] as String? ?? json['id'] as String? ?? '',
        status: json['status'] as String? ?? 'pending',
      );
}
