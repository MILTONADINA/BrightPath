import 'package:material_ui/material_ui.dart';

import '../../core/offline/conflict_resolution_retry.dart'
    show retryUnconfirmedMessage;
import '../../core/offline/offline_record_schema.dart'
    show offlinePureAppendTables;
import '../../core/offline/sync_attention_state.dart';
import 'attention_copy.dart';

/// One "Needs attention" card: what was recorded, its state (icon and text,
/// never colour alone), "not yet saved on the server", the preserved work and
/// one safe typed next action. There is deliberately no delete here.
class OfflineAttentionCard extends StatelessWidget {
  const OfflineAttentionCard({
    super.key,
    required this.item,
    required this.onAction,
    this.busy = false,
  });

  final SyncAttentionItem item;
  final VoidCallback onAction;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      container: true,
      label: cardSemantics(item),
      child: Card(
        key: ValueKey('attention-card-${item.operationId}'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                recordedLabel(item.table),
                style: theme.textTheme.titleMedium,
              ),
              const SizedBox(height: 8),
              _StateLabel(reason: item.reason),
              const SizedBox(height: 4),
              Text(attentionNotSaved, style: theme.textTheme.bodySmall),
              PreservedWorkSummary(work: item.preservedWork),
              const SizedBox(height: 8),
              // An add-only record has no status read, so say plainly that its
              // re-send could not be confirmed.
              Text(
                item.reason == AttentionReason.indeterminate &&
                        offlinePureAppendTables.contains(item.table)
                    ? retryUnconfirmedMessage
                    : actionHint(item.nextAction),
              ),
              const SizedBox(height: 12),
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: FilledButton.tonal(
                  key: ValueKey(
                    'attention-action-${item.nextAction.name}-'
                    '${item.operationId}',
                  ),
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(48, 48),
                  ),
                  onPressed: busy ? null : onAction,
                  child: busy
                      ? const SizedBox.square(
                          dimension: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : Text(actionLabel(item.nextAction)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StateLabel extends StatelessWidget {
  const _StateLabel({required this.reason});

  final AttentionReason reason;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border.all(color: scheme.outline),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(reasonIcon(reason), size: 18),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                reasonLabel(reason),
                key: ValueKey('attention-state-${reason.name}'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Up to four entered fields, as recorded. Opaque identifiers and internal
/// replay sentinels (keys starting with `_`) are not shown.
class PreservedWorkSummary extends StatelessWidget {
  const PreservedWorkSummary({super.key, required this.work});

  final Map<String, dynamic> work;

  static const int maxFields = 4;
  static const int maxValueLength = 80;

  static List<MapEntry<String, String>> visibleFields(
    Map<String, dynamic> work,
  ) {
    final fields = <MapEntry<String, String>>[];
    for (final entry in work.entries) {
      final key = entry.key;
      final value = entry.value;
      if (key.startsWith('_') || key == 'id' || key.endsWith('_id')) continue;
      if (value == null || value is Map || value is List) continue;
      var text = value.toString();
      if (text.isEmpty) continue;
      if (text.length > maxValueLength) {
        text = '${text.substring(0, maxValueLength)}...';
      }
      fields.add(MapEntry(key.replaceAll('_', ' '), text));
      if (fields.length == maxFields) break;
    }
    return fields;
  }

  @override
  Widget build(BuildContext context) {
    final fields = visibleFields(work);
    if (fields.isEmpty) return const SizedBox.shrink();
    final style = Theme.of(context).textTheme.bodyMedium;
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final field in fields)
            Text('${field.key}: ${field.value}', style: style),
        ],
      ),
    );
  }
}
