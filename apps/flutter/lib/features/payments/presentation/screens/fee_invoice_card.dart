part of 'fee_balance_screen.dart';

class _InvoiceCard extends StatelessWidget {
  final Invoice invoice;
  /// Null when payment settlement is not admitted: the entry is absent
  /// (feature 27 FR-004), not merely disabled.
  final VoidCallback? onPayPressed;

  const _InvoiceCard({required this.invoice, this.onPayPressed});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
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
                  label: Text(
                    localizedInvoiceStatus(context, invoice.status),
                    style: const TextStyle(fontSize: 11),
                  ),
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
                  children: [
                    Expanded(
                      child: Text(
                        item.description,
                        style: theme.textTheme.bodyMedium,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Text(
                      formatFeeMoneyScale2(invoice.currency, item.amountScale2),
                      textAlign: TextAlign.end,
                      style: theme.textTheme.bodyMedium,
                    ),
                  ],
                ),
              ),
            ),
            const Divider(height: 24),
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 12,
              runSpacing: 8,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.l10n.balanceDue,
                      style: theme.textTheme.bodySmall,
                    ),
                    Text(
                      formatFeeMoneyScale2(
                        invoice.currency,
                        invoice.balanceScale2,
                      ),
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: isOverdue ? Colors.red : null,
                      ),
                    ),
                  ],
                ),
                if (onPayPressed != null)
                  FilledButton.icon(
                    onPressed: mpesaInvoiceBlockReason(invoice) == null
                        ? onPayPressed
                        : null,
                    icon: const Icon(Icons.phone_android, size: 18),
                    label: Text(context.l10n.payViaMpesa),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
