// test/features/payments/presentation/screens/payment_pending_screen_coverage_test.dart
//
// Coverage-focused widget tests for PaymentPendingScreen.
//
// PaymentPendingScreen is the "Check your phone" M-Pesa waiting screen. It
// watches mpesaFlowProvider and:
//   * renders the static waiting UI (phone icon, copy, LinearProgressIndicator)
//   * shows a "Check Status" OutlinedButton ONLY while status ==
//     waitingForCallback; tapping it calls forceCheck() on the notifier, which
//     re-queries the backend while PRESERVING the in-flight flow (it must NOT
//     invalidate the provider — that would strand the payment; see R10-12)
//   * via ref.listen, navigates to /payments/result when the flow transitions
//     to completed (success: true) or failed (success: false)
//
// All branches are exercised here without touching the network, Supabase, the
// polling Timer, or any platform channel: mpesaFlowProvider is overridden with
// a fully in-memory controllable Notifier, and a real GoRouter resolves the
// context.go('/payments/result') navigation branch.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/features/payments/domain/payment_model.dart';
import 'package:brightpath/features/payments/domain/mpesa_payment_confirmation.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_pending_screen.dart';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// A fully controllable MpesaFlowNotifier that NEVER starts a polling timer or
/// hits the network. build() returns a seeded state, and [emit] lets tests
/// drive the state transitions that fire the screen's ref.listen navigation.
///
/// [forceCheck] is overridden to record the call and (crucially) preserve the
/// in-flight state — modelling the real notifier's contract that a manual
/// "Check Status" tap re-queries the backend WITHOUT tearing down the flow.
class _ControllableMpesaNotifier extends MpesaFlowNotifier {
  _ControllableMpesaNotifier(this._initial);

  final MpesaFlowState _initial;
  int forceCheckCalls = 0;

  @override
  MpesaFlowState build() => _initial;

  void emit(MpesaFlowState next) => state = next;

  @override
  Future<void> forceCheck() async {
    forceCheckCalls++;
    // Backend still pending — state is intentionally left untouched, exactly as
    // the real notifier does for an in-flight checkout.
  }
}

Invoice _invoice() => Invoice(
      id: 'inv-1',
      invoiceNumber: 'INV-001',
      studentId: 'stu-1',
      totalAmount: 5000,
      amountPaid: 0,
      balance: 5000,
      status: 'pending',
      dueDate: DateTime(2025, 12, 31),
    );

MpesaPaymentAttempt _attempt() => MpesaPaymentAttempt(
      invoice: _invoice(),
      paymentId: 'pay-inflight',
      checkoutRequestId: 'ws_CO_inflight',
      requestedAmountMinor: 2000,
    );

const _confirmation = MpesaPaymentConfirmation(
  paymentId: 'pay-inflight',
  invoiceId: 'inv-1',
  invoiceNumber: 'INV-001',
  currency: 'KES',
  receivedAmountMinor: 200000,
  balanceMinor: 300000,
  receiptNumber: 'QWE123XYZ',
);

/// Builds the screen behind a real GoRouter so the result-route navigation
/// branch (context.go('/payments/result', ...)) actually resolves. The result
/// route reports back the `success` flag, receipt number and error so the test
/// can assert which navigation branch ran.
Widget _buildApp(_ControllableMpesaNotifier notifier) {
  final router = GoRouter(
    initialLocation: '/pending',
    routes: [
      GoRoute(
        path: '/pending',
        builder: (ctx, state) => PaymentPendingScreen(attempt: _attempt()),
      ),
      GoRoute(
        path: '/payments/result',
        builder: (ctx, state) {
          final extra = state.extra! as Map<String, dynamic>;
          return Scaffold(
            body: Column(
              children: [
                Text('RESULT success=${extra['success']}'),
                Text('RESULT receipt=${extra['receiptNumber']}'),
                Text(
                  'RESULT received=${(extra['confirmation'] as MpesaPaymentConfirmation?)?.receivedAmountMinor}',
                ),
                Text('RESULT error=${extra['error']}'),
              ],
            ),
          );
        },
      ),
    ],
  );

  return ProviderScope(
    overrides: [
      mpesaFlowProvider.overrideWith(() => notifier),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

/// Shared pump helper.
///
/// The pending screen renders a tall, fixed-height Column (120px phone badge +
/// headline + 2-line body + progress bar + caption + a 48px gap + the manual
/// "Check Status" button) with 32px padding on every side. On the default 800x600
/// headless surface this overflows vertically, and the resulting RenderFlex
/// exception fails the test with the opaque "Test failed. See exception logs
/// above" message. Enlarge the surface so every branch lays out cleanly, and
/// always reset it afterward so we don't leak the size into sibling tests.
Future<void> _pumpScreen(
  WidgetTester tester,
  _ControllableMpesaNotifier notifier,
) async {
  await tester.binding.setSurfaceSize(const Size(1200, 2000));
  addTearDown(() => tester.binding.setSurfaceSize(null));

  await tester.pumpWidget(_buildApp(notifier));
  // NOT pumpAndSettle: the screen's indeterminate LinearProgressIndicator
  // animates forever, so pumpAndSettle would time out. A couple of frames is
  // enough to build + run ref.listen reactions.
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 50));
}

void main() {
  group('PaymentPendingScreen static UI', () {
    testWidgets('renders the waiting copy, phone icon and progress indicator',
        (tester) async {
      final notifier = _ControllableMpesaNotifier(
        const MpesaFlowState(status: MpesaFlowStatus.waitingForCallback),
      );
      await _pumpScreen(tester, notifier);

      expect(find.text('Processing Payment'), findsOneWidget);
      expect(find.text('Check your phone'), findsOneWidget);
      expect(
        find.textContaining('An M-Pesa prompt has been sent'),
        findsOneWidget,
      );
      expect(find.text('Waiting for confirmation...'), findsOneWidget);
      expect(find.textContaining('Received:'), findsNothing);
      expect(find.text('Payment Received!'), findsNothing);
      expect(find.byIcon(Icons.phone_android), findsOneWidget);
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
    });
  });

  group('PaymentPendingScreen "Check Status" button gate', () {
    testWidgets('shows Check Status while status == waitingForCallback',
        (tester) async {
      final notifier = _ControllableMpesaNotifier(
        const MpesaFlowState(status: MpesaFlowStatus.waitingForCallback),
      );
      await _pumpScreen(tester, notifier);

      expect(
        find.widgetWithText(OutlinedButton, 'Check Status'),
        findsOneWidget,
      );
    });

    testWidgets('hides Check Status when status is NOT waitingForCallback',
        (tester) async {
      // initiating is not waitingForCallback and is not completed/failed, so
      // no navigation fires and the manual-check button must be absent.
      final notifier = _ControllableMpesaNotifier(
        const MpesaFlowState(status: MpesaFlowStatus.initiating),
      );
      await _pumpScreen(tester, notifier);

      expect(find.text('Check Status'), findsNothing);
    });

    testWidgets(
        'tapping Check Status calls forceCheck and PRESERVES the pending flow '
        '(R10-12: must not invalidate/strand the payment)', (tester) async {
      // Seed an in-flight checkout — the checkoutRequestId is what the resume
      // poll needs and what the old ref.invalidate() bug discarded.
      final notifier = _ControllableMpesaNotifier(
        const MpesaFlowState(
          status: MpesaFlowStatus.waitingForCallback,
          checkoutRequestId: 'ws_CO_inflight',
          paymentId: 'pay-inflight',
        ),
      );
      await _pumpScreen(tester, notifier);

      await tester.tap(find.text('Check Status'));
      await tester.pump();
      // Advance past any GoRouter page transition (can't pumpAndSettle — the
      // pending screen's indeterminate progress indicator never settles).
      await tester.pump(const Duration(seconds: 1));

      // The button triggered forceCheck() on the notifier — NOT a provider
      // invalidation that would dispose+reset it.
      expect(notifier.forceCheckCalls, 1);

      // The in-flight state survives the tap: still waiting, checkout id intact.
      final state = notifier.state;
      expect(state.status, MpesaFlowStatus.waitingForCallback);
      expect(state.checkoutRequestId, 'ws_CO_inflight');

      // Still on the pending screen (no navigation, button still shown).
      expect(find.text('Check Status'), findsOneWidget);
      expect(find.text('Check your phone'), findsOneWidget);
    });
  });

  group('PaymentPendingScreen ref.listen navigation', () {
    testWidgets('navigates to result with success=true on completed',
        (tester) async {
      final notifier = _ControllableMpesaNotifier(
        const MpesaFlowState(status: MpesaFlowStatus.waitingForCallback),
      );
      await _pumpScreen(tester, notifier);

      // Drive the transition that the listener reacts to.
      notifier.emit(
        const MpesaFlowState(
          status: MpesaFlowStatus.completed,
          receiptNumber: 'QWE123XYZ',
          confirmation: _confirmation,
        ),
      );
      await tester.pump();
      // Advance past the GoRouter page transition (can't pumpAndSettle — the
      // pending screen's indeterminate progress indicator never settles).
      await tester.pump(const Duration(seconds: 1));

      expect(find.text('RESULT success=true'), findsOneWidget);
      expect(find.text('RESULT receipt=QWE123XYZ'), findsOneWidget);
      expect(find.text('RESULT received=200000'), findsOneWidget);
      expect(find.text('RESULT error=null'), findsOneWidget);
      // The pending UI is gone after navigation.
      expect(find.text('Check your phone'), findsNothing);
    });

    testWidgets('navigates to result with success=false on failed',
        (tester) async {
      final notifier = _ControllableMpesaNotifier(
        const MpesaFlowState(status: MpesaFlowStatus.waitingForCallback),
      );
      await _pumpScreen(tester, notifier);

      notifier.emit(
        const MpesaFlowState(
          status: MpesaFlowStatus.failed,
          error: 'Payment timed out',
        ),
      );
      await tester.pump();
      // Advance past the GoRouter page transition (can't pumpAndSettle — the
      // pending screen's indeterminate progress indicator never settles).
      await tester.pump(const Duration(seconds: 1));

      expect(find.text('RESULT success=false'), findsOneWidget);
      expect(find.text('RESULT error=Payment timed out'), findsOneWidget);
      expect(find.text('RESULT receipt=null'), findsOneWidget);
    });
  });
}
