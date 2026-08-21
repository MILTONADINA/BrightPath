/// Payment domain models matching NestJS backend DTOs
library;

import 'fixed_scale_money.dart';
import 'invoice_json_fields.dart';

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
  final int? _totalAmountScale2;
  final int? _amountPaidScale2;
  final int? _balanceScale2;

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
    int? totalAmountScale2,
    int? amountPaidScale2,
    int? balanceScale2,
  })  : _totalAmountScale2 = totalAmountScale2,
        _amountPaidScale2 = amountPaidScale2,
        _balanceScale2 = balanceScale2;

  int get totalAmountScale2 =>
      _totalAmountScale2 ?? scale2MoneyFromNum(totalAmount);
  int get amountPaidScale2 =>
      _amountPaidScale2 ?? scale2MoneyFromNum(amountPaid);
  int get balanceScale2 => _balanceScale2 ?? scale2MoneyFromNum(balance);

  factory Invoice.fromJson(Map<String, dynamic> json) {
    // The applied baseline makes `balance` a generated (total - paid) column.
    // Parse those canonical components into scale-2 integers as well, rather
    // than sending their Decimal strings through IEEE-754 before aggregation.
    // Invalid Decimal payloads must fail visibly instead of becoming zero and
    // making a broken response look paid.
    final totalScale2 = parseScale2Money(
      json['total_amount'],
      field: 'total_amount',
    );
    final paidScale2 = parseScale2Money(
      json['amount_paid'] ?? '0.00',
      field: 'amount_paid',
    );
    final outstandingScale2 = totalScale2 - paidScale2;
    final clampedBalance = outstandingScale2 < 0 ? 0 : outstandingScale2;
    return Invoice(
      id: json['id'] as String,
      invoiceNumber: json['invoice_number'] as String? ?? '',
      studentId: json['student_id'] as String,
      totalAmount: totalScale2 / 100,
      amountPaid: paidScale2 / 100,
      balance: clampedBalance / 100,
      status: requiredInvoiceStatus(json),
      currency: requiredInvoiceCurrency(json),
      dueDate: DateTime.parse(json['due_date'] as String),
      issueDate: json['issue_date'] != null
          ? DateTime.parse(json['issue_date'] as String)
          : null,
      notes: json['notes'] as String?,
      // Backend GET /financial/invoices includes the Prisma relation
      // `invoiceItems` (model invoices: `invoiceItems invoice_items[]`), so the
      // JSON key is camelCase `invoiceItems` — there is no snake_case response
      // transform. Accept the legacy `invoice_items` shape too for resilience.
      items: ((json['invoiceItems'] ?? json['invoice_items']) as List?)
              ?.map((e) => InvoiceItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      totalAmountScale2: totalScale2,
      amountPaidScale2: paidScale2,
      balanceScale2: clampedBalance,
    );
  }
}

class InvoiceItem {
  final String id;
  final String description;
  final double amount;
  final int? _amountScale2;

  const InvoiceItem({
    required this.id,
    required this.description,
    required this.amount,
    int? amountScale2,
  }) : _amountScale2 = amountScale2;

  int get amountScale2 => _amountScale2 ?? scale2MoneyFromNum(amount);

  factory InvoiceItem.fromJson(Map<String, dynamic> json) {
    final amountScale2 = parseScale2Money(
      json['amount'],
      field: 'invoice item amount',
    );
    return InvoiceItem(
      id: json['id'] as String,
      description: json['description'] as String? ?? '',
      amount: amountScale2 / 100,
      amountScale2: amountScale2,
    );
  }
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
        failureReason: json['metadata'] is Map
            ? (json['metadata'] as Map)['failed_reason'] as String?
            : null,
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

  factory MpesaInitiateResponse.fromJson(Map<String, dynamic> json) =>
      MpesaInitiateResponse(
        checkoutRequestId: json['CheckoutRequestID'] as String? ??
            json['checkoutRequestId'] as String? ??
            '',
        paymentId: json['paymentId'] as String? ??
            json['payment_id'] as String? ??
            json['id'] as String? ??
            '',
        status: json['status'] as String? ?? 'pending',
      );
}
