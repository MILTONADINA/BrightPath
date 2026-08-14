import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../providers/payment_provider.dart';
import '../../domain/mpesa_payment_confirmation.dart';
import '../../domain/payment_model.dart';

/// Waiting for M-Pesa callback — polls status every 5 seconds
class PaymentPendingScreen extends ConsumerWidget {
  final MpesaPaymentAttempt attempt;

  const PaymentPendingScreen({super.key, required this.attempt});

  Invoice get invoice => attempt.invoice;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mpesaState = ref.watch(mpesaFlowProvider);
    final theme = Theme.of(context);
    final needsReconciliation =
        mpesaState.status == MpesaFlowStatus.reconciliationPending;

    // Navigate to result when payment resolves
    ref.listen(mpesaFlowProvider, (prev, next) {
      if (next.status == MpesaFlowStatus.completed ||
          next.status == MpesaFlowStatus.failed) {
        context.go(
          '/payments/result',
          extra: {
            'invoice': invoice,
            'success': next.status == MpesaFlowStatus.completed,
            'receiptNumber': next.receiptNumber,
            'confirmation': next.confirmation,
            'error': next.error,
          },
        );
      }
    });

    return Scaffold(
      appBar: AppBar(
        title: const Text('Processing Payment'),
        automaticallyImplyLeading:
            false, // Don't allow back — payment in progress
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Phone animation
              Container(
                width: 120,
                height: 120,
                decoration: BoxDecoration(
                  color: theme.colorScheme.primaryContainer,
                  shape: BoxShape.circle,
                ),
                child: Icon(Icons.phone_android,
                    size: 56, color: theme.colorScheme.primary),
              ),
              const SizedBox(height: 32),

              Text(
                needsReconciliation ? 'Payment pending' : 'Check your phone',
                style: theme.textTheme.headlineSmall
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              Text(
                needsReconciliation
                    ? 'We could not confirm the final M-Pesa outcome. Your '
                        'payment is still pending and can be checked again.'
                    : 'An M-Pesa prompt has been sent to your phone.\n'
                        'Enter your M-Pesa PIN to complete the payment.',
                style: theme.textTheme.bodyMedium
                    ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 32),

              // Progress indicator
              if (!needsReconciliation)
                const SizedBox(
                  width: 200,
                  child: LinearProgressIndicator(),
                ),
              const SizedBox(height: 12),
              Text(
                needsReconciliation
                    ? 'Confirmation remains pending — this is not a failure.'
                    : 'Waiting for confirmation...',
                style: theme.textTheme.bodySmall
                    ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
              const SizedBox(height: 48),

              // Manual check button
              if (mpesaState.status == MpesaFlowStatus.waitingForCallback ||
                  needsReconciliation)
                OutlinedButton(
                  onPressed: () {
                    // Force an immediate status check WITHOUT tearing down the
                    // in-flight flow. Invalidating the provider would dispose
                    // the notifier (cancelling the poll timer and discarding the
                    // checkoutRequestId), resetting state to idle and stranding a
                    // possibly-completed payment forever. forceCheck() re-polls
                    // using the preserved checkoutRequestId and keeps polling.
                    ref.read(mpesaFlowProvider.notifier).forceCheck();
                  },
                  child: const Text('Check Status'),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
