import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_result_screen.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Invoice _makeInvoice({double balance = 5000.0, String invoiceNumber = 'INV-001'}) =>
    Invoice(
      id: 'inv-result',
      invoiceNumber: invoiceNumber,
      studentId: 'stu-1',
      totalAmount: balance,
      amountPaid: balance,
      balance: balance,
      status: 'paid',
      dueDate: DateTime(2025, 12, 31),
    );

class _StubMpesaNotifier extends MpesaFlowNotifier {
  @override
  MpesaFlowState build() => const MpesaFlowState();
}

Widget _buildScreen({
  required Invoice invoice,
  required bool success,
  String? receiptNumber,
  String? error,
}) {
  return ProviderScope(
    overrides: [
      mpesaFlowProvider.overrideWith(() => _StubMpesaNotifier()),
    ],
    child: MaterialApp(
      home: PaymentResultScreen(
        invoice: invoice,
        success: success,
        receiptNumber: receiptNumber,
        error: error,
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('PaymentResultScreen — success state', () {
    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
        receiptNumber: 'RCP-2025-001',
      ));
      expect(find.byType(PaymentResultScreen), findsOneWidget);
    });

    testWidgets('shows Payment Successful in AppBar', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
      ));
      expect(find.text('Payment Successful'), findsOneWidget);
    });

    testWidgets('shows Payment Received headline', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
      ));
      expect(find.text('Payment Received!'), findsOneWidget);
    });

    testWidgets('shows check_circle icon', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
      ));
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
    });

    testWidgets('shows receipt number when provided', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
        receiptNumber: 'RCP-UNIQUE-999',
      ));
      expect(find.text('Receipt: RCP-UNIQUE-999'), findsOneWidget);
    });

    testWidgets('shows invoice number in success view', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(invoiceNumber: 'INV-2025-777'),
        success: true,
        receiptNumber: 'RCP-001',
      ));
      expect(find.text('Invoice: INV-2025-777'), findsOneWidget);
    });

    testWidgets('shows Back to Home button in success state', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
      ));
      expect(find.text('Back to Home'), findsOneWidget);
    });

    testWidgets('does not show Try Again button in success state', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
      ));
      expect(find.text('Try Again'), findsNothing);
    });

    testWidgets('does not show receipt row when receiptNumber is null',
        (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: true,
        receiptNumber: null,
      ));
      expect(find.textContaining('Receipt:'), findsNothing);
    });
  });

  group('PaymentResultScreen — failure state', () {
    testWidgets('shows Payment Failed in AppBar', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
        error: 'Insufficient funds',
      ));
      // 'Payment Failed' appears in both AppBar title and the headline text
      expect(find.text('Payment Failed'), findsWidgets);
    });

    testWidgets('shows Payment Failed headline', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
      ));
      expect(find.text('Payment Failed'), findsWidgets);
    });

    testWidgets('shows cancel icon on failure', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
      ));
      expect(find.byIcon(Icons.cancel), findsOneWidget);
    });

    testWidgets('shows error message when provided', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
        error: 'Insufficient funds in M-Pesa wallet',
      ));
      expect(
        find.text('Insufficient funds in M-Pesa wallet'),
        findsOneWidget,
      );
    });

    testWidgets('shows default error message when error is null', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
        error: null,
      ));
      expect(
        find.text('The payment could not be completed. Please try again.'),
        findsOneWidget,
      );
    });

    testWidgets('shows Try Again button on failure', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
      ));
      expect(find.text('Try Again'), findsOneWidget);
    });

    testWidgets('shows Back to Home button on failure too', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
      ));
      expect(find.text('Back to Home'), findsOneWidget);
    });

    testWidgets('AppBar has no back button (automaticallyImplyLeading false)',
        (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        success: false,
      ));
      expect(find.byType(BackButton), findsNothing);
    });
  });
}
