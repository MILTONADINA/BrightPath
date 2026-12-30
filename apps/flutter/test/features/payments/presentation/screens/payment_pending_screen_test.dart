import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_pending_screen.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/domain/mpesa_payment_confirmation.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Invoice _makeInvoice({double balance = 5000.0}) => Invoice(
      id: 'inv-pending',
      invoiceNumber: 'INV-PENDING',
      studentId: 'stu-1',
      totalAmount: balance,
      amountPaid: 0,
      balance: balance,
      status: 'pending',
      dueDate: DateTime(2025, 12, 31),
    );

MpesaPaymentAttempt _attempt(Invoice invoice) => MpesaPaymentAttempt(
      invoice: invoice,
      paymentId: 'pay-pending',
      checkoutRequestId: 'ws_CO_test',
      requestedAmountMinor: 2000,
    );

class _StubMpesaNotifier extends MpesaFlowNotifier {
  final MpesaFlowState _initial;

  _StubMpesaNotifier(this._initial);

  @override
  MpesaFlowState build() => _initial;
}

Widget _buildScreen({
  required Invoice invoice,
  MpesaFlowState state = const MpesaFlowState(
    status: MpesaFlowStatus.waitingForCallback,
    checkoutRequestId: 'ws_CO_test',
  ),
}) {
  return ProviderScope(
    overrides: [
      mpesaFlowProvider.overrideWith(() => _StubMpesaNotifier(state)),
    ],
    child: MaterialApp(
      home: PaymentPendingScreen(attempt: _attempt(invoice)),
    ),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('PaymentPendingScreen — layout', () {
    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.byType(PaymentPendingScreen), findsOneWidget);
    });

    testWidgets('shows Processing Payment in AppBar', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('Processing Payment'), findsOneWidget);
    });

    testWidgets('AppBar has no back button (payment in progress)',
        (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.byType(BackButton), findsNothing);
      expect(find.byIcon(Icons.arrow_back), findsNothing);
    });

    testWidgets('shows Check your phone headline', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('Check your phone'), findsOneWidget);
    });

    testWidgets('shows M-Pesa PIN instruction', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.textContaining('M-Pesa prompt'), findsOneWidget);
    });

    testWidgets('shows phone_android icon', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.byIcon(Icons.phone_android), findsOneWidget);
    });

    testWidgets('shows LinearProgressIndicator while waiting', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
    });

    testWidgets('shows Waiting for confirmation text', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('Waiting for confirmation...'), findsOneWidget);
      expect(find.text('Payment Received!'), findsNothing);
      expect(find.textContaining('Received:'), findsNothing);
    });

    testWidgets('shows Check Status button in waitingForCallback state',
        (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('Check Status'), findsOneWidget);
    });
  });

  group('PaymentPendingScreen — state variations', () {
    testWidgets('unknown outcome renders pending, never failed',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(),
          state: const MpesaFlowState(
            status: MpesaFlowStatus.reconciliationPending,
            checkoutRequestId: 'ws_CO_test',
          ),
        ),
      );

      expect(find.text('Payment pending'), findsOneWidget);
      expect(find.textContaining('not a failure'), findsOneWidget);
      expect(find.text('Payment Failed'), findsNothing);
      expect(find.text('Check Status'), findsOneWidget);
    });

    testWidgets('Check Status button absent in idle state', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(),
          state: const MpesaFlowState(status: MpesaFlowStatus.idle),
        ),
      );
      expect(find.text('Check Status'), findsNothing);
    });

    testWidgets('Check Status button absent in initiating state',
        (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(),
          state: const MpesaFlowState(status: MpesaFlowStatus.initiating),
        ),
      );
      expect(find.text('Check Status'), findsNothing);
    });

    testWidgets('renders Scaffold correctly', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.byType(Scaffold), findsOneWidget);
    });
  });
}
