import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/data/payment_api.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

import 'payment_api_test_helpers.dart';

void main() {
  group('PaymentApi.initiateMpesaPayment', () {
    test('parses MpesaInitiateResponse with CheckoutRequestID key', () async {
      final fakeApi = FakeApiClient(
        postResponses: {
          '/finance/mpesa/initiate': {
            'CheckoutRequestID': 'ws_CO_abc123',
            'payment_id': 'pay-uuid-1',
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final result = await api.initiateMpesaPayment(
        invoiceId: 'inv-1',
        phoneNumber: '254712345678',
        amount: 5000,
      );

      expect(result, isA<MpesaInitiateResponse>());
      expect(result.checkoutRequestId, 'ws_CO_abc123');
      expect(result.paymentId, 'pay-uuid-1');
    });

    test('parses camelCase checkoutRequestId key', () async {
      final fakeApi = FakeApiClient(
        postResponses: {
          '/finance/mpesa/initiate': {
            'checkoutRequestId': 'ws_CO_camel',
            'id': 'pay-uuid-camel',
          },
        },
      );
      final api = PaymentApi(fakeApi);

      final result = await api.initiateMpesaPayment(
        invoiceId: 'inv-2',
        phoneNumber: '254700000000',
        amount: 1000,
      );

      expect(result.checkoutRequestId, 'ws_CO_camel');
      expect(result.paymentId, 'pay-uuid-camel');
    });
  });

  group('PaymentApi.checkPaymentStatus', () {
    test('parses completed payment status', () async {
      const checkoutId = 'ws_CO_check123';
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/mpesa/status/$checkoutId': {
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
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/mpesa/status/$checkoutId': {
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
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/mpesa/status/$checkoutId': {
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

  group('PaymentApi.getMpesaConfirmation', () {
    test('parses exact Decimal strings for received 2000 and balance 3000',
        () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': [
              {
                'id': 'pay-partial',
                'invoice_id': 'inv-partial',
                'status': 'completed',
                'amount': '2000.00',
                'currency': 'KES',
                'receipt_number': 'RCP-PARTIAL-2000',
              },
            ],
          },
          '/financial/invoices/inv-partial': {
            'data': {
              'id': 'inv-partial',
              'invoice_number': 'INV-5000',
              'total_amount': '5000.00',
              'amount_paid': '2000.00',
              // Deliberately stale: confirmation must recompute 5000 - 2000.
              'balance': '5000.00',
              'currency': 'KES',
            },
          },
        },
      );

      final result = await PaymentApi(fakeApi).getMpesaConfirmation(
        paymentId: 'pay-partial',
        invoiceId: 'inv-partial',
      );

      expect(result, isNotNull);
      expect(result!.receivedAmountMinor, 200000);
      expect(result.balanceMinor, 300000);
      expect(result.receiptNumber, 'RCP-PARTIAL-2000');
      expect(result.paidInFull, isFalse);
    });

    test('keeps fractional KES invoice balance after a whole-KES payment',
        () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': [
              {
                'id': 'pay-fractional-ledger',
                'invoice_id': 'inv-fractional-ledger',
                'status': 'completed',
                'amount': '100.00',
                'currency': 'KES',
              },
            ],
          },
          '/financial/invoices/inv-fractional-ledger': {
            'data': {
              'id': 'inv-fractional-ledger',
              'invoice_number': 'INV-100-50',
              'total_amount': '100.50',
              'amount_paid': '100.00',
              'currency': 'KES',
            },
          },
        },
      );

      final result = await PaymentApi(fakeApi).getMpesaConfirmation(
        paymentId: 'pay-fractional-ledger',
        invoiceId: 'inv-fractional-ledger',
      );

      expect(result, isNotNull);
      expect(result!.receivedAmountMinor, 10000);
      expect(result.balanceMinor, 50);
      expect(result.paidInFull, isFalse);
    });

    test('rejects a fractional Daraja payment amount', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': [
              {
                'id': 'pay-fractional-provider',
                'invoice_id': 'inv-fractional-provider',
                'status': 'completed',
                'amount': '100.50',
                'currency': 'KES',
              },
            ],
          },
          '/financial/invoices/inv-fractional-provider': {
            'data': {
              'id': 'inv-fractional-provider',
              'invoice_number': 'INV-200',
              'total_amount': '200.00',
              'amount_paid': '100.50',
              'currency': 'KES',
            },
          },
        },
      );

      final result = await PaymentApi(fakeApi).getMpesaConfirmation(
        paymentId: 'pay-fractional-provider',
        invoiceId: 'inv-fractional-provider',
      );

      expect(result, isNull);
    });

    test('returns null unless the exact payment is completed', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': [
              {
                'id': 'pay-pending',
                'invoice_id': 'inv-pending',
                'status': 'pending',
                'amount': '2000.00',
                'currency': 'KES',
              },
            ],
          },
          '/financial/invoices/inv-pending': {
            'data': {
              'id': 'inv-pending',
              'invoice_number': 'INV-PENDING',
              'total_amount': '5000.00',
              'amount_paid': '0.00',
              'currency': 'KES',
            },
          },
        },
      );

      final result = await PaymentApi(fakeApi).getMpesaConfirmation(
        paymentId: 'pay-pending',
        invoiceId: 'inv-pending',
      );

      expect(result, isNull);
    });

    test('rejects a malformed payment-list success body', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': {'id': 'not-a-list'},
          },
          '/financial/invoices/inv-malformed': {
            'data': <String, dynamic>{},
          },
        },
      );

      await expectLater(
        PaymentApi(fakeApi).getMpesaConfirmation(
          paymentId: 'pay-malformed',
          invoiceId: 'inv-malformed',
        ),
        throwsFormatException,
      );
    });

    test('rejects a malformed row in the payment list', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': [
              {'id': 'well-shaped'},
              'not-an-object',
            ],
          },
          '/financial/invoices/inv-malformed-row': {
            'data': <String, dynamic>{},
          },
        },
      );

      await expectLater(
        PaymentApi(fakeApi).getMpesaConfirmation(
          paymentId: 'pay-malformed-row',
          invoiceId: 'inv-malformed-row',
        ),
        throwsFormatException,
      );
    });

    test('[INV-TRUTH-004] capped payment lookup cannot prove absence',
        () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': [
              for (var index = 0; index < 500; index++) {'id': 'pay-$index'},
            ],
          },
          '/financial/invoices/inv-hidden': {'data': <String, dynamic>{}},
        },
      );

      await expectLater(
        PaymentApi(fakeApi).getMpesaConfirmation(
          paymentId: 'pay-hidden-after-cap',
          invoiceId: 'inv-hidden',
        ),
        throwsStateError,
      );
    });

    test(
        '[INV-SEC-003 preservation] cap-sized lookup still proves exact '
        'payment presence', () async {
      final fakeApi = FakeApiClient(
        getResponses: {
          '/finance/payments/by-invoices': {
            'data': [
              for (var index = 0; index < 499; index++) {'id': 'pay-$index'},
              {
                'id': 'pay-target',
                'invoice_id': 'inv-target',
                'status': 'completed',
                'amount': '125.00',
                'currency': 'KES',
              },
            ],
          },
          '/financial/invoices/inv-target': {
            'data': {
              'id': 'inv-target',
              'invoice_number': 'INV-TARGET',
              'total_amount': '500.00',
              'amount_paid': '125.00',
              'currency': 'KES',
            },
          },
        },
      );

      final result = await PaymentApi(fakeApi).getMpesaConfirmation(
        paymentId: 'pay-target',
        invoiceId: 'inv-target',
      );

      expect(result, isNotNull);
      expect(result!.receivedAmountMinor, 12500);
      expect(result.balanceMinor, 37500);
    });
  });
}
