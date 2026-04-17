import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/data/payment_api.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

import 'payment_api_test_helpers.dart';

void main() {
  group('PaymentApi.initiateMpesaPayment', () {
    test('parses MpesaInitiateResponse with CheckoutRequestID key', () async {
      final fakeApi = FakeApiClient(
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
      final fakeApi = FakeApiClient(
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
      final fakeApi = FakeApiClient(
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
      final fakeApi = FakeApiClient(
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
      final fakeApi = FakeApiClient(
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
}
