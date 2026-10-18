import 'package:flutter/widgets.dart';

import '../../../../l10n/l10n_context.dart';
import '../../domain/mpesa_payment_rules.dart';
import '../../domain/payment_model.dart';

String? localizedMpesaAmountError(
  BuildContext context,
  String? value,
  Invoice invoice,
) {
  return switch (mpesaAmountValidationIssue(value, invoice)) {
    MpesaAmountValidationIssue.invoiceUnavailable =>
      context.l10n.invoiceUnavailable,
    MpesaAmountValidationIssue.kesOnly => context.l10n.mpesaKesOnly,
    MpesaAmountValidationIssue.belowMinimum => context.l10n.belowWholeShilling,
    MpesaAmountValidationIssue.wholeKesOnly => context.l10n.wholeKesOnly,
    MpesaAmountValidationIssue.positiveAmount => context.l10n.positiveAmount,
    MpesaAmountValidationIssue.exceedsBalance =>
      context.l10n.amountExceedsBalance,
    null => null,
  };
}
