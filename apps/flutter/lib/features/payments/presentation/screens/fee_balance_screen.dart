import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/offline/native_offline_boundary.dart';
import '../../../../l10n/l10n_context.dart';
import '../money_format.dart';
import '../providers/payment_provider.dart';
import '../../domain/mpesa_payment_rules.dart';
import '../../domain/payment_model.dart';
import 'invoice_status_l10n.dart';

part 'fee_invoice_card.dart';

/// Shows outstanding fees per child — entry point for parent payment flow
class FeeBalanceScreen extends ConsumerWidget {
  final String studentId;
  final String studentName;

  const FeeBalanceScreen({
    super.key,
    required this.studentId,
    required this.studentName,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final invoicesAsync = ref.watch(studentInvoicesProvider(studentId));
    // Feature 27 FR-004: an unadmitted settlement has no entry at all.
    final payAdmitted = ref
            .watch(nativeOfflineBoundaryProvider)
            .stateOf(paymentSettlementOperationId, online: true) !=
        NativeOperationState.absent;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(context.l10n.studentFees(studentName))),
      body: invoicesAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              Text(
                context.l10n.failedLoadFees,
                style: theme.textTheme.titleMedium,
              ),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: () =>
                    ref.invalidate(studentInvoicesProvider(studentId)),
                child: Text(context.l10n.retry),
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
                  Icon(
                    Icons.check_circle_outline,
                    size: 64,
                    color: theme.colorScheme.primary,
                  ),
                  const SizedBox(height: 16),
                  Text(
                    context.l10n.noOutstandingFees,
                    style: theme.textTheme.titleMedium,
                  ),
                ],
              ),
            );
          }

          // One total PER CURRENCY. Folding every balance into a single
          // number and labelling it `invoices.first.currency` showed a family
          // with a KES invoice and a USD invoice their SUM in one arbitrary
          // unit. The portal refuses the same operation
          // (resolveFeeAggregateCurrency -> "mixed").
          final totalsByCurrency = outstandingByCurrency(invoices);

          return Column(
            children: [
              // Total balance header
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(24),
                color: theme.colorScheme.primaryContainer,
                child: Column(
                  children: [
                    Text(
                      context.l10n.totalOutstanding,
                      style: theme.textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 4),
                    for (final entry in totalsByCurrency.entries)
                      Text(
                        formatFeeMoneyScale2(entry.key, entry.value),
                        key: Key('outstanding-total-${entry.key}'),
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
                      onPayPressed: payAdmitted
                          ? () => context.push(
                                '/payments/initiate',
                                extra: invoice,
                              )
                          : null,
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
