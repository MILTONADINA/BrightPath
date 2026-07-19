import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../money_format.dart';
import '../providers/payment_provider.dart';
import '../../domain/payment_model.dart';

/// Payment result — success or failure
class PaymentResultScreen extends ConsumerWidget {
  final Invoice invoice;
  final bool success;
  final String? receiptNumber;
  final String? error;

  const PaymentResultScreen({
    super.key,
    required this.invoice,
    required this.success,
    this.receiptNumber,
    this.error,
  });

  // Per-invoice currency (see money_format.dart) — was hardcoded 'KES'.
  NumberFormat get _currencyFormat => feeMoneyFormat(invoice.currency);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(success ? 'Payment Successful' : 'Payment Failed'),
        automaticallyImplyLeading: false,
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Result icon
              Container(
                width: 100,
                height: 100,
                decoration: BoxDecoration(
                  color: success ? Colors.green.shade50 : Colors.red.shade50,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  success ? Icons.check_circle : Icons.cancel,
                  size: 64,
                  color: success ? Colors.green : Colors.red,
                ),
              ),
              const SizedBox(height: 24),

              Text(
                success ? 'Payment Received!' : 'Payment Failed',
                style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),

              if (success) ...[
                Text(
                  _currencyFormat.format(invoice.balance),
                  style: theme.textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Colors.green,
                  ),
                ),
                const SizedBox(height: 8),
                if (receiptNumber != null)
                  Text(
                    'Receipt: $receiptNumber',
                    style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                  ),
                const SizedBox(height: 4),
                Text(
                  'Invoice: ${invoice.invoiceNumber}',
                  style: theme.textTheme.bodySmall,
                ),
              ] else ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    error ?? 'The payment could not be completed. Please try again.',
                    style: theme.textTheme.bodyMedium?.copyWith(color: Colors.red.shade800),
                    textAlign: TextAlign.center,
                  ),
                ),
              ],

              const SizedBox(height: 40),

              // Action buttons
              if (!success)
                FilledButton.icon(
                  onPressed: () {
                    ref.read(mpesaFlowProvider.notifier).reset();
                    context.go('/payments/initiate', extra: invoice);
                  },
                  icon: const Icon(Icons.refresh),
                  label: const Text('Try Again'),
                  style: FilledButton.styleFrom(minimumSize: const Size(double.infinity, 48)),
                ),
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: () {
                  ref.read(mpesaFlowProvider.notifier).reset();
                  context.go('/home');
                },
                style: OutlinedButton.styleFrom(minimumSize: const Size(double.infinity, 48)),
                child: const Text('Back to Home'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
