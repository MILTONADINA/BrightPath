import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/data/payment_api.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

import 'payment_api_test_helpers.dart';

void main() {
  group('PaymentApi.getStudentInvoices', () {
    test('parses flat list response', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/financial/invoices': [
            invoiceJson(id: 'inv-1', status: 'pending'),
            invoiceJson(id: 'inv-2', status: 'overdue', balance: 3000.0),
          ],
        },
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');

      expect(invoices.length, 2);
      expect(invoices[0].id, 'inv-1');
      expect(invoices[1].id, 'inv-2');
    });

    test('parses wrapped { data: [...] } response', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/financial/invoices': {
            'data': [invoiceJson(id: 'inv-wrapped')],
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');

      expect(invoices.length, 1);
      expect(invoices[0].id, 'inv-wrapped');
    });

    test('returns empty list when response is empty list', () async {
      final fakeApi = FakeApiClient(
        getResponses: {'/financial/invoices': <dynamic>[]},
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');
      expect(invoices, isEmpty);
    });

    test('returns empty list when response is unexpected type', () async {
      final fakeApi = FakeApiClient(
        getResponses: {'/financial/invoices': 'unexpected'},
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');
      expect(invoices, isEmpty);
    });

    test('returns Invoice objects with correct fields', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/financial/invoices': [
            invoiceJson(
              id: 'inv-field-test',
              invoiceNumber: 'INV-2025-999',
              status: 'overdue',
              balance: 12500.0,
            ),
          ],
        },
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');
      final inv = invoices.first;

      expect(inv, isA<Invoice>());
      expect(inv.invoiceNumber, 'INV-2025-999');
      expect(inv.status, 'overdue');
      expect(inv.balance, 12500.0);
    });
  });

  group('PaymentApi — direct construction', () {
    test('PaymentApi is constructable with ApiClient', () {
      final fakeApi = FakeApiClient();
      final api = PaymentApi(fakeApi);
      expect(api, isA<PaymentApi>());
    });
  });
}
