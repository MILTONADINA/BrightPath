import 'package:flutter/widgets.dart';

import '../../../../l10n/l10n_context.dart';

String localizedInvoiceStatus(BuildContext context, String status) {
  return switch (status.toLowerCase()) {
    'pending' => context.l10n.invoicePending,
    'partial' => context.l10n.invoicePartial,
    'overdue' => context.l10n.invoiceOverdue,
    'paid' => context.l10n.invoicePaid,
    _ => status,
  };
}
