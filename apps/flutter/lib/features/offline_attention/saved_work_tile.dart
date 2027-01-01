import 'package:material_ui/material_ui.dart';

import '../../core/offline/intent/intent_record.dart';
import '../../core/offline/intent/intent_save_outcome.dart';
import '../../core/offline/unified_attention/unified_offline_counts.dart';
import '../../l10n/l10n_context.dart';
import '../offline/presentation/offline_work_labels.dart';
import '../offline/presentation/screens/offline_operation_tile.dart'
    show offlineOperationLabel;
import 'attention_copy.dart';

/// One saved item the device queue has no card for (a typed intent, a typed
/// outbox row, or work still waiting). It names the work and its state; it
/// offers no action and never a delete.
class SavedWorkTile extends StatelessWidget {
  const SavedWorkTile({super.key, required this.item, this.stopped});

  final OfflineWorkRow item;

  /// Why the server stopped this typed intent, when it did.
  final IntentState? stopped;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final label = offlineOperationLabel(l10n, item.operationId);
    final state = offlineWorkStateLabel(l10n, item.state);
    final waiting = item.state == OfflineWorkState.waiting;
    final reason = item.state == OfflineWorkState.needsAttention
        ? switch (stopped) {
            null => null,
            final state => intentAttentionMessage(state),
          }
        : null;
    return Semantics(
      container: true,
      label: '$label. $state. $attentionNotSaved'
          '${reason == null ? '' : ' $reason'}',
      excludeSemantics: true,
      child: Card(
        key: ValueKey('attention-work-${item.intentId}'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                waiting ? Icons.schedule : Icons.error_outline,
                color: waiting
                    ? theme.colorScheme.onSurfaceVariant
                    : theme.colorScheme.error,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: theme.textTheme.titleMedium),
                    Text(state),
                    Text(attentionNotSaved, style: theme.textTheme.bodySmall),
                    if (reason != null) Text(reason),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
