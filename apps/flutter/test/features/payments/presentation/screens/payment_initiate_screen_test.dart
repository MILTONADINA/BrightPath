import 'package:material_ui/material_ui.dart';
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
  _StubMpesaNotifier? notifier,
}) {
  return ProviderScope(
    overrides: [
      if (initialState != null || notifier != null)
        mpesaFlowProvider.overrideWith(
          () => notifier ?? _StubMpesaNotifier(initialState!),
        ),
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

  int? initiatedAmount;
  String? initiatedPhone;

  @override
  Future<void> initiate({
    required String invoiceId,
    required String phoneNumber,
    required int amount,
  }) async {
    initiatedAmount = amount;
    initiatedPhone = phoneNumber;
  }
}

Finder _fieldWithLabel(String label) => find.ancestor(
      of: find.text(label),
      matching: find.byType(TextFormField),
    );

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
        _buildScreen(invoice: _makeInvoice(invoiceNumber: 'INV-2025-042')),
      );
      expect(find.textContaining('INV-2025-042'), findsWidgets);
    });

    testWidgets('phone number field starts with 254 prefix', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      final field = _fieldWithLabel('M-Pesa Phone Number');
      expect(field, findsOneWidget);
      final controller = (tester.widget<TextFormField>(field).controller)?.text;
      expect(controller, '254');
    });

    testWidgets('contains M-Pesa Phone Number label', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(find.text('M-Pesa Phone Number'), findsOneWidget);
    });

    testWidgets('small Android viewport stays scrollable above the keyboard',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 480));
      tester.view.viewInsets = const FakeViewPadding(bottom: 240);
      addTearDown(() {
        tester.binding.setSurfaceSize(null);
        tester.view.resetViewInsets();
      });

      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));
      expect(tester.takeException(), isNull);

      final payButton = find.byType(FilledButton);
      await tester.scrollUntilVisible(
        payButton,
        160,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pump();

      expect(payButton.hitTestable(), findsOneWidget);
      expect(find.textContaining('via M-Pesa'), findsWidgets);
      expect(tester.takeException(), isNull);
    });

    testWidgets('amount summary remains initially reachable', (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 480));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));

      expect(find.text('Amount to Pay').hitTestable(), findsOneWidget);
      expect(
          find.textContaining('You will receive').hitTestable(), findsNothing,);
      expect(tester.takeException(), isNull);
    });
  });

  group('PaymentInitiateScreen — form validation', () {
    testWidgets('pay button is enabled in idle state', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(),
          initialState: const MpesaFlowState(status: MpesaFlowStatus.idle),
        ),
      );

      final buttons =
          tester.widgetList<FilledButton>(find.byType(FilledButton));
      final payButton = buttons.firstWhere((b) => b.onPressed != null,
          orElse: () => buttons.first,);
      expect(payButton.onPressed, isNotNull);
    });

    testWidgets('pay button is disabled while initiating', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(),
          initialState:
              const MpesaFlowState(status: MpesaFlowStatus.initiating),
        ),
      );

      final buttons =
          tester.widgetList<FilledButton>(find.byType(FilledButton));
      final disabledButton = buttons.firstWhere((b) => b.onPressed == null,
          orElse: () => buttons.first,);
      expect(disabledButton.onPressed, isNull);
    });

    testWidgets('shows sending label while initiating', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(),
          initialState:
              const MpesaFlowState(status: MpesaFlowStatus.initiating),
        ),
      );
      expect(find.text('Sending to your phone...'), findsOneWidget);
    });

    testWidgets('shows error container when error in state', (tester) async {
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(),
          initialState: const MpesaFlowState(
            status: MpesaFlowStatus.failed,
            error: 'Failed to initiate payment. Please try again.',
          ),
        ),
      );

      expect(
        find.text('The payment could not be completed. Please try again.'),
        findsOneWidget,
      );
      expect(
        find.text('Failed to initiate payment. Please try again.'),
        findsNothing,
      );
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
    });

    testWidgets('validation rejects invalid phone number', (tester) async {
      await tester.pumpWidget(_buildScreen(invoice: _makeInvoice()));

      // Clear pre-filled '254' and enter an invalid number
      await tester.enterText(_fieldWithLabel('M-Pesa Phone Number'), '07123');

      // Tap pay button
      await tester.tap(find.byType(FilledButton).first);
      await tester.pump();

      expect(
        find.text('Enter a valid Kenyan phone number (254XXXXXXXXX)'),
        findsOneWidget,
      );
    });

    testWidgets('normalizes a national number before calling Daraja',
        (tester) async {
      final notifier = _StubMpesaNotifier(const MpesaFlowState());
      await tester.pumpWidget(
        _buildScreen(invoice: _makeInvoice(), notifier: notifier),
      );
      await tester.enterText(
        _fieldWithLabel('M-Pesa Phone Number'),
        '0712 345 678',
      );

      await tester.tap(find.byType(FilledButton).first);
      await tester.pump();

      expect(notifier.initiatedPhone, '254712345678');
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
      final editableTexts =
          tester.widgetList<EditableText>(find.byType(EditableText));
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
        _buildScreen(invoice: _makeInvoice(balance: 12000.0)),
      );
      // NumberFormat.currency(symbol: 'KES ') formats 12000 as 'KES 12,000'
      expect(find.textContaining('KES'), findsWidgets);
    });

    testWidgets('fractional balance defaults to a valid whole-shilling payment',
        (tester) async {
      final notifier = _StubMpesaNotifier(
        const MpesaFlowState(status: MpesaFlowStatus.idle),
      );
      await tester.pumpWidget(
        _buildScreen(
          invoice: _makeInvoice(balance: 100.50),
          notifier: notifier,
        ),
      );

      expect(find.textContaining('100.50'), findsWidgets);
      await tester.enterText(
        _fieldWithLabel('M-Pesa Phone Number'),
        '254712345678',
      );
      await tester.tap(find.byType(FilledButton).first);
      await tester.pump();

      expect(notifier.initiatedAmount, 100);
    });

    testWidgets('rejects fractional or over-balance M-Pesa amounts',
        (tester) async {
      final notifier = _StubMpesaNotifier(
        const MpesaFlowState(status: MpesaFlowStatus.idle),
      );
      await tester.pumpWidget(
        _buildScreen(
            invoice: _makeInvoice(balance: 100.50), notifier: notifier,),
      );

      await tester.enterText(_fieldWithLabel('Whole KES amount'), '100.5');
      await tester.tap(find.byType(FilledButton).first);
      await tester.pump();
      expect(
          find.text('M-Pesa accepts whole KES amounts only.'), findsOneWidget,);
      expect(notifier.initiatedAmount, isNull);

      await tester.enterText(_fieldWithLabel('Whole KES amount'), '101');
      await tester.tap(find.byType(FilledButton).first);
      await tester.pump();
      expect(
        find.text('Amount cannot exceed the outstanding balance.'),
        findsOneWidget,
      );
      expect(notifier.initiatedAmount, isNull);
    });
  });
}
