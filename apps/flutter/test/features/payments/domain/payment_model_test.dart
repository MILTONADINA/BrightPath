import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

void main() {
  group('InvoiceItem', () {
    test('fromJson parses valid JSON', () {
      final json = {
        'id': 'item-1',
        'description': 'Tuition Fee',
        'amount': 5000.0,
      };
      final item = InvoiceItem.fromJson(json);
      expect(item.id, 'item-1');
      expect(item.description, 'Tuition Fee');
      expect(item.amount, 5000.0);
    });

    test('fromJson uses defaults for missing optional fields', () {
      final json = {'id': 'item-2'};
      final item = InvoiceItem.fromJson(json);
      expect(item.description, '');
      expect(item.amount, 0.0);
    });

    test('fromJson coerces int amount to double', () {
      final json = {'id': 'item-3', 'description': 'Library', 'amount': 200};
      final item = InvoiceItem.fromJson(json);
      expect(item.amount, 200.0);
      expect(item.amount, isA<double>());
    });
  });

  group('Invoice', () {
    final baseJson = {
      'id': 'inv-1',
      'invoice_number': 'INV-2024-001',
      'student_id': 'stu-1',
      'total_amount': 15000.0,
      'amount_paid': 5000.0,
      'balance': 10000.0,
      'status': 'partial',
      'currency': 'KES',
      'due_date': '2024-12-31T00:00:00.000Z',
      'invoice_items': [
        {'id': 'item-1', 'description': 'Tuition', 'amount': 12000.0},
        {'id': 'item-2', 'description': 'Transport', 'amount': 3000.0},
      ],
    };

    test('fromJson parses all required fields', () {
      final invoice = Invoice.fromJson(baseJson);
      expect(invoice.id, 'inv-1');
      expect(invoice.invoiceNumber, 'INV-2024-001');
      expect(invoice.studentId, 'stu-1');
      expect(invoice.totalAmount, 15000.0);
      expect(invoice.amountPaid, 5000.0);
      expect(invoice.balance, 10000.0);
      expect(invoice.status, 'partial');
      expect(invoice.currency, 'KES');
    });

    test('fromJson parses due_date as DateTime', () {
      final invoice = Invoice.fromJson(baseJson);
      expect(invoice.dueDate, isA<DateTime>());
      expect(invoice.dueDate.year, 2024);
      expect(invoice.dueDate.month, 12);
      expect(invoice.dueDate.day, 31);
    });

    test('fromJson parses nested invoice_items', () {
      final invoice = Invoice.fromJson(baseJson);
      expect(invoice.items.length, 2);
      expect(invoice.items[0].id, 'item-1');
      expect(invoice.items[0].description, 'Tuition');
      expect(invoice.items[1].amount, 3000.0);
    });

    test('fromJson parses optional issue_date', () {
      final jsonWithIssueDate = Map<String, dynamic>.from(baseJson)
        ..['issue_date'] = '2024-01-15T00:00:00.000Z';
      final invoice = Invoice.fromJson(jsonWithIssueDate);
      expect(invoice.issueDate, isNotNull);
      expect(invoice.issueDate!.year, 2024);
      expect(invoice.issueDate!.month, 1);
    });

    test('fromJson sets issueDate to null when absent', () {
      final invoice = Invoice.fromJson(baseJson);
      expect(invoice.issueDate, isNull);
    });

    test('fromJson parses optional notes', () {
      final jsonWithNotes = Map<String, dynamic>.from(baseJson)
        ..['notes'] = 'Payment overdue';
      final invoice = Invoice.fromJson(jsonWithNotes);
      expect(invoice.notes, 'Payment overdue');
    });

    test('fromJson defaults currency to KES when absent', () {
      final json = Map<String, dynamic>.from(baseJson)..remove('currency');
      final invoice = Invoice.fromJson(json);
      expect(invoice.currency, 'KES');
    });

    test('fromJson defaults status to pending when absent', () {
      final json = Map<String, dynamic>.from(baseJson)..remove('status');
      final invoice = Invoice.fromJson(json);
      expect(invoice.status, 'pending');
    });

    test('fromJson yields empty items list when invoice_items absent', () {
      final json = Map<String, dynamic>.from(baseJson)..remove('invoice_items');
      final invoice = Invoice.fromJson(json);
      expect(invoice.items, isEmpty);
    });

    test('fromJson coerces int amounts to double', () {
      final json = Map<String, dynamic>.from(baseJson)
        ..['total_amount'] = 15000
        ..['amount_paid'] = 5000
        ..['balance'] = 10000;
      final invoice = Invoice.fromJson(json);
      expect(invoice.totalAmount, isA<double>());
      expect(invoice.amountPaid, isA<double>());
      expect(invoice.balance, isA<double>());
    });
  });

  group('PaymentStatus', () {
    test('fromJson parses id and status', () {
      final json = {'id': 'pay-1', 'status': 'completed'};
      final ps = PaymentStatus.fromJson(json);
      expect(ps.id, 'pay-1');
      expect(ps.status, 'completed');
    });

    test('fromJson defaults status to pending when absent', () {
      final json = {'id': 'pay-2'};
      final ps = PaymentStatus.fromJson(json);
      expect(ps.status, 'pending');
    });

    test('fromJson parses receipt_number', () {
      final json = {
        'id': 'pay-3',
        'status': 'completed',
        'receipt_number': 'RCP-001',
      };
      final ps = PaymentStatus.fromJson(json);
      expect(ps.receiptNumber, 'RCP-001');
    });

    test('fromJson parses failureReason from metadata map', () {
      final json = {
        'id': 'pay-4',
        'status': 'failed',
        'metadata': {'failed_reason': 'Insufficient funds'},
      };
      final ps = PaymentStatus.fromJson(json);
      expect(ps.failureReason, 'Insufficient funds');
    });

    test('fromJson sets failureReason null when metadata absent', () {
      final json = {'id': 'pay-5', 'status': 'failed'};
      final ps = PaymentStatus.fromJson(json);
      expect(ps.failureReason, isNull);
    });
  });

  group('MpesaInitiateResponse', () {
    test('fromJson parses CheckoutRequestID key', () {
      final json = {
        'CheckoutRequestID': 'ws_CO_123',
        'payment_id': 'pay-abc',
      };
      final resp = MpesaInitiateResponse.fromJson(json);
      expect(resp.checkoutRequestId, 'ws_CO_123');
      expect(resp.paymentId, 'pay-abc');
    });

    test('fromJson falls back to camelCase checkoutRequestId key', () {
      final json = {
        'checkoutRequestId': 'ws_CO_456',
        'payment_id': 'pay-def',
      };
      final resp = MpesaInitiateResponse.fromJson(json);
      expect(resp.checkoutRequestId, 'ws_CO_456');
    });

    test('fromJson falls back to id key when payment_id absent', () {
      final json = {
        'CheckoutRequestID': 'ws_CO_789',
        'id': 'pay-ghi',
      };
      final resp = MpesaInitiateResponse.fromJson(json);
      expect(resp.paymentId, 'pay-ghi');
    });

    test('fromJson returns empty strings for missing keys', () {
      final json = <String, dynamic>{};
      final resp = MpesaInitiateResponse.fromJson(json);
      expect(resp.checkoutRequestId, '');
      expect(resp.paymentId, '');
    });
  });
}
