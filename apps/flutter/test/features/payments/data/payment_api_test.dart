import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/payments/data/payment_api.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Fake ApiClient that records calls and returns canned responses
// ---------------------------------------------------------------------------

class _FakeApiClient extends ApiClient {
  final Map<String, dynamic> _getResponses;
  final Map<String, dynamic> _postResponses;

  _FakeApiClient({
    Map<String, dynamic> getResponses = const {},
    Map<String, dynamic> postResponses = const {},
  })  : _getResponses = getResponses,
        _postResponses = postResponses,
        super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final data = _getResponses[path];
    return Response<T>(
      data: data as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    final responseData = _postResponses[path];
    return Response<T>(
      data: responseData as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Map<String, dynamic> _invoiceJson({
  String id = 'inv-1',
  String invoiceNumber = 'INV-001',
  String status = 'pending',
  double balance = 5000.0,
}) =>
    {
      'id': id,
      'invoice_number': invoiceNumber,
      'student_id': 'stu-1',
      'total_amount': balance,
      'amount_paid': 0.0,
      'balance': balance,
      'status': status,
      'currency': 'KES',
      'due_date': '2025-06-30T00:00:00.000Z',
      'invoice_items': [],
    };

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('PaymentApi.getStudentInvoices', () {
    test('parses flat list response', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/financial/invoices': [
            _invoiceJson(id: 'inv-1', status: 'pending'),
            _invoiceJson(id: 'inv-2', status: 'overdue', balance: 3000.0),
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
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/financial/invoices': {
            'data': [_invoiceJson(id: 'inv-wrapped')],
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');

      expect(invoices.length, 1);
      expect(invoices[0].id, 'inv-wrapped');
    });

    test('returns empty list when response is empty list', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {'/financial/invoices': <dynamic>[]},
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');
      expect(invoices, isEmpty);
    });

    test('returns empty list when response is unexpected type', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {'/financial/invoices': 'unexpected'},
      );
      final api = PaymentApi(fakeApi);

      final invoices = await api.getStudentInvoices('stu-1');
      expect(invoices, isEmpty);
    });

    test('returns Invoice objects with correct fields', () async {
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/financial/invoices': [
            _invoiceJson(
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

  group('PaymentApi.initiateMpesaPayment', () {
    test('parses MpesaInitiateResponse with CheckoutRequestID key', () async {
      final fakeApi = _FakeApiClient(
        postResponses: {
          '/financial/mpesa/stk-push': {
            'CheckoutRequestID': 'ws_CO_abc123',
            'payment_id': 'pay-uuid-1',
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final result = await api.initiateMpesaPayment(
        invoiceId: 'inv-1',
        phoneNumber: '254712345678',
        amount: 5000.0,
      );

      expect(result, isA<MpesaInitiateResponse>());
      expect(result.checkoutRequestId, 'ws_CO_abc123');
      expect(result.paymentId, 'pay-uuid-1');
    });

    test('parses camelCase checkoutRequestId key', () async {
      final fakeApi = _FakeApiClient(
        postResponses: {
          '/financial/mpesa/stk-push': {
            'checkoutRequestId': 'ws_CO_camel',
            'id': 'pay-uuid-camel',
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final result = await api.initiateMpesaPayment(
        invoiceId: 'inv-2',
        phoneNumber: '254700000000',
        amount: 1000.0,
      );

      expect(result.checkoutRequestId, 'ws_CO_camel');
      expect(result.paymentId, 'pay-uuid-camel');
    });
  });

  group('PaymentApi.checkPaymentStatus', () {
    test('parses completed payment status', () async {
      final checkoutId = 'ws_CO_check123';
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/financial/mpesa/status/$checkoutId': {
            'id': 'pay-status-1',
            'status': 'completed',
            'receipt_number': 'RCP-20250415',
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final status = await api.checkPaymentStatus(checkoutId);

      expect(status, isA<PaymentStatus>());
      expect(status.status, 'completed');
      expect(status.receiptNumber, 'RCP-20250415');
    });

    test('parses failed payment status with failure reason', () async {
      const checkoutId = 'ws_CO_fail';
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/financial/mpesa/status/$checkoutId': {
            'id': 'pay-status-2',
            'status': 'failed',
            'metadata': {'failed_reason': 'Insufficient funds'},
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final status = await api.checkPaymentStatus(checkoutId);

      expect(status.status, 'failed');
      expect(status.failureReason, 'Insufficient funds');
    });

    test('parses pending payment status', () async {
      const checkoutId = 'ws_CO_pending';
      final fakeApi = _FakeApiClient(
        getResponses: {
          '/financial/mpesa/status/$checkoutId': {
            'id': 'pay-status-3',
            'status': 'pending',
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final status = await api.checkPaymentStatus(checkoutId);

      expect(status.status, 'pending');
      expect(status.receiptNumber, isNull);
      expect(status.failureReason, isNull);
    });
  });

  group('PaymentApi — direct construction', () {
    test('PaymentApi is constructable with ApiClient', () {
      final fakeApi = _FakeApiClient();
      final api = PaymentApi(fakeApi);
      expect(api, isA<PaymentApi>());
    });
  });
}
