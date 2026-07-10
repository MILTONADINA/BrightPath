import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

void main() {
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

    test('fromJson parses status and defaults it to pending', () {
      expect(
        MpesaInitiateResponse.fromJson(
          {'CheckoutRequestID': 'ws_CO_1', 'paymentId': 'p1'},
        ).status,
        'pending',
      );
      expect(
        MpesaInitiateResponse.fromJson(
          {'CheckoutRequestID': 'ws_CO_1', 'paymentId': 'p1', 'status': 'pending'},
        ).isFailed,
        isFalse,
      );
    });

    test(
        'fromJson flags the backend "could not start" shape as failed '
        '(status failed, empty ids)', () {
      // POST /finance/mpesa/initiate answers HTTP 200 with this body when the
      // tenant has no M-Pesa gateway / the amount is invalid — no STK prompt
      // was ever raised, so the flow must NOT enter the poll loop.
      final resp = MpesaInitiateResponse.fromJson(
        {'paymentId': '', 'checkoutRequestId': '', 'status': 'failed'},
      );
      expect(resp.status, 'failed');
      expect(resp.isFailed, isTrue);
    });

    test('an empty checkoutRequestId is failed even without a status', () {
      // Defensive: with no checkout id the status poll URL can never resolve.
      final resp = MpesaInitiateResponse.fromJson({'paymentId': 'p1'});
      expect(resp.isFailed, isTrue);
    });
  });
}
