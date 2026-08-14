import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../money_format.dart';
import '../providers/payment_provider.dart';
import '../../domain/mpesa_payment_confirmation.dart';
import '../../domain/payment_model.dart';

/// Payment result — success or failure
class PaymentResultScreen extends ConsumerWidget {
  final Invoice invoice;
  final bool success;
  final MpesaPaymentConfirmation? confirmation;
  final String? receiptNumber;
  final String? error;

  const PaymentResultScreen({
    super.key,
    required this.invoice,
    required this.success,
    this.confirmation,
    this.receiptNumber,
    this.error,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final confirmed = success && confirmation != null;
    final pending = success && confirmation == null;
    final color = confirmed
        ? Colors.green
        : pending
            ? Colors.orange
            : Colors.red;
    final background = confirmed
        ? Colors.green.shade50
        : pending
            ? Colors.orange.shade50
            : Colors.red.shade50;

    return Scaffold(
      appBar: AppBar(
        title: Text(confirmed
            ? 'Payment Successful'
            : pending
                ? 'Payment Pending'
                : 'Payment Failed'),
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
                  color: background,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  confirmed
                      ? Icons.check_circle
                      : pending
                          ? Icons.hourglass_top
                          : Icons.cancel,
                  size: 64,
                  color: color,
                ),
              ),
              const SizedBox(height: 24),

              Text(
                confirmed
                    ? 'Payment Received!'
                    : pending
                        ? 'Confirmation pending'
                        : 'Payment Failed',
                style: theme.textTheme.headlineSmall
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),

              if (confirmed) ...[
                Text(
                  'Received: ${_money(confirmation!).format(confirmation!.receivedAmountMinor)}',
                  style: theme.textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Colors.green,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Balance remaining: ${_money(confirmation!).format(confirmation!.balanceMinor)}',
                  style: theme.textTheme.titleMedium,
                ),
                if (confirmation!.paidInFull) ...[
                  const SizedBox(height: 4),
                  const Text('Paid in full'),
                ],
                const SizedBox(height: 8),
                if ((receiptNumber ?? confirmation!.receiptNumber) != null)
                  Text(
                    'Receipt: ${receiptNumber ?? confirmation!.receiptNumber}',
                    style: theme.textTheme.bodyMedium
                        ?.copyWith(fontWeight: FontWeight.w600),
                  ),
                const SizedBox(height: 4),
                Text(
                  'Invoice: ${confirmation!.invoiceNumber}',
                  style: theme.textTheme.bodySmall,
                ),
              ] else if (pending) ...[
                Text(
                  'M-Pesa has not supplied the final receipt details yet. '
                  'Check again when you have a connection.',
                  style: theme.textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                ),
              ] else ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    error ??
                        'The payment could not be completed. Please try again.',
                    style: theme.textTheme.bodyMedium
                        ?.copyWith(color: Colors.red.shade800),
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
                  style: FilledButton.styleFrom(
                      minimumSize: const Size(double.infinity, 48)),
                ),
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: () {
                  ref.read(mpesaFlowProvider.notifier).reset();
                  context.go('/home');
                },
                style: OutlinedButton.styleFrom(
                    minimumSize: const Size(double.infinity, 48)),
                child: const Text('Back to Home'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  NumberFormat _money(MpesaPaymentConfirmation value) =>
      feeMoneyFormat(value.currency);
}
