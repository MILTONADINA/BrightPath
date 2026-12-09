import 'package:material_ui/material_ui.dart';

import '../../../../l10n/l10n_context.dart';
import '../../domain/payer_view_model.dart';

/// FR-021: the payer screen body. Icon plus words (never colour alone), short
/// sentences from the localisation catalogue, 48 dp touch targets, one reading
/// order: heading, fee, status, what to do, actions. There is no pay or
/// retry-pay action; "Check again" only re-reads the status.
class PayerPaymentBody extends StatelessWidget {
  const PayerPaymentBody({
    super.key,
    required this.view,
    required this.busy,
    required this.onCheckAgain,
    required this.onFinish,
  });

  final PayerView view;
  final bool busy;
  final VoidCallback onCheckAgain;
  final VoidCallback onFinish;

  static const _target = Size(48, 48);

  (IconData, String, String) _status(BuildContext context) {
    final l = context.l10n;
    return switch (view.kind) {
      PayerOutcomeKind.reconciliationPending => (
          Icons.hourglass_top,
          l.payerPendingLabel,
          l.payerPendingGuidance,
        ),
      PayerOutcomeKind.waiting => (
          Icons.hourglass_top,
          l.payerWaitingLabel,
          l.payerWaitingGuidance,
        ),
      PayerOutcomeKind.failed => (
          Icons.highlight_off,
          l.payerFailedLabel,
          l.payerFailedGuidance,
        ),
      PayerOutcomeKind.unknown => (
          Icons.help_outline,
          l.payerUnknownLabel,
          l.payerUnknownGuidance,
        ),
    };
  }

  Widget _amount(BuildContext context) {
    final l = context.l10n;
    final text = view.amountText;
    if (text == null && !view.amountUnavailable) return const SizedBox.shrink();
    final style = Theme.of(context).textTheme.headlineMedium;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l.payerFeeAmount),
          Semantics(
            label: view.amountSpoken,
            excludeSemantics: view.amountSpoken != null,
            child: Text(text ?? l.payerAmountUnavailable, style: style),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final (icon, label, guidance) = _status(context);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Focus(
          autofocus: true,
          child: Semantics(
            header: true,
            child: Text(l.payerTitle, style: theme.textTheme.headlineSmall),
          ),
        ),
        _amount(context),
        Semantics(
          liveRegion: true,
          container: true,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ExcludeSemantics(child: Icon(icon)),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: theme.textTheme.titleMedium),
                    Text(guidance),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Semantics(
          header: true,
          child: Text(l.payerAlternativesTitle, style: theme.textTheme.titleMedium),
        ),
        const SizedBox(height: 8),
        Text('\u2022 ${l.payerAlternativeOffice}'),
        Text('\u2022 ${l.payerAlternativeHelp}'),
        const SizedBox(height: 16),
        Wrap(
          spacing: 16,
          runSpacing: 8,
          children: [
            OutlinedButton(
              style: OutlinedButton.styleFrom(minimumSize: _target),
              onPressed: busy ? null : onCheckAgain,
              child: Text(l.payerCheckAgain),
            ),
            FilledButton(
              style: FilledButton.styleFrom(minimumSize: _target),
              onPressed: onFinish,
              child: Text(l.payerFinish),
            ),
          ],
        ),
      ],
    );
  }
}
