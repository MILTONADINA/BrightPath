import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'payment_result_screen_test_helpers.dart';

void main() {
  group('PaymentResultScreen — failure state', () {
    testWidgets('shows Payment Failed in AppBar', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
          error: 'Insufficient funds',
        ),
      );
      // 'Payment Failed' appears in both AppBar title and the headline text
      expect(find.text('Payment Failed'), findsWidgets);
    });

    testWidgets('shows Payment Failed headline', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
        ),
      );
      expect(find.text('Payment Failed'), findsWidgets);
      expect(find.text('Payment Received!'), findsNothing);
      expect(find.textContaining('Received:'), findsNothing);
      expect(find.textContaining('Balance remaining:'), findsNothing);
    });

    testWidgets('shows cancel icon on failure', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
        ),
      );
      expect(find.byIcon(Icons.cancel), findsOneWidget);
    });

    testWidgets('hides raw error and shows safe recovery guidance',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
          error: 'Insufficient funds in M-Pesa wallet',
        ),
      );
      expect(
        find.text('The payment could not be completed. Please try again.'),
        findsOneWidget,
      );
      expect(find.textContaining('Insufficient funds'), findsNothing);
    });

    testWidgets('shows default error message when error is null',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
          error: null,
        ),
      );
      expect(
        find.text('The payment could not be completed. Please try again.'),
        findsOneWidget,
      );
    });

    testWidgets('shows Try Again button on failure', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
        ),
      );
      expect(find.text('Try Again'), findsOneWidget);
    });

    testWidgets('shows Back to Home button on failure too', (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
        ),
      );
      expect(find.text('Back to Home'), findsOneWidget);
    });

    testWidgets('AppBar has no back button (automaticallyImplyLeading false)',
        (tester) async {
      await tester.pumpWidget(
        buildScreen(
          invoice: makeInvoice(),
          success: false,
        ),
      );
      expect(find.byType(BackButton), findsNothing);
    });
  });
}
