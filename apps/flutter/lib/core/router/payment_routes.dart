import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import '../../features/payments/presentation/screens/fee_balance_screen.dart';
import '../../features/payments/presentation/screens/payment_initiate_screen.dart';
import '../../features/payments/presentation/screens/payment_pending_screen.dart';
import '../../features/payments/presentation/screens/payment_result_screen.dart';
import '../../features/payments/domain/mpesa_payment_confirmation.dart';
import '../../features/payments/domain/payment_model.dart';
import '../offline/native_offline_boundary.dart';

/// Payment-flow GoRoutes, extracted from app_router.dart to honour the Flutter
/// file-size limit. Spread into the shell's `routes` list.
///
/// Feature 27 FR-004 (BP-NATIVE-OFFLINE-BOUNDARY-001): every settlement route
/// (initiate, pending, result) sits behind [NativeOperationGate] for
/// [paymentSettlementOperationId], so an unadmitted settlement is absent both
/// online and offline, and an admitted one needs a connection offline.
final List<RouteBase> paymentRoutes = <RouteBase>[
  GoRoute(
    path: '/payments/fees/:studentId',
    builder: (context, state) => FeeBalanceScreen(
      studentId: state.pathParameters['studentId']!,
      studentName: state.uri.queryParameters['name'] ?? 'Student',
    ),
  ),
  GoRoute(
    path: '/payments/initiate',
    builder: (context, state) {
      final invoice = state.extra as Invoice?;
      if (invoice == null) {
        return const Scaffold(
          body: Center(child: Text('No invoice selected')),
        );
      }
      // Feature 27 FR-004: absent unless admitted; needs a connection offline.
      return NativeOperationGate(
        operationId: paymentSettlementOperationId,
        child: PaymentInitiateScreen(invoice: invoice),
      );
    },
  ),
  GoRoute(
    path: '/payments/pending',
    builder: (context, state) {
      final attempt = state.extra as MpesaPaymentAttempt?;
      if (attempt == null) {
        return const Scaffold(
          body: Center(child: Text('No invoice selected')),
        );
      }
      // Feature 27 FR-004: an unadmitted settlement is absent here too, so a
      // deep link or restored route cannot reach it online or offline.
      return NativeOperationGate(
        operationId: paymentSettlementOperationId,
        child: PaymentPendingScreen(attempt: attempt),
      );
    },
  ),
  GoRoute(
    path: '/payments/result',
    builder: (context, state) {
      final data = state.extra as Map<String, dynamic>?;
      if (data == null || data['invoice'] is! Invoice) {
        return const Scaffold(
          body: Center(child: Text('No payment data available')),
        );
      }
      // Feature 27 FR-004: the settlement result is absent unless admitted.
      return NativeOperationGate(
        operationId: paymentSettlementOperationId,
        child: PaymentResultScreen(
          invoice: data['invoice'] as Invoice,
          success: data['success'] as bool? ?? false,
          confirmation: data['confirmation'] as MpesaPaymentConfirmation?,
          receiptNumber: data['receiptNumber'] as String?,
          error: data['error'] as String?,
        ),
      );
    },
  ),
];
