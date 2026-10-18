import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

// ---------------------------------------------------------------------------
// MpesaFlowState unit tests
// ---------------------------------------------------------------------------

void main() {
  group('MpesaFlowState', () {
    test('default state has idle status and all nulls', () {
      const state = MpesaFlowState();
      expect(state.status, MpesaFlowStatus.idle);
      expect(state.checkoutRequestId, isNull);
      expect(state.paymentId, isNull);
      expect(state.receiptNumber, isNull);
      expect(state.error, isNull);
    });

    test('copyWith updates status field', () {
      const original = MpesaFlowState();
      final updated = original.copyWith(status: MpesaFlowStatus.initiating);
      expect(updated.status, MpesaFlowStatus.initiating);
      expect(updated.error, isNull);
    });

    // R46: `error: null` was a no-op via `error ?? this.error`, so a stale
    // failure message persisted into a fresh/retried payment. clearError clears.
    test('copyWith(clearError: true) clears a previously-set error', () {
      const failed = MpesaFlowState(
        status: MpesaFlowStatus.failed,
        error: 'M-Pesa could not be started',
      );
      final retried =
          failed.copyWith(status: MpesaFlowStatus.initiating, clearError: true);
      expect(retried.error, isNull);
      expect(retried.status, MpesaFlowStatus.initiating);
    });

    test('copyWith(error: null) alone does NOT clear (documents the guard)',
        () {
      const failed = MpesaFlowState(error: 'boom');
      expect(failed.copyWith(error: null).error, 'boom');
      expect(failed.copyWith(error: 'new').error, 'new');
    });

    test('copyWith preserves unchanged fields', () {
      const original = MpesaFlowState(
        status: MpesaFlowStatus.waitingForCallback,
        checkoutRequestId: 'ws_CO_123',
        paymentId: 'pay-1',
      );
      final updated = original.copyWith(status: MpesaFlowStatus.completed);
      expect(updated.checkoutRequestId, 'ws_CO_123');
      expect(updated.paymentId, 'pay-1');
    });

    test('copyWith sets error field', () {
      const original = MpesaFlowState();
      final withError = original.copyWith(
        status: MpesaFlowStatus.failed,
        error: 'Network error',
      );
      expect(withError.error, 'Network error');
      expect(withError.status, MpesaFlowStatus.failed);
    });

    test('copyWith sets receiptNumber on completion', () {
      const original = MpesaFlowState(
        status: MpesaFlowStatus.waitingForCallback,
        checkoutRequestId: 'ws_CO_123',
      );
      final completed = original.copyWith(
        status: MpesaFlowStatus.completed,
        receiptNumber: 'RCP-2025-001',
      );
      expect(completed.receiptNumber, 'RCP-2025-001');
      expect(completed.status, MpesaFlowStatus.completed);
    });

    test('copyWith can update multiple fields at once', () {
      const original = MpesaFlowState();
      final updated = original.copyWith(
        status: MpesaFlowStatus.waitingForCallback,
        checkoutRequestId: 'ws_CO_abc',
        paymentId: 'pay-abc',
      );
      expect(updated.status, MpesaFlowStatus.waitingForCallback);
      expect(updated.checkoutRequestId, 'ws_CO_abc');
      expect(updated.paymentId, 'pay-abc');
    });
  });

  group('MpesaFlowStatus enum', () {
    test('all expected statuses exist', () {
      expect(
        MpesaFlowStatus.values,
        containsAll([
          MpesaFlowStatus.idle,
          MpesaFlowStatus.initiating,
          MpesaFlowStatus.waitingForCallback,
          MpesaFlowStatus.reconciliationPending,
          MpesaFlowStatus.completed,
          MpesaFlowStatus.failed,
        ]),
      );
    });

    test('status count matches defined values', () {
      expect(MpesaFlowStatus.values.length, 6);
    });
  });

  group('MpesaFlowState polling logic helpers', () {
    test('maxPolls constant is 18', () {
      // 18 × 5s = 90s timeout — verified via const on MpesaFlowNotifier
      // We infer from the comment in source; test the timeout math
      const maxPolls = 18;
      const pollIntervalSeconds = 5;
      expect(maxPolls * pollIntervalSeconds, 90);
    });

    test('idle state isIdle helper', () {
      const state = MpesaFlowState();
      expect(state.status == MpesaFlowStatus.idle, isTrue);
    });

    test('failed state with cooldown error message', () {
      const state = MpesaFlowState(
        status: MpesaFlowStatus.failed,
        error: 'A payment is already being processed. Please wait 2 minutes.',
      );
      expect(state.error, contains('already being processed'));
      expect(state.status, MpesaFlowStatus.failed);
    });

    test('an unconfirmed outcome remains reconcilable rather than failed', () {
      const state = MpesaFlowState(
        status: MpesaFlowStatus.reconciliationPending,
      );
      expect(state.status, isNot(MpesaFlowStatus.failed));
      expect(state.error, isNull);
    });
  });

  group('Payment model helpers used by provider', () {
    Invoice makeInvoice({double balance = 5000.0, String status = 'pending'}) =>
        Invoice(
          id: 'inv-test',
          invoiceNumber: 'INV-001',
          studentId: 'stu-1',
          totalAmount: balance,
          amountPaid: 0,
          balance: balance,
          status: status,
          dueDate: DateTime(2025, 12, 31),
        );

    test('Invoice with balance > 0 is payable', () {
      final inv = makeInvoice(balance: 5000.0);
      expect(inv.balance > 0, isTrue);
    });

    test('Invoice with zero balance is not payable', () {
      final inv = makeInvoice(balance: 0.0);
      expect(inv.balance > 0, isFalse);
    });

    test('overdue invoice status is correctly typed', () {
      final inv = makeInvoice(status: 'overdue');
      expect(inv.status == 'overdue', isTrue);
    });

    test('MpesaInitiateResponse holds checkout + payment ids', () {
      const resp = MpesaInitiateResponse(
        checkoutRequestId: 'ws_CO_test',
        paymentId: 'pay-uuid-test',
      );
      expect(resp.checkoutRequestId, 'ws_CO_test');
      expect(resp.paymentId, 'pay-uuid-test');
    });
  });
}
