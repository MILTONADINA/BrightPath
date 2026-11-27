import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/data/payment_api.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

import 'payment_api_test_helpers.dart';

FakeApiClient _invoiceApi({
  dynamic pending = const <dynamic>[],
  dynamic partial = const <dynamic>[],
  dynamic overdue = const <dynamic>[],
}) =>
    FakeApiClient(
      getHandler: (path, query) {
        if (query?['status'] != 'pending,partial,overdue') {
          return const <dynamic>[];
        }
        final supplied = [pending, partial, overdue]
            .where((value) => value is! List || value.isNotEmpty)
            .toList();
        if (supplied.length == 1 && supplied.single is! List) {
          return supplied.single;
        }
        return <dynamic>[
          for (final value in [pending, partial, overdue])
            if (value is List) ...value,
        ];
      },
    );

void main() {
  group('PaymentApi.getStudentInvoices', () {
    test('parses flat list response', () async {
      final fakeApi = _invoiceApi(
        pending: [invoiceJson(id: 'inv-1', status: 'pending')],
        overdue: [
          invoiceJson(id: 'inv-2', status: 'overdue', balance: 3000.0),
        ],
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');

      expect(invoices.length, 2);
      expect(invoices[0].id, 'inv-1');
      expect(invoices[1].id, 'inv-2');
    });

    test('parses wrapped { data: [...] } response', () async {
      final fakeApi = _invoiceApi(
        pending: {
          'data': [invoiceJson(id: 'inv-wrapped')],
        },
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');

      expect(invoices.length, 1);
      expect(invoices[0].id, 'inv-wrapped');
    });

    test('parses the stable backend page contract', () async {
      final fakeApi = _invoiceApi(
        pending: {
          'data': [invoiceJson(id: 'inv-page')],
          'meta': {
            'total': 1,
            'limit': 100,
            'generation': 'd41d8cd98f00b204e9800998ecf8427e',
            'hasMore': false,
            'nextCursor': null,
          },
        },
      );

      final invoices = await PaymentApi(fakeApi).getStudentInvoices('stu-1');

      expect(invoices.map((invoice) => invoice.id), ['inv-page']);
      expect(fakeApi.getCalls.single.queryParameters?['limit'], 100);
    });

    test('accepts exactly 100 invoices when metadata proves completeness',
        () async {
      final rows = List<dynamic>.generate(
        100,
        (index) => invoiceJson(id: 'complete-$index'),
      );
      final fakeApi = _invoiceApi(
        pending: {
          'data': rows,
          'meta': {
            'total': 100,
            'limit': 100,
            'generation': 'd41d8cd98f00b204e9800998ecf8427e',
            'hasMore': false,
            'nextCursor': null,
          },
        },
      );

      final invoices = await PaymentApi(fakeApi).getStudentInvoices('stu-1');

      expect(invoices, hasLength(100));
    });

    test('rejects a paged response that has an unseen continuation', () async {
      final fakeApi = _invoiceApi(
        pending: {
          'data': [invoiceJson(id: 'inv-page')],
          'meta': {
            'total': 2,
            'limit': 1,
            'generation': 'd41d8cd98f00b204e9800998ecf8427e',
            'hasMore': true,
            'nextCursor': 'opaque-next',
          },
        },
      );

      await expectLater(
        PaymentApi(fakeApi).getStudentInvoices('stu-1'),
        throwsA(isA<StateError>()),
      );
    });

    test('rejects page metadata whose total exceeds the returned rows',
        () async {
      final fakeApi = _invoiceApi(
        pending: {
          'data': [invoiceJson(id: 'inv-page')],
          'meta': {
            'total': 2,
            'limit': 100,
            'generation': 'd41d8cd98f00b204e9800998ecf8427e',
            'hasMore': false,
            'nextCursor': null,
          },
        },
      );

      await expectLater(
        PaymentApi(fakeApi).getStudentInvoices('stu-1'),
        throwsA(
          isA<StateError>().having(
            (error) => error.message,
            'message',
            contains('response is incomplete'),
          ),
        ),
      );
    });

    test('rejects page metadata without a valid snapshot generation',
        () async {
      final fakeApi = _invoiceApi(
        pending: {
          'data': [invoiceJson(id: 'inv-page')],
          'meta': {
            'total': 1,
            'limit': 100,
            'generation': 'not-a-generation',
            'hasMore': false,
            'nextCursor': null,
          },
        },
      );

      await expectLater(
        PaymentApi(fakeApi).getStudentInvoices('stu-1'),
        throwsFormatException,
      );
    });

    test('returns empty list when response is empty list', () async {
      final fakeApi = _invoiceApi();
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');
      expect(invoices, isEmpty);
    });

    test('rejects an unexpected response instead of reporting no fees',
        () async {
      final fakeApi = _invoiceApi(pending: 'unexpected');
      final api = PaymentApi(fakeApi);

      await expectLater(
        api.getStudentInvoices('stu-1'),
        throwsFormatException,
      );
    });

    test('returns Invoice objects with correct fields', () async {
      final fakeApi = _invoiceApi(
        overdue: [
          invoiceJson(
            id: 'inv-field-test',
            invoiceNumber: 'INV-2025-999',
            status: 'overdue',
            balance: 12500.0,
          ),
        ],
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');
      final inv = invoices.first;

      expect(inv, isA<Invoice>());
      expect(inv.invoiceNumber, 'INV-2025-999');
      expect(inv.status, 'overdue');
      expect(inv.balance, 12500.0);
    });

    test('excludes draft and settled invoices even when they have a balance',
        () async {
      final fakeApi = _invoiceApi(
        pending: [
          invoiceJson(id: 'draft', status: 'draft', balance: 4000),
          invoiceJson(id: 'paid', status: 'paid', balance: 4000),
          invoiceJson(id: 'pending', status: 'pending', balance: 4000),
        ],
      );

      final invoices = await PaymentApi(fakeApi).getStudentInvoices('stu-1');

      expect(invoices, isNotEmpty);
      expect(invoices.map((invoice) => invoice.id), ['pending']);
    });

    test(
        '[INV-TRUTH-004] server-side status filters keep settled rows from '
        'hiding older debt', () async {
      final fakeApi = FakeApiClient(
        getHandler: (path, query) {
          final status = query?['status'];
          if (status == null) {
            return List<dynamic>.generate(
              100,
              (index) => invoiceJson(id: 'paid-$index', status: 'paid'),
            );
          }
          if (status == 'pending,partial,overdue') {
            return [
              invoiceJson(
                id: 'older-overdue-debt',
                status: 'overdue',
                balance: 500,
              ),
            ];
          }
          return const <dynamic>[];
        },
      );

      final invoices = await PaymentApi(fakeApi).getStudentInvoices('stu-1');

      expect(invoices.map((invoice) => invoice.id), ['older-overdue-debt']);
      expect(
        fakeApi.getCalls.map((call) => call.queryParameters?['status']).toSet(),
        {'pending,partial,overdue'},
      );
      expect(
        fakeApi.getCalls.every(
          (call) => call.queryParameters?['studentId'] == 'stu-1',
        ),
        isTrue,
      );
    });

    test(
        '[INV-TRUTH-004] refuses a status response whose server cap makes '
        'completeness unknowable', () async {
      final fakeApi = _invoiceApi(
        pending: List<dynamic>.generate(
          100,
          (index) => invoiceJson(id: 'pending-$index'),
        ),
      );

      await expectLater(
        PaymentApi(fakeApi).getStudentInvoices('stu-1'),
        throwsA(
          isA<StateError>().having(
            (error) => error.message,
            'message',
            contains('complete response limit'),
          ),
        ),
      );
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
