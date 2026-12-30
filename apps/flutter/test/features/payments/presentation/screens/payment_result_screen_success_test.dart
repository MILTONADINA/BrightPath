import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:brightpath/features/payments/presentation/money_format.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_result_screen.dart';

import 'payment_result_screen_test_helpers.dart';

void main() {
  group('PaymentResultScreen — success state', () {
    testWidgets(
        'partial payment shows actual received amount and recomputed balance',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(
            totalAmount: 5000,
            amountPaid: 2000,
            balance: 3000,
          ),
          success: true,
          confirmation: makeConfirmation(
            receivedAmountMinor: 200000,
            balanceMinor: 300000,
            receiptNumber: 'RCP-PARTIAL-2000',
          ),
          receiptNumber: 'RCP-PARTIAL-2000',
        ),
      );

      expect(
        find.text('Received: ${formatFeeMoneyScale2('KES', 200000)}'),
        findsOneWidget,
      );
      expect(
        find.text('Balance remaining: ${formatFeeMoneyScale2('KES', 300000)}'),
        findsOneWidget,
      );
    });

    testWidgets('renders a fractional post-M-Pesa ledger balance exactly',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(
            totalAmount: 100.50,
            amountPaid: 100,
            balance: 0.50,
          ),
          success: true,
          confirmation: makeConfirmation(
            receivedAmountMinor: 10000,
            balanceMinor: 50,
          ),
        ),
      );

      expect(find.text('Received: KES 100.00'), findsOneWidget);
      expect(find.text('Balance remaining: KES 0.50'), findsOneWidget);
      expect(find.text('Paid in full'), findsNothing);
    });

    testWidgets(
        'full payment shows exact receipt, zero balance, and paid in full',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(
            totalAmount: 5000,
            amountPaid: 5000,
            balance: 0,
          ),
          success: true,
          confirmation: makeConfirmation(
            receivedAmountMinor: 500000,
            balanceMinor: 0,
          ),
        ),
      );

      expect(
        find.text('Received: ${formatFeeMoneyScale2('KES', 500000)}'),
        findsOneWidget,
      );
      expect(
        find.text('Balance remaining: ${formatFeeMoneyScale2('KES', 0)}'),
        findsOneWidget,
      );
      expect(find.text('Paid in full'), findsOneWidget);
    });

    testWidgets(
        'missing authoritative confirmation stays pending with no claim',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
          attachDefaultConfirmation: false,
        ),
      );

      expect(find.text('Payment Pending'), findsOneWidget);
      expect(find.text('Confirmation pending'), findsOneWidget);
      expect(find.textContaining('Received:'), findsNothing);
      expect(find.textContaining('Balance remaining:'), findsNothing);
      expect(find.text('Payment Received!'), findsNothing);
    });

    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
          receiptNumber: 'RCP-2025-001',
        ),
      );
      expect(find.byType(PaymentResultScreen), findsOneWidget);
    });

    testWidgets('shows Payment Successful in AppBar', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
        ),
      );
      expect(find.text('Payment Successful'), findsOneWidget);
    });

    testWidgets('shows Payment Received headline', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
        ),
      );
      expect(find.text('Payment Received!'), findsOneWidget);
    });

    testWidgets('shows check_circle icon', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
        ),
      );
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
    });

    testWidgets('shows receipt number when provided', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
          receiptNumber: 'RCP-UNIQUE-999',
        ),
      );
      expect(find.text('Receipt: RCP-UNIQUE-999'), findsOneWidget);
    });

    testWidgets('shows invoice number in success view', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(invoiceNumber: 'INV-2025-777'),
          success: true,
          receiptNumber: 'RCP-001',
        ),
      );
      expect(find.text('Invoice: INV-2025-777'), findsOneWidget);
    });

    testWidgets('shows Back to Home button in success state', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
        ),
      );
      expect(find.text('Back to Home'), findsOneWidget);
    });

    testWidgets('does not show Try Again button in success state',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
        ),
      );
      expect(find.text('Try Again'), findsNothing);
    });

    testWidgets('does not show receipt row when receiptNumber is null',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: true,
          receiptNumber: null,
        ),
      );
      expect(find.textContaining('Receipt:'), findsNothing);
    });
  });
}
