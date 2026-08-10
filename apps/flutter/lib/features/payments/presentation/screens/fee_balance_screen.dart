import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../money_format.dart';
import '../providers/payment_provider.dart';
import '../../domain/mpesa_payment_rules.dart';
import '../../domain/payment_model.dart';

/// Shows outstanding fees per child — entry point for parent payment flow
class FeeBalanceScreen extends ConsumerWidget {
  final String studentId;
  final String studentName;

  const FeeBalanceScreen({
    super.key,
    required this.studentId,
    required this.studentName,
  });

  // Formatter is built per-invoice from its own currency (see money_format.dart)
  // — a static 'KES' one mislabeled every non-KES tenant's fees.

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final invoicesAsync = ref.watch(studentInvoicesProvider(studentId));
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: Text('$studentName — Fees')),
      body: invoicesAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              Text('Failed to load fees', style: theme.textTheme.titleMedium),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: () =>
                    ref.invalidate(studentInvoicesProvider(studentId)),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
        data: (invoices) {
          if (invoices.isEmpty) {
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.check_circle_outline,
                      size: 64, color: theme.colorScheme.primary),
                  const SizedBox(height: 16),
                  Text('No outstanding fees',
                      style: theme.textTheme.titleMedium),
                ],
              ),
            );
          }

          final totalBalance =
              invoices.fold<double>(0, (sum, inv) => sum + inv.balance);

          return Column(
            children: [
              // Total balance header
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(24),
                color: theme.colorScheme.primaryContainer,
                child: Column(
                  children: [
                    Text('Total Outstanding',
                        style: theme.textTheme.bodyMedium),
                    const SizedBox(height: 4),
                    Text(
                      feeMoneyFormat(
                        invoices.isNotEmpty ? invoices.first.currency : 'KES',
                      ).format(totalBalance),
                      style: theme.textTheme.headlineMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: theme.colorScheme.onPrimaryContainer,
                      ),
                    ),
                  ],
                ),
              ),

              // Invoice list
              Expanded(
                child: ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: invoices.length,
                  itemBuilder: (context, index) {
                    final invoice = invoices[index];
                    return _InvoiceCard(
                      invoice: invoice,
                      onPayPressed: () => context.push(
                        '/payments/initiate',
                        extra: invoice,
                      ),
                    );
                  },
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _InvoiceCard extends StatelessWidget {
  final Invoice invoice;
  final VoidCallback onPayPressed;

  const _InvoiceCard({required this.invoice, required this.onPayPressed});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final fmt = feeMoneyFormat(invoice.currency);
    final isOverdue = invoice.status == 'overdue';

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(invoice.invoiceNumber, style: theme.textTheme.titleSmall),
                Chip(
                  label: Text(invoice.status.toUpperCase(),
                      style: const TextStyle(fontSize: 11)),
                  backgroundColor:
                      isOverdue ? Colors.red.shade100 : Colors.orange.shade100,
                  padding: EdgeInsets.zero,
                  visualDensity: VisualDensity.compact,
                ),
              ],
            ),
            const SizedBox(height: 8),
            ...invoice.items.map(
              (item) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(item.description, style: theme.textTheme.bodyMedium),
                    Text(fmt.format(item.amount),
                        style: theme.textTheme.bodyMedium),
                  ],
                ),
              ),
            ),
            const Divider(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Balance Due', style: theme.textTheme.bodySmall),
                    Text(
                      fmt.format(invoice.balance),
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: isOverdue ? Colors.red : null,
                      ),
                    ),
                  ],
                ),
                FilledButton.icon(
                  onPressed: mpesaInvoiceBlockReason(invoice) == null
                      ? onPayPressed
                      : null,
                  icon: const Icon(Icons.phone_android, size: 18),
                  label: const Text('Pay via M-Pesa'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
