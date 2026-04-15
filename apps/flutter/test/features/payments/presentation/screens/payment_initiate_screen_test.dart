import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_initiate_screen.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Invoice _makeInvoice({
  double balance = 5000.0,
  String invoiceNumber = 'INV-001',
}) =>
    Invoice(
      id: 'inv-test',
      invoiceNumber: invoiceNumber,
      studentId: 'stu-1',
      totalAmount: balance,
      amountPaid: 0,
      balance: balance,
      status: 'pending',
      dueDate: DateTime(2025, 12, 31),
    );

Widget _buildScreen({
  required Invoice invoice,
  MpesaFlowState? initialState,
}) {
  return ProviderScope(
    overrides: [
      if (initialState != null)
        mpesaFlowProvider.overrideWith(() => _StubMpesaNotifier(initialState)),
    ],
    child: MaterialApp(
      home: PaymentInitiateScreen(invoice: invoice),
    ),
  );
}

class _StubMpesaNotifier extends MpesaFlowNotifier {
  final MpesaFlowState _initial;

  _StubMpesaNotifier(this._initial);

  @override
  MpesaFlowState build() => _initial;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('PaymentInitiateScreen — layout', () {
    testWidgets('renders without error', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.byType(PaymentInitiateScreen), findsOneWidget);
    });

    testWidgets('shows Pay via M-Pesa in AppBar title', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('Pay via M-Pesa'), findsOneWidget);
    });

    testWidgets('shows Amount to Pay label', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('Amount to Pay'), findsOneWidget);
    });

    testWidgets('shows invoice number', (tester) async {
      await tester.pumpWidget(
          _buildScreen(invoice: _makeInvoice(invoiceNumber: 'INV-2025-042')));
      expect(find.textContaining('INV-2025-042'), findsWidgets);
    });

    testWidgets('phone number field starts with 254 prefix', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      final field = find.byType(TextFormField);
      expect(field, findsOneWidget);
      final controller =
          (tester.widget<TextFormField>(field).controller as TextEditingController?)
              ?.text;
      expect(controller, '254');
    });

    testWidgets('contains M-Pesa Phone Number label', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('M-Pesa Phone Number'), findsOneWidget);
    });
  });

  group('PaymentInitiateScreen — form validation', () {
    testWidgets('pay button is enabled in idle state', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        initialState: const MpesaFlowState(status: MpesaFlowStatus.idle),
      ));

      final buttons = tester.widgetList<FilledButton>(find.byType(FilledButton));
      final payButton =
          buttons.firstWhere((b) => b.onPressed != null, orElse: () => buttons.first);
      expect(payButton.onPressed, isNotNull);
    });

    testWidgets('pay button is disabled while initiating', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        initialState:
            const MpesaFlowState(status: MpesaFlowStatus.initiating),
      ));

      final buttons = tester.widgetList<FilledButton>(find.byType(FilledButton));
      final disabledButton =
          buttons.firstWhere((b) => b.onPressed == null, orElse: () => buttons.first);
      expect(disabledButton.onPressed, isNull);
    });

    testWidgets('shows sending label while initiating', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        initialState:
            const MpesaFlowState(status: MpesaFlowStatus.initiating),
      ));
      expect(find.text('Sending to your phone...'), findsOneWidget);
    });

    testWidgets('shows error container when error in state', (tester) async {
      await tester.pumpWidget(_buildScreen(
        invoice: _makeInvoice(),
        initialState: const MpesaFlowState(
          status: MpesaFlowStatus.failed,
          error: 'Failed to initiate payment. Please try again.',
        ),
      ));

      expect(
        find.text('Failed to initiate payment. Please try again.'),
        findsOneWidget,
      );
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
    });

    testWidgets('validation rejects invalid phone number', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));

      // Clear pre-filled '254' and enter an invalid number
      await tester.enterText(find.byType(TextFormField), '07123');

      // Tap pay button
      await tester.tap(find.byType(FilledButton).first);
      await tester.pump();

      expect(
        find.text('Enter a valid Kenyan phone number (254XXXXXXXXX)'),
        findsOneWidget,
      );
    });

    testWidgets('shows M-Pesa prompt instruction text', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(
        find.textContaining('M-Pesa prompt'),
        findsOneWidget,
      );
    });

    testWidgets('phone field has phone keyboard type', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      // TextFormField delegates keyboard type to the inner EditableText
      final editableTexts = tester.widgetList<EditableText>(find.byType(EditableText));
      final phoneField = editableTexts.firstWhere(
        (e) => e.keyboardType == TextInputType.phone,
        orElse: () => editableTexts.first,
      );
      expect(phoneField.keyboardType, TextInputType.phone);
    });
  });

  group('PaymentInitiateScreen — amount display', () {
    testWidgets('formats KES amount in the card', (tester) async {
      await tester.pumpWidget(
          _buildScreen(invoice: _makeInvoice(balance: 12000.0)));
      // NumberFormat.currency(symbol: 'KES ') formats 12000 as 'KES 12,000'
      expect(find.textContaining('KES'), findsWidgets);
    });
  });
}
