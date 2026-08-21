import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:test/test.dart';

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

    test('fromJson rejects a missing required amount', () {
      final json = {'id': 'item-2'};
      expect(() => InvoiceItem.fromJson(json), throwsFormatException);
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
      // Real backend GET /financial/invoices emits the Prisma relation under the
      // camelCase key `invoiceItems` (model invoices: invoiceItems
      // invoice_items[]); there is no snake_case response transform.
      'invoiceItems': [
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
      expect(invoice.totalAmountScale2, 1500000);
      expect(invoice.amountPaidScale2, 500000);
      expect(invoice.balanceScale2, 1000000);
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

    test('fromJson parses nested invoiceItems (backend camelCase relation key)',
        () {
      final invoice = Invoice.fromJson(baseJson);
      expect(invoice.items.length, 2);
      expect(invoice.items[0].id, 'item-1');
      expect(invoice.items[0].description, 'Tuition');
      expect(invoice.items[1].amount, 3000.0);
    });

    test('fromJson still parses legacy snake_case invoice_items key', () {
      final json = Map<String, dynamic>.from(baseJson)..remove('invoiceItems');
      json['invoice_items'] = [
        {'id': 'legacy-1', 'description': 'Legacy', 'amount': 999.0},
      ];
      final invoice = Invoice.fromJson(json);
      expect(invoice.items.length, 1);
      expect(invoice.items[0].id, 'legacy-1');
      expect(invoice.items[0].amount, 999.0);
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

    test('fromJson rejects absent currency instead of inventing KES', () {
      final json = Map<String, dynamic>.from(baseJson)..remove('currency');
      expect(() => Invoice.fromJson(json), throwsFormatException);
    });

    test('fromJson maps an explicit legacy null currency to KES', () {
      final json = Map<String, dynamic>.from(baseJson)..['currency'] = null;
      expect(Invoice.fromJson(json).currency, 'KES');
    });

    test('malformed Decimal strings are rejected instead of becoming zero', () {
      final json = Map<String, dynamic>.from(baseJson)
        ..['total_amount'] = 'not-money';

      expect(() => Invoice.fromJson(json), throwsFormatException);
    });

    test('fromJson rejects absent status instead of inventing a debt', () {
      final json = Map<String, dynamic>.from(baseJson)..remove('status');
      expect(() => Invoice.fromJson(json), throwsFormatException);
    });

    test('fromJson yields empty items list when invoiceItems absent', () {
      final json = Map<String, dynamic>.from(baseJson)..remove('invoiceItems');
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

    // R77 (defense-in-depth): the parent fee view must never overstate what is
    // owed. The backend `invoices.balance` column is a create-time DEFAULT that
    // payment paths never decrement, so the client computes the balance from the
    // maintained ledger (total_amount - amount_paid) and IGNORES the server
    // `balance` field entirely.
    test(
        'R77: computes balance from total - paid, ignoring stale server balance',
        () {
      final json = Map<String, dynamic>.from(baseJson)
        ..['total_amount'] = 15000.0
        ..['amount_paid'] = 6000.0
        // A stale, wrong server balance (e.g. the un-decremented DEFAULT).
        ..['balance'] = 15000.0;
      final invoice = Invoice.fromJson(json);
      expect(invoice.balance, 9000.0);
    });

    test(
        'R77: a fully-paid invoice reports a zero balance (not the full total)',
        () {
      final json = Map<String, dynamic>.from(baseJson)
        ..['total_amount'] = 15000.0
        ..['amount_paid'] = 15000.0
        // The stale server balance still claims the full total is owed.
        ..['balance'] = 15000.0;
      final invoice = Invoice.fromJson(json);
      expect(invoice.balance, 0.0);
    });

    test('R77: overpayment clamps the balance to 0, never negative', () {
      final json = Map<String, dynamic>.from(baseJson)
        ..['total_amount'] = 10000.0
        ..['amount_paid'] = 12000.0
        ..['balance'] = 10000.0;
      final invoice = Invoice.fromJson(json);
      expect(invoice.balance, 0.0);
    });

    test('R77: missing total is rejected instead of becoming a zero balance',
        () {
      final json = Map<String, dynamic>.from(baseJson)
        ..remove('total_amount')
        ..remove('amount_paid')
        ..['balance'] = 999.0;
      expect(() => Invoice.fromJson(json), throwsFormatException);
    });

    test(
        'R58: @db.Decimal money arriving as JSON STRINGS parses, does not crash',
        () {
      // Prisma/PostgREST serialize @db.Decimal columns as strings ("1500.00").
      // A bare `as num` cast used to throw a _TypeError, crashing the fee list.
      final json = Map<String, dynamic>.from(baseJson)
        ..['total_amount'] = '1500.00'
        ..['amount_paid'] = '500.50';
      final invoice = Invoice.fromJson(json);
      expect(invoice.totalAmount, 1500.0);
      expect(invoice.amountPaid, 500.5);
      expect(invoice.balance, 999.5);
    });
  });
}
