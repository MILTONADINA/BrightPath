import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/payments/presentation/screens/fee_balance_screen.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';

/// A profile that admits payment settlement online only (feature 27 FR-004).
const _settlementAdmitted = NativeOfflineBoundary(
  profileId: 'TEST_SETTLEMENT_ONLINE',
  operations: [
    NativeAdmittedOperation(
      catalogueOperationId: paymentSettlementOperationId,
      offline: false,
      effectfulProvider: true,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

Invoice _makeInvoice({
  String id = 'inv-1',
  String invoiceNumber = 'INV-001',
  double balance = 5000.0,
  String status = 'pending',
  String currency = 'KES',
  List<InvoiceItem> items = const [],
}) =>
    Invoice(
      id: id,
      invoiceNumber: invoiceNumber,
      studentId: 'stu-1',
      totalAmount: balance,
      amountPaid: 0,
      balance: balance,
      status: status,
      currency: currency,
      dueDate: DateTime(2025, 12, 31),
      items: items,
    );

/// Build the screen with a family override that resolves to [invoices].
Widget _buildWithData(List<Invoice> invoices,
    {String studentName = 'Amina Osei',
    NativeOfflineBoundary boundary = _settlementAdmitted,}) {
  return ProviderScope(
    overrides: [
      studentInvoicesProvider.overrideWith((ref, id) async => invoices),
      nativeOfflineBoundaryProvider.overrideWithValue(boundary),
    ],
    child: MaterialApp(
      home: FeeBalanceScreen(studentId: 'stu-1', studentName: studentName),
    ),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

void main() {
  group('FeeBalanceScreen — loading state', () {
    testWidgets('shows CircularProgressIndicator while loading',
        (tester) async {
      final never = Completer<List<Invoice>>();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            studentInvoicesProvider.overrideWith((ref, id) => never.future),
          ],
          child: const MaterialApp(
            home: FeeBalanceScreen(
              studentId: 'stu-1',
              studentName: 'Amina Osei',
            ),
          ),
        ),
      );
      await tester.pump();
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      never.complete([]);
    });
  });

  group('FeeBalanceScreen — error state', () {
    testWidgets('shows error text and Retry button on failure', (tester) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            studentInvoicesProvider.overrideWith(
              (ref, id) => Future.error(Exception('Network error')),
            ),
          ],
          child: const MaterialApp(
            home: FeeBalanceScreen(
              studentId: 'stu-1',
              studentName: 'Amina Osei',
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Failed to load fees'), findsOneWidget);
      expect(find.text('Retry'), findsOneWidget);
    });
  });

  group('FeeBalanceScreen — empty state', () {
    testWidgets('shows no outstanding fees message when empty', (tester) async {
      await tester.pumpWidget(_buildWithData([]));
      await tester.pumpAndSettle();

      expect(find.text('No outstanding fees'), findsOneWidget);
      expect(find.byIcon(Icons.check_circle_outline), findsOneWidget);
    });
  });

  group('FeeBalanceScreen — data state', () {
    testWidgets('shows student name in AppBar', (tester) async {
      await tester.pumpWidget(_buildWithData([], studentName: 'Amina Osei'));
      await tester.pumpAndSettle();
      expect(find.text('Amina Osei — Fees'), findsOneWidget);
    });

    testWidgets('shows Total Outstanding header when invoices present',
        (tester) async {
      final invoices = [
        _makeInvoice(balance: 5000.0),
        _makeInvoice(id: 'inv-2', invoiceNumber: 'INV-002', balance: 3000.0),
      ];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      expect(find.text('Total Outstanding'), findsOneWidget);
    });

    testWidgets(
        'FR-004: the pay entry is absent when the profile does not admit settlement',
        (tester) async {
      await tester.pumpWidget(_buildWithData(
        [_makeInvoice()],
        boundary: NativeOfflineBoundary.firstSchoolPortalV1,
      ),);
      await tester.pumpAndSettle();

      expect(find.text('INV-001'), findsOneWidget);
      expect(find.text('Pay via M-Pesa'), findsNothing);
      expect(find.byType(FilledButton), findsNothing);
    });

    testWidgets('displays invoice number for each invoice', (tester) async {
      final invoices = [
        _makeInvoice(id: 'inv-1', invoiceNumber: 'INV-2025-001'),
        _makeInvoice(id: 'inv-2', invoiceNumber: 'INV-2025-002', balance: 2000),
      ];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      expect(find.text('INV-2025-001'), findsOneWidget);
      expect(find.text('INV-2025-002'), findsOneWidget);
    });

    testWidgets('shows Pay via M-Pesa button for each payable invoice',
        (tester) async {
      final invoices = [
        _makeInvoice(balance: 5000.0),
        _makeInvoice(id: 'inv-2', invoiceNumber: 'INV-002', balance: 3000.0),
      ];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      expect(find.text('Pay via M-Pesa'), findsNWidgets(2));
    });

    testWidgets('Pay via M-Pesa button is disabled when balance is zero',
        (tester) async {
      final invoices = [_makeInvoice(balance: 0.0, status: 'paid')];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      // Balance == 0 → onPressed == null
      final buttons = tester
          .widgetList<FilledButton>(find.byType(FilledButton))
          .where((b) => b.onPressed == null)
          .toList();
      expect(buttons, isNotEmpty);
    });

    testWidgets('M-Pesa is disabled for draft and non-KES invoices',
        (tester) async {
      final invoices = [
        _makeInvoice(status: 'draft'),
        _makeInvoice(id: 'foreign', currency: 'GHS'),
      ];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      final buttons =
          tester.widgetList<FilledButton>(find.byType(FilledButton));
      expect(buttons, isNotEmpty);
      expect(buttons.every((button) => button.onPressed == null), isTrue);
    });

    testWidgets('overdue invoice shows OVERDUE chip', (tester) async {
      final invoices = [_makeInvoice(status: 'overdue', balance: 8000.0)];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      expect(find.text('OVERDUE'), findsOneWidget);
    });

    testWidgets('renders invoice items as rows in card', (tester) async {
      final invoices = [
        _makeInvoice(
          balance: 15000.0,
          items: [
            const InvoiceItem(
                id: 'i1', description: 'Tuition Fee', amount: 12000,),
            const InvoiceItem(id: 'i2', description: 'Transport', amount: 3000),
          ],
        ),
      ];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      expect(find.text('Tuition Fee'), findsOneWidget);
      expect(find.text('Transport'), findsOneWidget);
    });

    testWidgets('keeps a long fee description and amount readable at 320dp',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(320, 640));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      const description =
          'Boarding accommodation and supervised evening study programme';
      final invoices = [
        _makeInvoice(
          balance: 5000,
          items: const [
            InvoiceItem(id: 'long', description: description, amount: 9876543),
          ],
        ),
      ];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      final amount = find.text('KES 9,876,543.00');
      expect(find.text(description), findsOneWidget);
      expect(amount, findsOneWidget);
      expect(tester.takeException(), isNull);
      expect(tester.getRect(find.text(description)).right,
          lessThan(tester.getRect(amount).left),);
      expect(tester.getRect(amount).right, lessThanOrEqualTo(320));
    });

    testWidgets('wide fee line items retain their single-row alignment',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 800));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final invoices = [
        _makeInvoice(
          items: const [
            InvoiceItem(id: 'wide', description: 'Tuition Fee', amount: 12000),
          ],
        ),
      ];

      await tester.pumpWidget(_buildWithData(invoices));
      await tester.pumpAndSettle();

      final descriptionRect = tester.getRect(find.text('Tuition Fee'));
      final amountRect = tester.getRect(find.text('KES 12,000.00'));
      expect(descriptionRect.center.dy, amountRect.center.dy);
      expect(descriptionRect.left, lessThan(amountRect.left));
      expect(tester.takeException(), isNull);
    });
  });
}
