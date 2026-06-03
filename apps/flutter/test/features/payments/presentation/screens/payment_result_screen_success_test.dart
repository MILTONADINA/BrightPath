import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_result_screen.dart';

import 'payment_result_screen_test_helpers.dart';

void main() {
  group('PaymentResultScreen — success state', () {
    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
        receiptNumber: 'RCP-2025-001',
      ),);
      expect(find.byType(PaymentResultScreen), findsOneWidget);
    });

    testWidgets('shows Payment Successful in AppBar', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
      ),);
      expect(find.text('Payment Successful'), findsOneWidget);
    });

    testWidgets('shows Payment Received headline', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
      ),);
      expect(find.text('Payment Received!'), findsOneWidget);
    });

    testWidgets('shows check_circle icon', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
      ),);
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
    });

    testWidgets('shows receipt number when provided', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
        receiptNumber: 'RCP-UNIQUE-999',
      ),);
      expect(find.text('Receipt: RCP-UNIQUE-999'), findsOneWidget);
    });

    testWidgets('shows invoice number in success view', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(invoiceNumber: 'INV-2025-777'),
        success: true,
        receiptNumber: 'RCP-001',
      ),);
      expect(find.text('Invoice: INV-2025-777'), findsOneWidget);
    });

    testWidgets('shows Back to Home button in success state', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
      ),);
      expect(find.text('Back to Home'), findsOneWidget);
    });

    testWidgets('does not show Try Again button in success state', (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
      ),);
      expect(find.text('Try Again'), findsNothing);
    });

    testWidgets('does not show receipt row when receiptNumber is null',
        (tester) async {
      await tester.pumpWidget(buildScreen(
        invoice: makeInvoice(),
        success: true,
        receiptNumber: null,
      ),);
      expect(find.textContaining('Receipt:'), findsNothing);
    });
  });
}
